import crypto from "node:crypto";
import { NonRetriableError, RetryAfterError, experiment } from "inngest";
import { createScorer } from "inngest/experimental";
import { z } from "zod";
import { evaluateDiceRoll, type FlavorName } from "../sim/primitives.js";
import { consumeBurstPeakBpm, publish, registerGlassSession } from "./bus.js";
import { inngest } from "./client.js";

// Station 1: Sink (concurrency keyed by sessionId + per-user limit: 1)
const activeSinkSlots = new Map<string, Set<number>>();

function claimSinkSlot(sessionId: string, preferred?: number): number {
  let used = activeSinkSlots.get(sessionId);
  if (!used) {
    used = new Set();
    activeSinkSlots.set(sessionId, used);
  }
  if (preferred !== undefined && !used.has(preferred)) {
    used.add(preferred);
    return preferred;
  }
  for (let i = 0; i < 5; i++) {
    if (!used.has(i)) {
      used.add(i);
      return i;
    }
  }
  return 4;
}

function releaseSinkSlot(sessionId: string, slot: number): void {
  activeSinkSlots.get(sessionId)?.delete(slot);
}

export const sinkWashFn = inngest.createFunction(
  {
    id: "station-1-sink",
    triggers: [{ event: "water/sink.enter" }],
    // #region concurrency
    concurrency: [
      { key: "event.data.sessionId", limit: 5 },
      { key: "event.data.sessionId + ':' + event.data.userId", limit: 1 },
    ],
    // #endregion concurrency
  },
  async ({ event, step }) => {
    const kind = event.data.isNpc ? "npc" : event.data.isTwin ? "twin" : "gulp";
    const slot = await step.run("wash-in-sink", async () => {
      const assigned = claimSinkSlot(event.data.sessionId, event.data.slotHint);
      publish(event.data.sessionId, { type: "sink:entered", slot: assigned, kind });
      if (kind === "twin") {
        publish(event.data.sessionId, { type: "sink:twin_locked", locked: false });
      }
      await new Promise((resolve) => setTimeout(resolve, kind === "npc" ? 2800 : 3200));
      releaseSinkSlot(event.data.sessionId, assigned);
      publish(event.data.sessionId, { type: "sink:finished", slot: assigned, kind });
      return assigned;
    });
    return { slot, kind };
  }
);

// Station 2: DJ Faucet (debounce + step.run — judges PEAK BPM of the burst!)
export const djFaucetFn = inngest.createFunction(
  {
    id: "station-2-dj-faucet",
    triggers: [{ event: "water/faucet.scratch" }],
    // #region debounce
    debounce: { period: "3s", key: "event.data.sessionId" },
    // #endregion debounce
  },
  async ({ event, step }) => {
    // #region step.run
    const drop = await step.run("dj-faucet-drop", async () => {
      const eventBpm = Math.max(Number(event.data.bpm ?? 0), Number(event.data.peakBpm ?? 0));
      const peakBpm = Math.max(eventBpm, consumeBurstPeakBpm(event.data.sessionId));
      const ok = peakBpm >= 120;
      publish(event.data.sessionId, { type: "faucet:drop", bpm: peakBpm, ok });
      return { bpm: peakBpm, ok };
    });
    // #endregion step.run
    return drop;
  }
);

// Station 3: Dice (NonRetriableError + onFailure — always reports actual rolled number!)
export const diceRollFn = inngest.createFunction(
  {
    id: "station-3-dice",
    triggers: [{ event: "water/dice.thrown" }],
    // #region onFailure
    onFailure: async ({ event, step }) => {
      await step.run("pigeon-deliver-shard", async () => {
        const original = event.data.event.data as { sessionId: string; roll?: number };
        const roll = original.roll ?? 1;
        publish(original.sessionId, { type: "dice:pigeon", roll });
      });
    },
    // #endregion onFailure
  },
  async ({ event, step }) => {
    // Roll is pre-supplied by server when omitted so onFailure sees the exact number rolled.
    const roll = await step.run("roll-die", async () => {
      return Number(event.data.roll ?? 1);
    });

    const outcome = evaluateDiceRoll(roll);
    if (outcome.shattered || !outcome.size) {
      // #region NonRetriableError
      throw new NonRetriableError(`Roll ${roll} shattered Gulp — no extra lives!`);
      // #endregion NonRetriableError
    }

    await step.run("resize-gulp", async () => {
      publish(event.data.sessionId, { type: "dice:landed", roll, size: outcome.size! });
    });
    return { roll, size: outcome.size };
  }
);

