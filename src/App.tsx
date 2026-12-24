import { useCallback, useEffect, useRef, useState } from "react";
import { soundEngine } from "./audio/soundEngine";
import { EvaluatePage } from "./components/EvaluatePage";
import { PostcardOverlay } from "./components/PostcardOverlay";
import { TerminalDrawer } from "./components/TerminalDrawer";
import { TopBar } from "./components/TopBar";
import { StationStage, type StationStageHandle } from "./game/StationStage";
import type { StationNumber } from "./sim/primitives";

function createSessionId(): string {
  return `s-${Math.random().toString(36).slice(2, 10)}`;
}

function parsePreviewStation(): StationNumber | undefined {
  if (typeof window === "undefined") return undefined;
  const raw = new URLSearchParams(window.location.search).get("preview");
  if (!raw) return undefined;
  const n = Number(raw);
  if (Number.isInteger(n) && n >= 1 && n <= 11) {
    return n as StationNumber;
  }
  return undefined;
}

interface PreviewBtn {
  label: string;
  kind: string;
  payload?: unknown;
  bgClass: string;
  textClass?: string;
}

const PREVIEW_BUTTONS: Record<StationNumber, PreviewBtn[]> = {
  1: [
    { label: "Play", kind: "play", bgClass: "bg-[var(--sunflower)]" },
    { label: "Finish", kind: "finish", bgClass: "bg-[var(--kelly)]" },
    { label: "Reset", kind: "reset", bgClass: "bg-[var(--paper)]" },
  ],
  2: [
    { label: "Even", kind: "even", bgClass: "bg-[var(--kelly)]" },
    { label: "Odd", kind: "odd", bgClass: "bg-[var(--tomato)]", textClass: "text-[var(--paper)]" },
    { label: "Reset", kind: "reset", bgClass: "bg-[var(--paper)]" },
  ],
  3: [
    { label: "Scratch", kind: "scratch", payload: 148, bgClass: "bg-[var(--sunflower)]" },
    { label: "Quiet 3s", kind: "quiet", bgClass: "bg-[var(--aqua)]" },
    { label: "OK", kind: "success", bgClass: "bg-[var(--kelly)]" },
    { label: "Fail", kind: "fail", bgClass: "bg-[var(--tomato)]", textClass: "text-[var(--paper)]" },
    { label: "Reset", kind: "reset", bgClass: "bg-[var(--paper)]" },
  ],
  4: [
    { label: "Call", kind: "call", bgClass: "bg-[var(--aqua)]" },
    { label: "PRO", kind: "pro", bgClass: "bg-[var(--sunflower)]" },
    { label: "Flip", kind: "flip", bgClass: "bg-[var(--bubblegum)]" },
    { label: "Wake", kind: "wake", bgClass: "bg-[var(--kelly)]" },
    { label: "Reset", kind: "reset", bgClass: "bg-[var(--paper)]" },
  ],
  5: [
    { label: "Clog", kind: "clog", bgClass: "bg-[var(--tomato)]", textClass: "text-[var(--paper)]" },
    { label: "Clean", kind: "clean", bgClass: "bg-[var(--kelly)]" },
    { label: "Dive", kind: "dive", bgClass: "bg-[var(--aqua)]" },
    { label: "Reset", kind: "reset", bgClass: "bg-[var(--paper)]" },
  ],
  6: [
    { label: "Shot", kind: "shot", bgClass: "bg-[var(--sunflower)]" },
    { label: "Dump", kind: "dump", bgClass: "bg-[var(--kelly)]" },
    { label: "Reset", kind: "reset", bgClass: "bg-[var(--paper)]" },
  ],
  7: [
    { label: "Pull", kind: "pull", bgClass: "bg-[var(--sunflower)]" },
    { label: "Reset", kind: "reset", bgClass: "bg-[var(--paper)]" },
  ],
  8: [
    { label: "Spin", kind: "spin", bgClass: "bg-[var(--sunflower)]" },
    { label: "Natural", kind: "verdict_natural", bgClass: "bg-[var(--aqua)]" },
    { label: "Lemon", kind: "verdict_lemon", bgClass: "bg-[var(--sunflower)]" },
    { label: "Pickle", kind: "verdict_pickle", bgClass: "bg-[var(--kelly)]", textClass: "text-[var(--paper)]" },
    { label: "Reset", kind: "reset", bgClass: "bg-[var(--paper)]" },
  ],
  9: [
    { label: "Approve", kind: "approve", bgClass: "bg-[var(--kelly)]" },
    { label: "Reject", kind: "reject", bgClass: "bg-[var(--tomato)]", textClass: "text-[var(--paper)]" },
    { label: "Reset", kind: "reset", bgClass: "bg-[var(--paper)]" },
  ],
  10: [
    { label: "Travel", kind: "travel", bgClass: "bg-[var(--sunflower)]" },
    { label: "Deliver", kind: "ff", bgClass: "bg-[var(--kelly)]" },
    { label: "Cancel", kind: "cancel", bgClass: "bg-[var(--tomato)]", textClass: "text-[var(--paper)]" },
    { label: "Reset", kind: "reset", bgClass: "bg-[var(--paper)]" },
  ],
  11: [
    { label: "Served", kind: "served", bgClass: "bg-[var(--aqua)]" },
    { label: "Rate 5", kind: "rate", bgClass: "bg-[var(--sunflower)]" },
    { label: "Reset", kind: "reset", bgClass: "bg-[var(--paper)]" },
  ],
};

