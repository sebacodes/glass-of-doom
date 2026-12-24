export type StationNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export type FlavorName = "natural" | "lemon" | "pickle";

export interface StationMeta {
  station: StationNumber;
  act: 1 | 2 | 3;
  name: string;
  primitiveLabel: string;
  regions: string[];
  skyColor: string;
}

export const STATIONS: StationMeta[] = [
  {
    station: 1,
    act: 1,
    name: "Sink",
    primitiveLabel: "concurrency",
    regions: ["concurrency"],
    skyColor: "#FF4A2B",
  },
  {
    station: 2,
    act: 1,
    name: "Dice",
    primitiveLabel: "NonRetriableError · onFailure",
    regions: ["NonRetriableError", "onFailure"],
    skyColor: "#13B95B",
  },
  {
    station: 3,
    act: 1,
    name: "DJ Faucet",
    primitiveLabel: "debounce · step.run",
    regions: ["debounce", "step.run"],
    skyColor: "#2A3CFF",
  },
  {
    station: 4,
    act: 2,
    name: "Phone",
    primitiveLabel: "throttle · priority · step.waitForEvent",
    regions: ["throttle", "priority", "step.waitForEvent"],
    skyColor: "#FF6FB5",
  },
  {
    station: 5,
    act: 2,
    name: "Filter",
    primitiveLabel: "step.invoke",
    regions: ["step.invoke"],
    skyColor: "#2A3CFF",
  },
  {
    station: 6,
    act: 2,
    name: "Bacteria",
    primitiveLabel: "batchEvents",
    regions: ["batchEvents"],
    skyColor: "#23D5E8",
  },
  {
    station: 7,
    act: 3,
    name: "Lottery",
    primitiveLabel: "step.sendEvent",
    regions: ["step.sendEvent"],
    skyColor: "#FF4A2B",
  },
  {
    station: 8,
    act: 3,
    name: "Fortune Wheel",
    primitiveLabel: "group.experiment · step.score",
    regions: ["group.experiment", "step.score"],
    skyColor: "#2A3CFF",
  },
  {
    station: 9,
    act: 3,
    name: "Approval",
    primitiveLabel: "step.waitForEvent",
    regions: ["approval.waitForEvent"],
    skyColor: "#FF6FB5",
  },
  {
    station: 10,
    act: 3,
    name: "Mail",
    primitiveLabel: "step.sleepUntil · cancelOn",
    regions: ["step.sleepUntil", "cancelOn"],
    skyColor: "#23D5E8",
  },
  {
    station: 11,
    act: 3,
    name: "QR Code",
    primitiveLabel: "defer · createScorer",
    regions: ["defer", "createScorer"],
    skyColor: "#FF4A2B",
  },
];

export const GITHUB_REPO_URL =
  "https://github.com/inngest/12-days-of-workflows/tree/main";

/**
 * Extracts 1-2 representative code lines from a `#region <name>` block inside functions.ts,
 * stripping leading common indentation so nothing clips in the 180px terminal.
 */
export function extractRegionSnippet(source: string, regionName: string): string[] {
  const escaped = regionName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const startRegex = new RegExp(`//\\s*#region\\s+${escaped}\\b`);
  const endRegex = new RegExp(`//\\s*#endregion\\s+${escaped}\\b`);

  const lines = source.split(/\r?\n/);
  const startIdx = lines.findIndex((line) => startRegex.test(line));
  if (startIdx === -1) return [];

  const endIdx = lines.findIndex(
    (line, idx) => idx > startIdx && endRegex.test(line)
  );
  const sliceEnd = endIdx === -1 ? lines.length : endIdx;
  const rawBlock = lines
    .slice(startIdx + 1, sliceEnd)
    .filter((line) => line.trim().length > 0);

  if (rawBlock.length === 0) return [];

  const minIndent = rawBlock.reduce((min, line) => {
    const match = line.match(/^(\s*)/);
    const len = match ? match[1].length : 0;
    return Math.min(min, len);
  }, Infinity);

  return rawBlock
    .map((line) => line.slice(minIndent === Infinity ? 0 : minIndent))
    .slice(0, 2);
}

/**
 * Builds the 1-2 line terminal preview for a given station directly from functions.ts source.
 */
export function getStationSnippet(source: string, station: StationNumber): string[] {
  const meta = STATIONS.find((s) => s.station === station) ?? STATIONS[0];
  for (const region of meta.regions) {
    const lines = extractRegionSnippet(source, region);
    if (lines.length > 0) return lines;
  }
  return [];
}

/**
 * Deterministic weighted selection helper matching { natural: 40, lemon: 40, pickle: 20 }.
 */
export function pickWeightedFlavor(roll01: number): FlavorName {
  const clamped = Math.max(0, Math.min(0.999999, roll01));
  if (clamped < 0.4) return "natural";
  if (clamped < 0.8) return "lemon";
  return "pickle";
}

/**
 * Deterministic dice evaluation: odd shatters, even sets Gulp size S/M/L.
 */
export function evaluateDiceRoll(roll: number): {
  shattered: boolean;
  size: "S" | "M" | "L" | null;
} {
  if (roll % 2 !== 0) {
    return { shattered: true, size: null };
  }
  return {
    shattered: false,
    size: roll === 2 ? "S" : roll === 4 ? "M" : "L",
  };
}

/**
 * Computes BPM from an array of recent scratch timestamps (ms).
 */
export function computeScratchBpm(timestampsMs: number[], nowMs: number): number {
  const windowMs = 2000;
  const recent = timestampsMs.filter((t) => nowMs - t <= windowMs);
  if (recent.length < 2) {
    return recent.length === 1 ? 45 : 0;
  }
  const spanMs = Math.max(250, nowMs - recent[0]);
  const beatsPerMin = Math.round(((recent.length - 1) / spanMs) * 60_000 * 0.6);
  return Math.min(220, Math.max(40, beatsPerMin));
}
