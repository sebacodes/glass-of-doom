import type { Response } from "express";
import type { FlavorName, StationNumber } from "../sim/primitives.js";

export interface CloneState {
  glassId: string;
  cloneIndex: number;
  flavor?: FlavorName;
  judgeApproved?: boolean;
  waitingApproval?: boolean;
  approved?: boolean;
  deliverAt?: number;
  cancelled?: boolean;
  served?: boolean;
  rating?: number;
}

export interface SessionState {
  sessionId: string;
  activeStation: StationNumber;
  sinkSlots: (string | null)[];
  twinLocked: boolean;
  gulpSize: "S" | "M" | "L";
  shattered: boolean;
  waitingForOperator: boolean;
  activeCallId: string | null;
  filterHearts: number;
  filterClean: boolean;
  bacteriaTokens: number;
  clones: CloneState[];
  selectedGlassId: string | null;
  flavor: FlavorName | null;
  judgeApproved: boolean | null;
  peakBpm: number;
  hasDeliveredGlass: boolean;
  allClonesSettled: boolean;
}

export type StreamEvent =
  | { type: "state:snapshot"; state: SessionState }
  | { type: "sink:entered"; slot: number; kind: "gulp" | "twin" | "npc" }
  | { type: "sink:twin_locked"; locked: boolean }
  | { type: "sink:finished"; slot: number; kind: "gulp" | "twin" | "npc" }
  | { type: "faucet:drop"; bpm: number; ok: boolean }
  | { type: "dice:landed"; roll: number; size: "S" | "M" | "L" }
  | { type: "dice:pigeon"; roll: number }
  | { type: "phone:queued"; callId: string; isPro: boolean }
  | { type: "phone:serving"; callId: string; isPro: boolean; waitingForOperator: boolean }
  | { type: "phone:completed"; callId: string; woken: boolean }
  | { type: "filter:started" }
  | { type: "filter:clog"; attempt: number; heartsLeft: number }
  | { type: "filter:clean"; heartsLeft: number }
  | { type: "filter:done" }
  | { type: "bacteria:dumped"; count: number }
  | { type: "lottery:spun"; multiplier: number; clones: { glassId: string; cloneIndex: number }[] }
  | { type: "clone:registered"; glassId: string; cloneIndex: number; totalClones: number }
  | {
      type: "wheel:landed";
      flavor: FlavorName;
      judgeApproved: boolean;
      spinId: string;
      glassId?: string;
      cloneIndex?: number;
    }
  | { type: "approval:waiting"; glassId: string }
  | { type: "approval:decided"; glassId: string; approved: boolean }
  | { type: "mail:started"; glassId: string; deliverAt: number }
  | { type: "mail:cancelled"; glassId: string }
  | { type: "mail:delivered"; glassId: string }
  | { type: "station11:served"; glassId: string; flavor: FlavorName }
  | { type: "run:ended_empty" }
  | { type: "rating:waiting"; glassId: string }
  | { type: "rating:received"; glassId: string; stars: number; flavor: FlavorName };

const sessions = new Map<string, SessionState>();
const sessionEventLogs = new Map<string, { seq: number; event: StreamEvent }[]>();
const sessionSeq = new Map<string, number>();
const glassToSession = new Map<string, string>();
const subscribers = new Map<string, Set<Response>>();

export function createInitialSessionState(sessionId: string): SessionState {
  return {
    sessionId,
    activeStation: 1,
    sinkSlots: [null, null, null, null, null],
    twinLocked: false,
    gulpSize: "M",
    shattered: false,
    waitingForOperator: false,
    activeCallId: null,
    filterHearts: 3,
    filterClean: false,
    bacteriaTokens: 0,
    clones: [],
    selectedGlassId: null,
    flavor: null,
    judgeApproved: null,
    peakBpm: 0,
    hasDeliveredGlass: false,
    allClonesSettled: false,
  };
}

export function getOrCreateSession(sessionId: string): SessionState {
  let state = sessions.get(sessionId);
  if (!state) {
    state = createInitialSessionState(sessionId);
    sessions.set(sessionId, state);
  }
  return state;
}