export default function App() {
  const pathname = typeof window !== "undefined" ? window.location.pathname : "/";
  const evalMatch = pathname.match(/^\/evaluate\/([^/]+)$/);

  if (evalMatch) {
    return <EvaluatePage glassId={decodeURIComponent(evalMatch[1])} />;
  }

  const previewStation = parsePreviewStation();

  const stageRef = useRef<StationStageHandle | null>(null);
  const [sessionId, setSessionId] = useState<string>(() => createSessionId());
  const [activeStation, setActiveStation] = useState<StationNumber>(previewStation ?? 1);
  const [started, setStarted] = useState<boolean>(Boolean(previewStation));
  const [showIntro, setShowIntro] = useState<boolean>(!previewStation);
  const [introTerminalLine, setIntroTerminalLine] = useState<string>(
    'console.log("Press play to start")'
  );
  const [muted, setMuted] = useState<boolean>(false);
  const [resetCounter, setResetCounter] = useState<number>(0);
  const [selectedGlassId, setSelectedGlassId] = useState<string | null>(null);
  const [showPostcard, setShowPostcard] = useState<boolean>(false);
  const [runEndedEmpty, setRunEndedEmpty] = useState<boolean>(false);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleReplay = useCallback(async () => {
    if (previewStation) {
      stageRef.current?.dispatchInput(previewStation, "reset");
      return;
    }
    try {
      await fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
    } catch {
      // Ignore network hiccup
    }
    setSessionId(createSessionId());
    setActiveStation(1);
    setSelectedGlassId(null);
    setShowPostcard(false);
    setRunEndedEmpty(false);
    setShowIntro(false);
    setResetCounter((c) => c + 1);
  }, [previewStation, sessionId]);

  useEffect(() => {
    const onReplayEvt = () => {
      void handleReplay();
    };
    window.addEventListener("glass:replay", onReplayEvt);
    return () => window.removeEventListener("glass:replay", onReplayEvt);
  }, [handleReplay]);

  const triggerPreview = (kind: string, payload?: unknown) => {
    if (!previewStation) return;
    soundEngine.unlock();
    stageRef.current?.dispatchInput(previewStation, kind, payload);
  };

  const previewButtons = previewStation ? PREVIEW_BUTTONS[previewStation] : [];

  return (
    <div className="w-screen h-screen bg-[var(--ink)] flex flex-col overflow-hidden">
      <TopBar
        activeStation={activeStation}
        muted={muted}
        showIntro={started && showIntro}
        onToggleMute={handleToggleMute}
        onReplay={handleReplay}
        onSkipIntro={() => setShowIntro(false)}
      />

      <div className="relative flex-1 min-h-0 flex flex-col">
        {!started ? (
          <div className="flex-1 w-full bg-[var(--ultramarine)] flex flex-col items-center justify-center gap-6 p-6">
            <h1 className="font-hand text-6xl md:text-8xl text-[var(--paper)] text-center tracking-wide drop-shadow-[6px_6px_0_#22160F] m-0">
              Glass of Doom
            </h1>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                setIntroTerminalLine('console.log("Hello world")');
                setStarted(true);
              }}
              className="px-10 py-4 bg-[var(--sunflower)] text-[var(--ink)] font-hand text-4xl border-[6px] border-[var(--ink)] rounded-[18px_28px_20px_26px] shadow-[6px_6px_0_#22160F] cursor-pointer active:translate-x-[3px] active:translate-y-[3px] transition"
            >
              PLAY
            </button>
          </div>
        ) : (
          <StationStage
            ref={stageRef}
            sessionId={sessionId}
            showIntro={showIntro}
            resetCounter={resetCounter}
            previewStation={previewStation}
            onIntroComplete={() => setShowIntro(false)}
            onIntroTerminalLine={setIntroTerminalLine}
            onStationChange={setActiveStation}
            onSelectGlass={setSelectedGlassId}
            onShowPostcard={(show) => {
              if (show && runEndedEmpty) return;
              setShowPostcard(show);
            }}
            onRunEndedEmpty={() => {
              setRunEndedEmpty(true);
              setShowPostcard(false);
            }}
          />
        )}

        {previewStation && (
          <div className="absolute top-3 right-3 z-30 flex items-center gap-2 bg-[var(--ink)] border-[4px] border-[var(--paper)] rounded-[12px_18px_14px_16px] p-2 shadow-[4px_4px_0_#22160F]">
            {previewButtons.map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => triggerPreview(btn.kind, btn.payload)}
                className={`px-3 py-1 rounded-[10px_8px_12px_9px] font-hand text-lg leading-tight border-[3px] border-[var(--ink)] cursor-pointer active:scale-95 transition ${btn.bgClass} ${btn.textClass ?? "text-[var(--ink)]"}`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        )}

        <PostcardOverlay
          visible={showPostcard && !showIntro && !runEndedEmpty}
          glassId={selectedGlassId}
        />
      </div>

      <TerminalDrawer
        activeStation={activeStation}
        introOverride={
          !previewStation && (!started || showIntro)
            ? !started
              ? 'console.log("Press play to start")'
              : introTerminalLine
            : null
        }
      />
    </div>
  );
}