// Station 4: Phone (throttle keyed by sessionId + priority + waitForEvent matching callId)
export const phoneCallFn = inngest.createFunction(
  {
    id: "station-4-phone",
    triggers: [{ event: "water/phone.dial" }],
    // #region throttle
    throttle: { limit: 1, period: "3s", burst: 1, key: "event.data.sessionId" },
    // #endregion throttle
    // #region priority
    priority: { run: "event.data.isPro ? 600 : 0" },
    // #endregion priority
  },
  async ({ event, step }) => {
    await step.run("enter-operator-booth", async () => {
      publish(event.data.sessionId, {
        type: "phone:serving",
        callId: event.data.callId,
        isPro: Boolean(event.data.isPro),
        waitingForOperator: true,
      });
    });

    // #region step.waitForEvent
    const woken = await step.waitForEvent("wait-for-operator", {
      event: "water/operator.woken",
      timeout: "5m",
      if: "async.data.sessionId == event.data.sessionId && async.data.callId == event.data.callId",
    });
    // #endregion step.waitForEvent

    const didWake = Boolean(woken);
    await step.run("restore-gravity", async () => {
      publish(event.data.sessionId, {
        type: "phone:completed",
        callId: event.data.callId,
        woken: didWake,
      });
    });
    return { woken: didWake };
  }
);

// Station 5: Filter (step.invoke + RetryAfterError)
export const filterWaterFn = inngest.createFunction(
  {
    id: "station-5-filter-sublevel",
    triggers: [{ event: "water/filter.attempt" }],
    retries: 2,
  },
  async ({ event, step, attempt }) => {
    await step.run("filter-pass", async () => {
      if (attempt < 2) {
        publish(event.data.sessionId, {
          type: "filter:clog",
          attempt,
          heartsLeft: 2 - attempt,
        });
        throw new RetryAfterError(`Filter clog #${attempt + 1}`, "1s");
      }
      publish(event.data.sessionId, {
        type: "filter:clean",
        heartsLeft: 1,
      });
    });
    return { clean: true, attempts: attempt + 1 };
  }
);

export const filterWarpFn = inngest.createFunction(
  {
    id: "station-5-filter-warp",
    triggers: [{ event: "water/filter.start" }],
  },
  async ({ event, step }) => {
    await step.run("dive-warp-pipe", async () => {
      publish(event.data.sessionId, { type: "filter:started" });
    });

    // #region step.invoke
    const result = await step.invoke("invoke-filter-sublevel", {
      function: filterWaterFn,
      data: { sessionId: event.data.sessionId, glassId: event.data.glassId },
    });
    // #endregion step.invoke

    await step.run("exit-warp-pipe", async () => {
      publish(event.data.sessionId, { type: "filter:done" });
    });
    return result;
  }
);

// Station 6: Bacteria (batchEvents keyed by sessionId)
export const bacteriaBatchFn = inngest.createFunction(
  {
    id: "station-6-bacteria",
    triggers: [{ event: "water/bacteria.shot" }],
    // #region batchEvents
    batchEvents: { maxSize: 5, timeout: "5s", key: "event.data.sessionId" },
    // #endregion batchEvents
  },
  async ({ events, step }) => {
    const first = events[0];
    await step.run("dump-bacteria-tray", async () => {
      publish(first.data.sessionId, {
        type: "bacteria:dumped",
        count: events.length,
      });
    });
    return { batchedCount: events.length };
  }
);

