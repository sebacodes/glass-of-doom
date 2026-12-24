import crypto from "node:crypto";
import { evaluateDiceRoll, pickWeightedFlavor, type FlavorName } from "../sim/primitives.js";
import { consumeBurstPeakBpm, publish, recordBurstBpm, resolveSessionForGlass } from "./bus.js";
import type { ActionPayload } from "./events.js";

/**
 * In-process fallback runner used ONLY in non-production dev when neither Inngest Cloud keys
 * nor a local Inngest Dev Server (port 8288) are reachable.
 */
interface LocalSessionMem {
  sinkRunning: number;
  sinkSlots: boolean[];
  sinkQueue: { userId?: string; start: () => void }[];
  activeUsers: Set<string>;
  debounceTimer?: NodeJS.Timeout;
  phoneBusy: boolean;
  phoneQueue: { callId: string; isPro: boolean }[];
  waitingCallId?: string;
  waitingOperatorResolver?: () => void;
  bacteriaTimer?: NodeJS.Timeout;
  bacteriaCount: number;
  approvalResolvers: Map<string, (approved: boolean) => void>;
  mailResolvers: Map<string, { ff: () => void; cancel: () => void }>;
  ratingResolvers: Map<string, (stars: number) => void>;
  cloneFlavors: Map<string, FlavorName>;
}

const memMap = new Map<string, LocalSessionMem>();

function getMem(sessionId: string): LocalSessionMem {
  let mem = memMap.get(sessionId);
  if (!mem) {
    mem = {
      sinkRunning: 0,
      sinkSlots: [false, false, false, false, false],
      sinkQueue: [],
      activeUsers: new Set(),
      phoneBusy: false,
      phoneQueue: [],
      bacteriaCount: 0,
      approvalResolvers: new Map(),
      mailResolvers: new Map(),
      ratingResolvers: new Map(),
      cloneFlavors: new Map(),
    };
    memMap.set(sessionId, mem);
  }
  return mem;
}

export function resetLocalMem(sessionId: string): void {
  const prev = memMap.get(sessionId);
  if (prev?.debounceTimer) clearTimeout(prev.debounceTimer);
  if (prev?.bacteriaTimer) clearTimeout(prev.bacteriaTimer);
  memMap.delete(sessionId);
}

function drainSinkQueue(mem: LocalSessionMem): void {
  for (let i = 0; i < mem.sinkQueue.length && mem.sinkRunning < 5; i++) {
    const item = mem.sinkQueue[i];
    if (item.userId && mem.activeUsers.has(item.userId)) continue;
    mem.sinkQueue.splice(i, 1);
    item.start();
    i--;
  }
}

function runSinkTask(
  sessionId: string,
  mem: LocalSessionMem,
  kind: "gulp" | "twin" | "npc",
  slotHint?: number,
  userId?: string
): void {
  const start = () => {
    mem.sinkRunning++;
    if (userId) mem.activeUsers.add(userId);
    let slot =
      slotHint !== undefined && !mem.sinkSlots[slotHint]
        ? slotHint
        : mem.sinkSlots.findIndex((s) => !s);
    if (slot === -1) slot = 4;
    mem.sinkSlots[slot] = true;
    publish(sessionId, { type: "sink:entered", slot, kind });
    if (kind === "twin") {
      publish(sessionId, { type: "sink:twin_locked", locked: false });
    }
    setTimeout(() => {
      mem.sinkSlots[slot] = false;
      mem.sinkRunning = Math.max(0, mem.sinkRunning - 1);
      if (userId) mem.activeUsers.delete(userId);
      publish(sessionId, { type: "sink:finished", slot, kind });
      drainSinkQueue(mem);
    }, kind === "npc" ? 2800 : 3200);
  };

  const userBusy = Boolean(userId && mem.activeUsers.has(userId));
  if (mem.sinkRunning < 5 && !userBusy) {
    start();
  } else {
    if (kind === "twin") {
      publish(sessionId, { type: "sink:twin_locked", locked: true });
    }
    mem.sinkQueue.push({ userId, start });
  }
}