export function resetSessionState(sessionId: string): SessionState {
  const fresh = createInitialSessionState(sessionId);
  sessions.set(sessionId, fresh);
  sessionEventLogs.delete(sessionId);
  sessionSeq.delete(sessionId);
  return fresh;
}

export function getEventsSince(
  sessionId: string,
  sinceSeq: number
): { events: { seq: number; event: StreamEvent }[]; latestSeq: number } {
  const log = sessionEventLogs.get(sessionId) ?? [];
  const latestSeq = sessionSeq.get(sessionId) ?? 0;
  return {
    events: log.filter((entry) => entry.seq > sinceSeq),
    latestSeq,
  };
}

export function registerGlassSession(glassId: string, sessionId: string): void {
  glassToSession.set(glassId, sessionId);
}

export function resolveSessionForGlass(glassId: string): string | undefined {
  return glassToSession.get(glassId);
}

export function recordBurstBpm(sessionId: string, bpm: number): number {
  const state = getOrCreateSession(sessionId);
  state.peakBpm = Math.max(state.peakBpm, bpm);
  return state.peakBpm;
}

export function consumeBurstPeakBpm(sessionId: string): number {
  const state = getOrCreateSession(sessionId);
  const peak = state.peakBpm;
  state.peakBpm = 0;
  return peak;
}

export function areAllClonesSettled(state: SessionState): boolean {
  if (state.clones.length === 0) return false;
  return state.clones.every((c) => c.approved === false || c.cancelled === true || c.served === true);
}

export function addSseClient(sessionId: string, res: Response): void {
  let set = subscribers.get(sessionId);
  if (!set) {
    set = new Set();
    subscribers.set(sessionId, set);
  }
  set.add(res);
  const snapshot: StreamEvent = {
    type: "state:snapshot",
    state: getOrCreateSession(sessionId),
  };
  res.write(`data: ${JSON.stringify(snapshot)}\n\n`);
}

export function removeSseClient(sessionId: string, res: Response): void {
  const set = subscribers.get(sessionId);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) {
    subscribers.delete(sessionId);
  }
}