// Station 7: Lottery (step.sendEvent + consumer for water/glass.clone.created)
export const lotteryFn = inngest.createFunction(
  {
    id: "station-7-lottery",
    triggers: [{ event: "water/lottery.pull" }],
  },
  async ({ event, step }) => {
    const multiplier = await step.run("spin-lottery-reels", async () => {
      const r = Math.random();
      return r < 0.2 ? 1 : r < 0.7 ? 2 : 3;
    });

    const cloneEvents = await step.run("mint-clone-ids", async () => {
      return Array.from({ length: multiplier }, (_, idx) => ({
        name: "water/glass.clone.created" as const,
        data: {
          sessionId: event.data.sessionId,
          glassId: `${event.data.glassId}-c${idx + 1}-${crypto.randomUUID().slice(0, 6)}`,
          cloneIndex: idx,
          totalClones: multiplier,
        },
      }));
    });

    // #region step.sendEvent
    await step.sendEvent("spawn-clones", cloneEvents);
    // #endregion step.sendEvent

    await step.run("announce-clones", async () => {
      publish(event.data.sessionId, {
        type: "lottery:spun",
        multiplier,
        clones: cloneEvents.map((c) => ({
          glassId: c.data.glassId,
          cloneIndex: c.data.cloneIndex,
        })),
      });
    });

    return { multiplier };
  }
);

// Consumer for water/glass.clone.created (Section 8 #6)
export const cloneCreatedConsumerFn = inngest.createFunction(
  {
    id: "station-7-clone-consumer",
    triggers: [{ event: "water/glass.clone.created" }],
  },
  async ({ event, step }) => {
    await step.run("register-clone-hook", async () => {
      registerGlassSession(event.data.glassId, event.data.sessionId);
      publish(event.data.sessionId, {
        type: "clone:registered",
        glassId: event.data.glassId,
        cloneIndex: event.data.cloneIndex,
        totalClones: event.data.totalClones,
      });
    });
    return { registered: event.data.glassId };
  }
);

// Real Inngest mail cancellation UI broadcaster (Section 8 #7)
export const mailCancelledFn = inngest.createFunction(
  {
    id: "station-10-mail-cancelled",
    triggers: [{ event: "water/mail.cancelled" }],
  },
  async ({ event, step }) => {
    await step.run("broadcast-mail-cancelled", async () => {
      publish(event.data.sessionId, {
        type: "mail:cancelled",
        glassId: event.data.glassId,
      });
    });
    return { cancelled: event.data.glassId };
  }
);

// Station 11 Deferred Scorer (createScorer)
// #region createScorer
export const waterRatingScorer = createScorer(
  inngest,
  {
    id: "water-rating-scorer",
    schema: z.object({ sessionId: z.string(), glassId: z.string(), flavor: z.string() }),
  },
  async ({ event, step }) => {
// #endregion createScorer
    await step.run("notify-balloon-waiting", async () => {
      publish(event.data.sessionId, {
        type: "rating:waiting",
        glassId: event.data.glassId,
      });
    });

    const rated = await step.waitForEvent("wait-for-phone-rating", {
      event: "water/glass.rated",
      timeout: "7d",
      if: "async.data.glassId == event.data.glassId",
    });

    if (!rated) return null;

    await step.run("notify-trophy-drop", async () => {
      publish(event.data.sessionId, {
        type: "rating:received",
        glassId: event.data.glassId,
        stars: rated.data.stars,
        flavor: event.data.flavor as FlavorName,
      });
    });

    return {
      name: "water-friend-rating",
      value: rated.data.stars,
    };
  }
);

