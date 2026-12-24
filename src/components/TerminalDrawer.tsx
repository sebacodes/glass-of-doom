import { useEffect, useState } from "react";
import functionsSource from "../inngest/functions.ts?raw";
import {
  GITHUB_REPO_URL,
  STATIONS,
  extractRegionSnippet,
  getStationSnippet,
  type StationNumber,
} from "../sim/primitives";
import { THEME } from "../theme";

interface TerminalDrawerProps {
  activeStation: StationNumber;
  introOverride?: string | null;
}

function HandExternalIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M11 4 L16 4 L16 9"
        fill="none"
        stroke={THEME.aqua}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 4 L8 12"
        stroke={THEME.aqua}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M14 11 L14 16 L4 16 L4 6 L9 6"
        fill="none"
        stroke={THEME.aqua}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TerminalDrawer({ activeStation, introOverride }: TerminalDrawerProps) {
  const isIntroMode = introOverride !== undefined && introOverride !== null;
  const meta = STATIONS.find((s) => s.station === activeStation) ?? STATIONS[0];
  const [rotation, setRotation] = useState<{ station: StationNumber; idx: number }>({
    station: activeStation,
    idx: 0,
  });

  const regionIdx =
    !isIntroMode && rotation.station === activeStation && rotation.idx < meta.regions.length
      ? rotation.idx
      : 0;

  useEffect(() => {
    setRotation({ station: activeStation, idx: 0 });
    if (isIntroMode || meta.regions.length <= 1) return;
    const timer = window.setInterval(() => {
      setRotation((prev) => {
        const base = prev.station === activeStation ? prev.idx : 0;
        return { station: activeStation, idx: (base + 1) % meta.regions.length };
      });
    }, 3000);
    return () => window.clearInterval(timer);
  }, [activeStation, isIntroMode, meta.regions.length]);

  const activeRegion = meta.regions[regionIdx] ?? meta.regions[0];
  const headerLabel = isIntroMode
    ? ""
    : meta.regions.length > 1
      ? activeRegion
      : meta.primitiveLabel;
  const extracted = activeRegion ? extractRegionSnippet(functionsSource, activeRegion) : [];
  const lines =
    extracted.length > 0 ? extracted : getStationSnippet(functionsSource, activeStation);

  return (
    <footer className="h-[clamp(112px,16.67vh,176px)] w-full bg-[var(--ink)] px-5 md:px-8 py-3 flex flex-col justify-between shrink-0 z-20">
      <div className="flex items-center justify-between gap-4">
        <span className="font-code text-sm md:text-base font-bold text-[var(--sunflower)] tracking-tight">
          {headerLabel}
        </span>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="font-code text-xs md:text-sm font-semibold text-[var(--aqua)] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <span>GitHub</span>
          <HandExternalIcon />
        </a>
      </div>

      <div className="flex-1 mt-2 overflow-hidden bg-[var(--ink)] px-4 py-2.5 border-[3px] border-[var(--paper)] rounded-[12px_18px_10px_16px]">
        <pre className="font-code text-xs md:text-sm leading-relaxed text-[var(--paper)] whitespace-pre overflow-x-auto m-0">
          {isIntroMode ? introOverride : lines.slice(0, 2).join("\n")}
        </pre>
      </div>
    </footer>
  );
}
