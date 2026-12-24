import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  STATIONS,
  computeScratchBpm,
  evaluateDiceRoll,
  extractRegionSnippet,
  getStationSnippet,
  pickWeightedFlavor,
} from "./primitives";

const functionsSource = fs.readFileSync(
  path.resolve(process.cwd(), "src/inngest/functions.ts"),
  "utf-8"
);

describe("Splash Arcade primitives & snippet extraction", () => {
  it("defines all 11 stations across 3 acts", () => {
    expect(STATIONS).toHaveLength(11);
    expect(STATIONS[0].act).toBe(1);
    expect(STATIONS[3].act).toBe(2);
    expect(STATIONS[6].act).toBe(3);
  });

  it("extracts literal values from #region markers for every station", () => {
    for (const st of STATIONS) {
      const lines = getStationSnippet(functionsSource, st.station);
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.length).toBeLessThanOrEqual(2);
    }

    expect(extractRegionSnippet(functionsSource, "concurrency").join(" ")).toContain("limit: 5");
    expect(extractRegionSnippet(functionsSource, "debounce").join(" ")).toContain('period: "3s"');
    expect(extractRegionSnippet(functionsSource, "batchEvents").join(" ")).toContain("maxSize: 50");
  });

  it("evaluates dice odd/even outcomes", () => {
    expect(evaluateDiceRoll(1)).toEqual({ shattered: true, size: null });
    expect(evaluateDiceRoll(3)).toEqual({ shattered: true, size: null });
    expect(evaluateDiceRoll(5)).toEqual({ shattered: true, size: null });
    expect(evaluateDiceRoll(2)).toEqual({ shattered: false, size: "S" });
    expect(evaluateDiceRoll(4)).toEqual({ shattered: false, size: "M" });
    expect(evaluateDiceRoll(6)).toEqual({ shattered: false, size: "L" });
  });

  it("picks weighted wheel slices at 40/40/20", () => {
    expect(pickWeightedFlavor(0.1)).toBe("natural");
    expect(pickWeightedFlavor(0.55)).toBe("lemon");
    expect(pickWeightedFlavor(0.9)).toBe("pickle");
  });

  it("computes DJ scratch BPM from rapid scratches", () => {
    const now = 10_000;
    const rapid = [9000, 9200, 9400, 9600, 9800];
    expect(computeScratchBpm(rapid, now)).toBeGreaterThanOrEqual(120);
    expect(computeScratchBpm([], now)).toBe(0);
  });
});