// Stations 8-11 Clone Pipeline (group.experiment + step.score + waitForEvent + sleepUntil + cancelOn + defer)
export const wheelPipelineDispatcherFn = inngest.createFunction(
  {
    id: "station-8-wheel-dispatch",
    triggers: [{ event: "water/wheel.spin" }],
  },
  async ({ event, step }) => {
    const clones = event.data.clones as { glassId: string; cloneIndex: number }[];
    await step.sendEvent(
      "dispatch-clone-pipelines",
      clones.map((clone) => ({
        name: "water/clone.pipeline" as const,
        data: {
          sessionId: event.data.sessionId,
          spinId: event.data.spinId,
          glassId: clone.glassId,
          cloneIndex: clone.cloneIndex,
        },
      }))
    );
    return { dispatched: clones.length };
  }
);

export const clonePipelineFn = inngest.createFunction(
  {
    id: "station-8-to-11-clone-pipeline",
    triggers: [{ event: "water/clone.pipeline" }],
    // #region cancelOn
    cancelOn: [{ event: "water/mail.cancelled", match: "data.glassId" }],
    // #endregion cancelOn
  },
  async ({ event, step, group, defer }) => {
    const { sessionId, spinId, glassId, cloneIndex } = event.data as {
      sessionId: string;
      spinId: string;
      glassId: string;
      cloneIndex: number;
    };

    // #region group.experiment
    const { result: flavor, experimentRef } = await group.experiment("flavor-wheel", {
      variants: {
        natural: () => step.run("pour-natural", () => "natural" as const),
        lemon: () => step.run("squeeze-lemon", () => "lemon" as const),
        pickle: () => step.run("drop-pickle", () => "pickle" as const),
      },
      select: experiment.bucket(`${spinId}-${glassId}`, {
        weights: { natural: 40, lemon: 40, pickle: 20 },
      }),
    });
    // #endregion group.experiment

    // #region step.score
    await step.score("judge-flavor", {
      name: "judge-approval",
      value: flavor === "pickle" ? 0 : 1,
    });
    // #endregion step.score

    await step.run("announce-wheel-and-wait-approval", async () => {
      publish(sessionId, {
        type: "wheel:landed",
        flavor,
        judgeApproved: flavor !== "pickle",
        spinId,
        glassId,
        cloneIndex,
      });
      publish(sessionId, { type: "approval:waiting", glassId });
    });

    // #region approval.waitForEvent
    const decision = await step.waitForEvent("wait-for-approval", {
      event: "water/approval.decided",
      timeout: "10m",
      if: "async.data.glassId == event.data.glassId",
    });
    // #endregion approval.waitForEvent

    const approved = Boolean(decision?.data?.approved);
    await step.run("record-approval", async () => {
      publish(sessionId, { type: "approval:decided", glassId, approved });
    });

    if (!approved) {
      return { status: "rejected", glassId, flavor };
    }

    const deliverAt = await step.run("compute-delivery-time", async () => {
      const ts = Date.now() + 5000;
      publish(sessionId, { type: "mail:started", glassId, deliverAt: ts });
      return new Date(ts).toISOString();
    });

    await group.parallel({ mode: "race" }, async () => {
      return Promise.race([
        // #region step.sleepUntil
        step.sleepUntil("mail-delivery", deliverAt),
        // #endregion step.sleepUntil
        step.waitForEvent("wait-mail-fastforward", {
          event: "water/mail.fastforward",
          timeout: "10s",
          if: "async.data.glassId == event.data.glassId",
        }),
      ]);
    });

    await step.run("deliver-parcel", async () => {
      publish(sessionId, { type: "mail:delivered", glassId });
      publish(sessionId, { type: "station11:served", glassId, flavor });
    });

    // #region defer
    defer("delayed-water-rating", {
      function: waterRatingScorer,
      data: { sessionId, glassId, flavor },
      experiment: experimentRef,
    });
    // #endregion defer

    return { status: "served", glassId, flavor };
  }
);

export const functions = [
  sinkWashFn,
  djFaucetFn,
  diceRollFn,
  phoneCallFn,
  filterWaterFn,
  filterWarpFn,
  bacteriaBatchFn,
  lotteryFn,
  cloneCreatedConsumerFn,
  mailCancelledFn,
  wheelPipelineDispatcherFn,
  clonePipelineFn,
  waterRatingScorer,
];