export function publish(sessionId: string, event: StreamEvent): void {
  const state = getOrCreateSession(sessionId);
  const emit = (ev: StreamEvent) => {
    const seq = (sessionSeq.get(sessionId) ?? 0) + 1;
    sessionSeq.set(sessionId, seq);
    let log = sessionEventLogs.get(sessionId);
    if (!log) {
      log = [];
      sessionEventLogs.set(sessionId, log);
    }
    log.push({ seq, event: ev });
    if (log.length > 200) {
      log.shift();
    }

    const clients = subscribers.get(sessionId);
    if (!clients) return;
    const payload = `id: ${seq}\ndata: ${JSON.stringify(ev)}\n\n`;
    for (const res of clients) {
      try {
        res.write(payload);
      } catch {
        clients.delete(res);
      }
    }
  };

  switch (event.type) {
    case "sink:entered": {
      state.sinkSlots[event.slot] = event.kind;
      break;
    }
    case "sink:twin_locked": {
      state.twinLocked = event.locked;
      break;
    }
    case "sink:finished": {
      state.sinkSlots[event.slot] = null;
      if (event.kind === "gulp") {
        state.activeStation = Math.max(state.activeStation, 2) as StationNumber;
      }
      break;
    }
    case "faucet:drop": {
      if (event.ok) {
        state.activeStation = Math.max(state.activeStation, 4) as StationNumber;
      }
      break;
    }
    case "dice:landed": {
      state.shattered = false;
      state.gulpSize = event.size;
      state.activeStation = Math.max(state.activeStation, 3) as StationNumber;
      break;
    }
    case "dice:pigeon": {
      state.shattered = true;
      break;
    }
    case "phone:serving": {
      state.waitingForOperator = event.waitingForOperator;
      state.activeCallId = event.callId;
      break;
    }
    case "phone:completed": {
      state.waitingForOperator = false;
      state.activeCallId = null;
      // Timeout is NOT a success!
      if (event.woken) {
        state.activeStation = Math.max(state.activeStation, 5) as StationNumber;
      }
      break;
    }
    case "filter:clog": {
      state.filterHearts = event.heartsLeft;
      break;
    }
    case "filter:clean": {
      state.filterHearts = event.heartsLeft;
      state.filterClean = true;
      break;
    }
    case "filter:done": {
      state.filterClean = true;
      state.activeStation = Math.max(state.activeStation, 6) as StationNumber;
      break;
    }
    case "bacteria:dumped": {
      state.bacteriaTokens = event.count;
      state.activeStation = Math.max(state.activeStation, 7) as StationNumber;
      break;
    }
    case "lottery:spun": {
      state.clones = event.clones.map((c) => {
        registerGlassSession(c.glassId, sessionId);
        return {
          glassId: c.glassId,
          cloneIndex: c.cloneIndex,
        };
      });
      state.selectedGlassId = state.clones[0]?.glassId ?? null;
      state.allClonesSettled = false;
      state.hasDeliveredGlass = false;
      state.activeStation = Math.max(state.activeStation, 8) as StationNumber;
      break;
    }
    case "wheel:landed": {
      if (event.glassId) {
        const clone = state.clones.find((c) => c.glassId === event.glassId);
        if (clone) {
          clone.flavor = event.flavor;
          clone.judgeApproved = event.judgeApproved;
        }
        if (event.cloneIndex === 0 || state.flavor === null) {
          state.flavor = event.flavor;
          state.judgeApproved = event.judgeApproved;
        }
      } else {
        state.flavor = event.flavor;
        state.judgeApproved = event.judgeApproved;
        for (const c of state.clones) {
          c.flavor = event.flavor;
          c.judgeApproved = event.judgeApproved;
        }
      }
      state.activeStation = Math.max(state.activeStation, 9) as StationNumber;
      break;
    }
    case "approval:waiting": {
      const clone = state.clones.find((c) => c.glassId === event.glassId);
      if (clone) clone.waitingApproval = true;
      break;
    }
    case "approval:decided": {
      const clone = state.clones.find((c) => c.glassId === event.glassId);
      if (clone) {
        clone.waitingApproval = false;
        clone.approved = event.approved;
      }
      state.allClonesSettled = areAllClonesSettled(state);
      emit(event);
      if (state.allClonesSettled && !state.hasDeliveredGlass) {
        const anyApprovedPendingMail = state.clones.some(
          (c) => c.approved === true && !c.cancelled && !c.served
        );
        if (!anyApprovedPendingMail) {
          emit({ type: "run:ended_empty" });
        }
      }
      return;
    }
    case "mail:started": {
      const clone = state.clones.find((c) => c.glassId === event.glassId);
      if (clone) clone.deliverAt = event.deliverAt;
      state.activeStation = Math.max(state.activeStation, 10) as StationNumber;
      break;
    }
    case "mail:cancelled": {
      const clone = state.clones.find((c) => c.glassId === event.glassId);
      if (clone?.served) {
        return;
      }
      if (clone) clone.cancelled = true;
      state.allClonesSettled = areAllClonesSettled(state);
      emit(event);
      if (state.allClonesSettled && !state.hasDeliveredGlass) {
        emit({ type: "run:ended_empty" });
      }
      return;
    }
    case "mail:delivered": {
      state.hasDeliveredGlass = true;
      const clone = state.clones.find((c) => c.glassId === event.glassId);
      if (clone) clone.served = true;
      state.allClonesSettled = areAllClonesSettled(state);
      break;
    }
    case "station11:served": {
      state.hasDeliveredGlass = true;
      const clone = state.clones.find((c) => c.glassId === event.glassId);
      if (clone) {
        clone.served = true;
        clone.flavor = event.flavor;
      }
      state.selectedGlassId = state.selectedGlassId ?? event.glassId;
      state.allClonesSettled = areAllClonesSettled(state);
      state.activeStation = 11;
      break;
    }
    case "rating:received": {
      const clone = state.clones.find((c) => c.glassId === event.glassId);
      if (clone) clone.rating = event.stars;
      break;
    }
    default:
      break;
  }

  emit(event);
}
