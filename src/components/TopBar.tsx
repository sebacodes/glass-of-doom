import type { StationNumber } from "../sim/primitives";
import { THEME } from "../theme";

interface TopBarProps {
  activeStation: StationNumber;
  muted: boolean;
  showIntro: boolean;
  onToggleMute: () => void;
  onReplay: () => void;
  onSkipIntro: () => void;
}

function MuteBlobIcon({ muted }: { muted: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 28 28" aria-hidden="true">
      <path
        d="M4 11 L10 10 L17 4 L18 24 L10 18 L4 17 Z"
        fill={THEME.paper}
        stroke={THEME.ink}
        strokeWidth="2.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {muted ? (
        <>
          <path
            d="M21 10 L26 18"
            stroke={THEME.tomato}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M26 10 L21 18"
            stroke={THEME.tomato}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <path
            d="M21 10 Q24 14 21 18"
            fill="none"
            stroke={THEME.paper}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M24 7 Q28 14 24 21"
            fill="none"
            stroke={THEME.paper}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

function ReplayBlobIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 28 28" aria-hidden="true">
      <path
        d="M22 14 A8 8 0 1 1 18 7"
        fill="none"
        stroke={THEME.ink}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M17 3 L23 8 L16 10 Z"
        fill={THEME.ink}
        stroke={THEME.ink}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SkipBlobIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 28 28" aria-hidden="true">
      <path
        d="M5 7 L14 14 L5 21 Z"
        fill={THEME.ink}
        stroke={THEME.ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M14 7 L23 14 L14 21 Z"
        fill={THEME.ink}
        stroke={THEME.ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TopBar({
  activeStation,
  muted,
  showIntro,
  onToggleMute,
  onReplay,
  onSkipIntro,
}: TopBarProps) {
  return (
    <header className="h-[clamp(50px,6.67vh,74px)] w-full bg-black px-4 md:px-6 flex items-center justify-between gap-4 shrink-0 z-20">
      {/* Left: Inngest x CodeTV logos directly on black */}
      <div className="flex items-center gap-3 md:gap-4 shrink-0">
        <img
          src="/assets/aistudio/inngest_ef37b9dc.png"
          alt="Inngest"
          className="h-8 md:h-9 w-auto object-contain"
          referrerPolicy="no-referrer"
        />
        <svg
          width="24"
          height="24"
          viewBox="0 0 28 28"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M5 6 L23 22"
            stroke={THEME.sunflower}
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M23 5 L5 23"
            stroke={THEME.sunflower}
            strokeWidth="5.5"
            strokeLinecap="round"
          />
        </svg>
        <img
          src="/assets/aistudio/codetv_edbcd44b.webp"
          alt="CodeTV"
          className="h-8 md:h-9 w-auto object-contain"
          referrerPolicy="no-referrer"
        />
      </div>

      {/* Center: 11 hand-drawn beads on a wobbly string */}
      <div
        className="relative flex items-center justify-center flex-1 max-w-[660px] px-2"
        aria-label={`Station ${activeStation} of 11`}
      >
        <svg
          className="absolute inset-x-2 w-[calc(100%-16px)] h-7 pointer-events-none"
          viewBox="0 0 600 28"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M 0 14 Q 60 8 120 15 T 240 13 T 360 16 T 480 12 T 600 14"
            fill="none"
            stroke={THEME.paper}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <div className="relative flex items-center justify-between w-full">
          {Array.from({ length: 11 }, (_, idx) => {
            const st = (idx + 1) as StationNumber;
            const isDone = st < activeStation;
            const isActive = st === activeStation;
            const fill = isDone
              ? THEME.kelly
              : isActive
              ? THEME.sunflower
              : THEME.ink;
            const r = isActive ? 10 : 8;
            return (
              <svg
                key={st}
                width={isActive ? 26 : 22}
                height={isActive ? 26 : 22}
                viewBox="0 0 26 26"
                aria-hidden="true"
                className={isActive ? "animate-ink-pulse" : ""}
              >
                <path
                  d={`M ${13 - r} 13 Q 13 ${13 - r - 1.2} ${13 + r} 13 Q 13 ${13 + r + 1.1} ${13 - r} 13 Z`}
                  fill={fill}
                  stroke={THEME.paper}
                  strokeWidth={isActive ? 3.2 : 2.6}
                />
              </svg>
            );
          })}
        </div>
      </div>

      {/* Right: Hand-drawn ink blob controls */}
      <div className="flex items-center gap-2.5 shrink-0">
        {showIntro && (
          <button
            type="button"
            onClick={onSkipIntro}
            aria-label="Skip intro"
            className="h-10 w-10 bg-[var(--sunflower)] border-[3px] border-[var(--paper)] rounded-[14px_10px_16px_11px] flex items-center justify-center active:scale-95 transition cursor-pointer"
          >
            <SkipBlobIcon />
          </button>
        )}
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? "Unmute audio" : "Mute audio"}
          className="h-10 w-10 bg-black border-[3px] border-[var(--paper)] rounded-[11px_15px_12px_16px] flex items-center justify-center active:scale-95 transition cursor-pointer"
        >
          <MuteBlobIcon muted={muted} />
        </button>
        <button
          type="button"
          onClick={onReplay}
          aria-label="Replay machine"
          className="h-10 w-10 bg-[var(--aqua)] border-[3px] border-[var(--paper)] rounded-[16px_11px_13px_15px] flex items-center justify-center active:scale-95 transition cursor-pointer"
        >
          <ReplayBlobIcon />
        </button>
      </div>
    </header>
  );
}
