import Phaser from "phaser";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { StreamEvent } from "../inngest/bus";
import type { StationNumber } from "../sim/primitives";
import { STAGE, getStationBgColor } from "../theme";
import { IntroScene } from "./IntroScene";
import { SplashArcadeScene, type StageCallbacks } from "./SplashArcadeScene";

export interface StationStageHandle {
  dispatchInput: (station: StationNumber, kind: string, payload?: unknown) => void;
}

interface StationStageProps {
  sessionId: string;
  showIntro: boolean;
  resetCounter: number;
  previewStation?: StationNumber;
  onIntroComplete: () => void;
  onIntroTerminalLine?: (text: string) => void;
  onStationChange: (station: StationNumber) => void;
  onSelectGlass: (glassId: string) => void;
  onShowPostcard: (show: boolean) => void;
  onRunEndedEmpty?: () => void;
}

export const StationStage = forwardRef<StationStageHandle, StationStageProps>(function StationStage(
  {
    sessionId,
    showIntro,
    resetCounter,
    previewStation,
    onIntroComplete,
    onIntroTerminalLine,
    onStationChange,
    onSelectGlass,
    onShowPostcard,
    onRunEndedEmpty,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  const callbacksRef = useRef({
    onIntroComplete,
    onIntroTerminalLine,
    onStationChange,
    onSelectGlass,
    onShowPostcard,
    onRunEndedEmpty,
  });
  callbacksRef.current = {
    onIntroComplete,
    onIntroTerminalLine,
    onStationChange,
    onSelectGlass,
    onShowPostcard,
    onRunEndedEmpty,
  };

  useImperativeHandle(
    ref,
    () => ({
      dispatchInput(station: StationNumber, kind: string, payload?: unknown) {
        const game = gameRef.current;
        if (!game) return;
        const main = game.scene.getScene("SplashArcadeScene") as SplashArcadeScene | undefined;
        if (main && game.scene.isActive("SplashArcadeScene")) {
          main.dispatchStationInput(station, kind, payload);
        }
      },
    }),
    []
  );

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const stageCallbacks: StageCallbacks = {
      sessionId,
      previewStation,
      onStationChange: (st: StationNumber) => callbacksRef.current.onStationChange(st),
      onSelectGlass: (id: string) => callbacksRef.current.onSelectGlass(id),
      onShowPostcard: (show: boolean) => callbacksRef.current.onShowPostcard(show),
      onRunEndedEmpty: () => callbacksRef.current.onRunEndedEmpty?.(),
    };

    const useIntro = showIntro && !previewStation;
    const introScene = new IntroScene();
    const arcadeScene = new SplashArcadeScene();

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: STAGE.width,
      height: STAGE.height,
      backgroundColor: getStationBgColor(previewStation ?? 1),
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      callbacks: {
        preBoot: (bootedGame) => {
          bootedGame.registry.set("stageCallbacks", stageCallbacks);
          bootedGame.registry.set("skipIntro", !useIntro);
          bootedGame.registry.set("onIntroComplete", () =>
            callbacksRef.current.onIntroComplete()
          );
          bootedGame.registry.set("onIntroTerminalLine", (text: string) =>
            callbacksRef.current.onIntroTerminalLine?.(text)
          );
        },
      },
      scene: useIntro ? [introScene, arcadeScene] : [arcadeScene],
    });
    gameRef.current = game;

    let evtSource: EventSource | null = null;
    let pollTimer: number | null = null;
    let lastSeq = 0;
    const pendingEvents: StreamEvent[] = [];

    const deliverEvent = (ev: StreamEvent) => {
      const main = game.scene.getScene("SplashArcadeScene") as SplashArcadeScene | undefined;
      if (main && game.scene.isActive("SplashArcadeScene")) {
        while (pendingEvents.length > 0) {
          main.applyStreamEvent(pendingEvents.shift()!);
        }
        main.applyStreamEvent(ev);
      } else {
        pendingEvents.push(ev);
      }
    };

    const flushTimer = window.setInterval(() => {
      const main = game.scene.getScene("SplashArcadeScene") as SplashArcadeScene | undefined;
      if (main && game.scene.isActive("SplashArcadeScene") && pendingEvents.length > 0) {
        while (pendingEvents.length > 0) {
          main.applyStreamEvent(pendingEvents.shift()!);
        }
      }
    }, 200);

    if (!previewStation) {
      evtSource = new EventSource(`/api/stream?sessionId=${encodeURIComponent(sessionId)}`);
      evtSource.onmessage = (msg) => {
        try {
          const seq = Number(msg.lastEventId);
          if (Number.isFinite(seq) && seq > 0) {
            if (seq <= lastSeq) return;
            lastSeq = seq;
          }
          const ev = JSON.parse(msg.data) as StreamEvent;
          deliverEvent(ev);
        } catch {
          // Ignore malformed SSE chunk
        }
      };

      // Polling fallback handles Cloudflare/proxy SSE buffering transparently
      let polling = false;
      pollTimer = window.setInterval(async () => {
        if (polling) return;
        polling = true;
        try {
          const res = await fetch(
            `/api/events?sessionId=${encodeURIComponent(sessionId)}&since=${lastSeq}`
          );
          if (!res.ok) return;
          const data = (await res.json()) as {
            events: { seq: number; event: StreamEvent }[];
            latestSeq: number;
          };
          for (const item of data.events) {
            if (item.seq > lastSeq) {
              lastSeq = item.seq;
              deliverEvent(item.event);
            }
          }
        } catch {
          // Ignore transient network hiccup
        } finally {
          polling = false;
        }
      }, 900);
    }

    return () => {
      window.clearInterval(flushTimer);
      if (pollTimer !== null) window.clearInterval(pollTimer);
      evtSource?.close();
      game.destroy(true);
      gameRef.current = null;
    };
  }, [sessionId, resetCounter, previewStation]);

  useEffect(() => {
    if (!showIntro && gameRef.current) {
      const intro = gameRef.current.scene.getScene("IntroScene") as IntroScene | undefined;
      if (intro && gameRef.current.scene.isActive("IntroScene")) {
        intro.completeIntro();
      }
    }
  }, [showIntro]);

  return (
    <div
      ref={containerRef}
      style={{ backgroundColor: getStationBgColor(previewStation ?? 1) }}
      className="relative w-full flex-1 min-h-0 overflow-hidden"
    />
  );
});
