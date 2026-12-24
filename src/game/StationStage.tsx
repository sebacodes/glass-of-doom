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
    onStationChange,
    onSelectGlass,
    onShowPostcard,
    onRunEndedEmpty,
  });
  callbacksRef.current = {
    onIntroComplete,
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
        },
      },
      scene: useIntro ? [introScene, arcadeScene] : [arcadeScene],
    });
    gameRef.current = game;

    let evtSource: EventSource | null = null;
    if (!previewStation) {
      evtSource = new EventSource(`/api/stream?sessionId=${encodeURIComponent(sessionId)}`);
      evtSource.onmessage = (msg) => {
        try {
          const ev = JSON.parse(msg.data) as StreamEvent;
          const main = game.scene.getScene("SplashArcadeScene") as SplashArcadeScene | undefined;
          if (main && game.scene.isActive("SplashArcadeScene")) {
            main.applyStreamEvent(ev);
          }
        } catch {
          // Ignore malformed SSE chunk
        }
      };
    }

    return () => {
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