function processPhoneQueue(sessionId: string, mem: LocalSessionMem): void {
  if (mem.phoneBusy || mem.phoneQueue.length === 0) return;
  mem.phoneBusy = true;

  // Priority sorting: PRO (600) jumps ahead of waiting calls (0)
  const proIdx = mem.phoneQueue.findIndex((c) => c.isPro);
  const nextCall = proIdx >= 0 ? mem.phoneQueue.splice(proIdx, 1)[0] : mem.phoneQueue.shift()!;

  mem.waitingCallId = nextCall.callId;
  publish(sessionId, {
    type: "phone:serving",
    callId: nextCall.callId,
    isPro: nextCall.isPro,
    waitingForOperator: true,
  });

  new Promise<void>((resolve) => {
    mem.waitingOperatorResolver = resolve;
  }).then(() => {
    mem.waitingOperatorResolver = undefined;
    mem.waitingCallId = undefined;
    publish(sessionId, { type: "phone:completed", callId: nextCall.callId, woken: true });
    setTimeout(() => {
      mem.phoneBusy = false;
      processPhoneQueue(sessionId, mem);
    }, 3000);
  });
}

export async function dispatchLocalFallback(payload: ActionPayload): Promise<void> {
  switch (payload.name) {
    case "water/sink.enter": {
      const { sessionId, isTwin, isNpc, slotHint, userId } = payload.data;
      const mem = getMem(sessionId);
      const kind = isNpc ? "npc" : isTwin ? "twin" : "gulp";
      runSinkTask(sessionId, mem, kind, slotHint, userId);
      break;
    }
    case "water/faucet.scratch": {
      const { sessionId, bpm, peakBpm } = payload.data;
      const mem = getMem(sessionId);
      recordBurstBpm(sessionId, Math.max(bpm, peakBpm ?? 0));
      if (mem.debounceTimer) clearTimeout(mem.debounceTimer);
      mem.debounceTimer = setTimeout(() => {
        const peak = consumeBurstPeakBpm(sessionId);
        publish(sessionId, { type: "faucet:drop", bpm: peak, ok: peak >= 120 });
      }, 3000);
      break;
    }
    case "water/dice.thrown": {
      const { sessionId, roll: maybeRoll } = payload.data;
      const roll = maybeRoll ?? 1;
      const res = evaluateDiceRoll(roll);
      setTimeout(() => {
        if (res.shattered || !res.size) {
          publish(sessionId, { type: "dice:pigeon", roll });
        } else {
          publish(sessionId, { type: "dice:landed", roll, size: res.size });
        }
      }, 550);
      break;
    }
    case "water/phone.dial": {
      const { sessionId, callId, isPro } = payload.data;
      const mem = getMem(sessionId);
      mem.phoneQueue.push({ callId, isPro: Boolean(isPro) });
      publish(sessionId, { type: "phone:queued", callId, isPro: Boolean(isPro) });
      processPhoneQueue(sessionId, mem);
      break;
    }
    case "water/operator.woken": {
      const { sessionId, callId } = payload.data;
      const mem = getMem(sessionId);
      // Match strictly on callId (Section 8 #8)
      if (mem.waitingCallId && mem.waitingCallId === callId) {
        mem.waitingOperatorResolver?.();
      }
      break;
    }
    case "water/filter.start": {
      const { sessionId } = payload.data;
      publish(sessionId, { type: "filter:started" });
      setTimeout(() => publish(sessionId, { type: "filter:clog", attempt: 0, heartsLeft: 2 }), 700);
      setTimeout(() => publish(sessionId, { type: "filter:clog", attempt: 1, heartsLeft: 1 }), 1750);
      setTimeout(() => {
        publish(sessionId, { type: "filter:clean", heartsLeft: 1 });
        publish(sessionId, { type: "filter:done" });
      }, 2800);
      break;
    }
    case "water/bacteria.shot": {
      const { sessionId } = payload.data;
      const mem = getMem(sessionId);
      mem.bacteriaCount += 1;
      const flush = () => {
        if (mem.bacteriaTimer) {
          clearTimeout(mem.bacteriaTimer);
          mem.bacteriaTimer = undefined;
        }
        const count = mem.bacteriaCount;
        mem.bacteriaCount = 0;
        if (count > 0) {
          publish(sessionId, { type: "bacteria:dumped", count });
        }
      };
      if (mem.bacteriaCount >= 50) {
        flush();
      } else if (!mem.bacteriaTimer) {
        mem.bacteriaTimer = setTimeout(flush, 5000);
      }
      break;
    }
    case "water/lottery.pull": {
      const { sessionId, glassId } = payload.data;
      const r = Math.random();
      const multiplier = r < 0.2 ? 1 : r < 0.7 ? 2 : 3;
      const clones = Array.from({ length: multiplier }, (_, idx) => ({
        glassId: `${glassId}-c${idx + 1}-${crypto.randomUUID().slice(0, 6)}`,
        cloneIndex: idx,
      }));
      setTimeout(() => {
        clones.forEach((c) => {
          publish(sessionId, {
            type: "clone:registered",
            glassId: c.glassId,
            cloneIndex: c.cloneIndex,
            totalClones: multiplier,
          });
        });
        publish(sessionId, { type: "lottery:spun", multiplier, clones });
      }, 650);
      break;
    }
    case "water/wheel.spin": {
      const { sessionId, spinId, clones } = payload.data;
      const mem = getMem(sessionId);

      setTimeout(() => {
        for (const clone of clones) {
          const flavor = pickWeightedFlavor(Math.random());
          const judgeApproved = flavor !== "pickle";
          mem.cloneFlavors.set(clone.glassId, flavor);

          publish(sessionId, {
            type: "wheel:landed",
            flavor,
            judgeApproved,
            spinId,
            glassId: clone.glassId,
            cloneIndex: clone.cloneIndex,
          });
          publish(sessionId, { type: "approval:waiting", glassId: clone.glassId });

          new Promise<boolean>((resolve) => {
            mem.approvalResolvers.set(clone.glassId, resolve);
          }).then((approved) => {
            mem.approvalResolvers.delete(clone.glassId);
            publish(sessionId, { type: "approval:decided", glassId: clone.glassId, approved });
            if (!approved) return;

            const deliverAt = Date.now() + 5000;
            publish(sessionId, { type: "mail:started", glassId: clone.glassId, deliverAt });

            let settled = false;
            const deliver = () => {
              if (settled) return;
              settled = true;
              clearTimeout(sleepTimer);
              mem.mailResolvers.delete(clone.glassId);
              publish(sessionId, { type: "mail:delivered", glassId: clone.glassId });
              publish(sessionId, { type: "station11:served", glassId: clone.glassId, flavor });
              publish(sessionId, { type: "rating:waiting", glassId: clone.glassId });

              new Promise<number>((resolveRating) => {
                mem.ratingResolvers.set(clone.glassId, resolveRating);
              }).then((stars) => {
                mem.ratingResolvers.delete(clone.glassId);
                publish(sessionId, {
                  type: "rating:received",
                  glassId: clone.glassId,
                  stars,
                  flavor,
                });
              });
            };

            const sleepTimer = setTimeout(deliver, 5000);
            mem.mailResolvers.set(clone.glassId, {
              ff: deliver,
              cancel: () => {
                if (settled) return;
                settled = true;
                clearTimeout(sleepTimer);
                mem.mailResolvers.delete(clone.glassId);
                publish(sessionId, { type: "mail:cancelled", glassId: clone.glassId });
              },
            });
          });
        }
      }, 950);
      break;
    }
    case "water/approval.decided": {
      const { sessionId, glassId, approved } = payload.data;
      const mem = getMem(sessionId);
      mem.approvalResolvers.get(glassId)?.(approved);
      break;
    }
    case "water/mail.fastforward": {
      const { sessionId, glassId } = payload.data;
      const mem = getMem(sessionId);
      mem.mailResolvers.get(glassId)?.ff();
      break;
    }
    case "water/mail.cancelled": {
      const { sessionId, glassId } = payload.data;
      const mem = getMem(sessionId);
      mem.mailResolvers.get(glassId)?.cancel();
      break;
    }
    case "water/glass.rated": {
      const glassId = payload.data.glassId;
      const sessionId = payload.data.sessionId ?? resolveSessionForGlass(glassId);
      if (sessionId) {
        const mem = getMem(sessionId);
        const resolver = mem.ratingResolvers.get(glassId);
        if (resolver) {
          resolver(payload.data.stars);
        } else {
          const flavor = mem.cloneFlavors.get(glassId) ?? "natural";
          publish(sessionId, {
            type: "rating:received",
            glassId,
            stars: payload.data.stars,
            flavor,
          });
        }
      }
      break;
    }
  }
}
