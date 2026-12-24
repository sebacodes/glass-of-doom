import Phaser from "phaser";
import { soundEngine } from "../../audio/soundEngine";
import type { StreamEvent } from "../../inngest/bus";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../../theme";
import {
  drawInkCurve,
  inkBrushPath,
  inkShape,
  makeBoilImage,
  moveWobble,
  registerBoilPair,
  subdividePoly,
  wobblyCirclePts,
  type BoilClock,
  type StationContext,
  type StationModule,
} from "../ink";

export async function preloadS04Assets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    // Anchor: rotary dial 480 across, cropped at left!
    registerBoilPair(scene, "s04_dial", 500, 500, (seed) => {
      const outer = inkShape(wobblyCirclePts(250, 250, 236, 236, 36, seed, 4), THEME.sunflower, {
        size: LINE_WEIGHT.main,
        seed,
      });
      const inner = inkShape(wobblyCirclePts(250, 250, 96, 96, 24, seed + 1, 2.5), THEME.paper, {
        size: LINE_WEIGHT.main,
        seed: seed + 1,
      });
      let holes = "";
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI * 0.72 + (i / 9) * Math.PI * 1.48;
        holes += inkShape(
          wobblyCirclePts(250 + Math.cos(a) * 168, 250 + Math.sin(a) * 168, 30, 30, 14, seed + 10 + i, 1.8),
          THEME.bubblegum,
          { size: LINE_WEIGHT.inner + 1, seed: seed + 10 + i }
        );
      }
      return `${outer}${holes}${inner}`;
    }),
    // Tomato handset
    registerBoilPair(scene, "s04_handset", 240, 120, (seed) =>
      inkShape(
        subdividePoly(
          [
            { x: 22, y: 74 },
            { x: 64, y: 24 },
            { x: 176, y: 24 },
            { x: 218, y: 74 },
            { x: 186, y: 98 },
            { x: 158, y: 66 },
            { x: 82, y: 66 },
            { x: 54, y: 98 },
          ],
          24,
          seed,
          2.6
        ),
        THEME.tomato,
        { size: LINE_WEIGHT.main, seed }
      )
    ),
    // Sloth operator asleep in hammock
    registerBoilPair(scene, "s04_sloth", 240, 150, (seed) => {
      const hammock = inkShape(
        subdividePoly(
          [
            { x: 18, y: 40 },
            { x: 120, y: 124 },
            { x: 222, y: 40 },
            { x: 120, y: 78 },
          ],
          26,
          seed,
          2.2
        ),
        THEME.paper,
        { size: LINE_WEIGHT.main, seed }
      );
      const slothBody = inkShape(wobblyCirclePts(120, 74, 52, 34, 18, seed + 1, 2.2), THEME.mud, {
        size: LINE_WEIGHT.main,
        seed: seed + 1,
      });
      const mask = inkShape(wobblyCirclePts(136, 68, 22, 18, 14, seed + 2, 1.4), THEME.paper, {
        size: LINE_WEIGHT.inner,
        seed: seed + 2,
      });
      const closedEye = inkBrushPath(
        [
          { x: 126, y: 68 },
          { x: 146, y: 70 },
        ],
        { size: 4, color: THEME.ink, seed: seed + 3, wobble: 0.6 }
      );
      return `${hammock}${slothBody}${mask}${closedEye}`;
    }),
  ]);
}

export function createStation4Phone(boil: BoilClock): StationModule {
  let ctx!: StationContext;
  const objs: Phaser.GameObjects.GameObject[] = [];
  let stageGroup!: Phaser.GameObjects.Container;
  let dial!: Phaser.GameObjects.Image;
  let handset!: Phaser.GameObjects.Image;
  let sloth!: Phaser.GameObjects.Image;
  let proBtn!: Phaser.GameObjects.Container;
  let tubeGfx!: Phaser.GameObjects.Graphics;
  let ballsLayer!: Phaser.GameObjects.Container;
  let wakeOverlay!: Phaser.GameObjects.Container;
  let wakePulseGfx!: Phaser.GameObjects.Graphics;
  let mudStreamGfx!: Phaser.GameObjects.Graphics;

  let balls: { id: string; isPro: boolean; node: Phaser.GameObjects.Container }[] = [];
  let activeCallId: string | null = null;
  let waitingForOperator = false;
  let isFlipped = false;
  let mudPouring = false;

  const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    objs.push(o);
    return o;
  };

  const build = (context: StationContext): void => {
    ctx = context;
    const { scene, centerX } = ctx;

    stageGroup = track(scene.add.container(centerX, STAGE.height / 2).setDepth(18));

    // Anchor: rotary dial 480 across, cropped at left!
    dial = makeBoilImage(scene, -490, 90, "s04_dial", boil).setInteractive({ useHandCursor: true });
    // Tomato handset above dial
    handset = makeBoilImage(scene, -240, -145, "s04_handset", boil).setInteractive({ useHandCursor: true });

    // Transparent tube from y = 120..560 (local -294..146)
    tubeGfx = scene.add.graphics();
    ballsLayer = scene.add.container(140, 0);

    // Sunflower PRO button (only allowed text: PRO!)
    proBtn = scene.add
      .container(-240, 120)
      .setSize(136, 72)
      .setInteractive({ useHandCursor: true });
    const pg = scene.add.graphics();
    pg.fillStyle(THEME_HEX.sunflower, 1);
    pg.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    pg.fillRoundedRect(-66, -34, 132, 68, 16);
    pg.strokeRoundedRect(-66, -34, 132, 68, 16);
    const proTxt = scene.add
      .text(0, 2, "PRO", {
        fontFamily: '"Gochi Hand", cursive, sans-serif',
        fontSize: "38px",
        color: THEME.ink,
      })
      .setOrigin(0.5);
    proBtn.add([pg, proTxt]);

    // Sloth operator asleep in hammock at top (lands cleanly above floor when flipped!)
    sloth = makeBoilImage(scene, 140, -225, "s04_sloth", boil).setInteractive({ useHandCursor: true });

    stageGroup.add([tubeGfx, ballsLayer, dial, handset, proBtn, sloth]);

    const wakeOperator = () => {
      if (ctx.onStationActive && !ctx.onStationActive()) return;
      if (!waitingForOperator || !activeCallId) return;
      ctx.markInteraction();
      soundEngine.unlock();
      soundEngine.playOperatorWake();
      moveWobble(scene, sloth, 16);
      wakeOverlay.setVisible(false);
      if (ctx.previewMode) {
        onEvent({ type: "phone:completed", callId: activeCallId, woken: true });
        return;
      }
      void ctx.postAction({
        name: "water/operator.woken",
        data: { sessionId: ctx.sessionId, callId: activeCallId },
      });
    };

    // World-space wake hit zone & pulsing ink ring over upside-down sloth
    // (immune to Phaser negative scaleY hit-area issues!)
    const flippedSlothWorldX = centerX + 140;
    const flippedSlothWorldY = STAGE.height / 2 + 225;
    wakePulseGfx = scene.add.graphics();
    wakeOverlay = track(
      scene.add
        .container(flippedSlothWorldX, flippedSlothWorldY, [wakePulseGfx])
        .setSize(280, 190)
        .setDepth(65)
        .setVisible(false)
        .setInteractive({ useHandCursor: true })
    );
    wakeOverlay.on("pointerdown", wakeOperator);

    // Brown mud water stream pouring straight down from the sky into Gulp once gravity is fixed!
    mudStreamGfx = track(scene.add.graphics().setDepth(42));

    const fireDial = (isPro: boolean) => {
      if (ctx.onStationActive && !ctx.onStationActive()) return;
      ctx.markInteraction();
      soundEngine.unlock();
      // If operator is already waiting, guide non-PRO taps straight toward waking the sloth!
      if (waitingForOperator && !isPro) {
        moveWobble(scene, sloth, 20);
        return;
      }
      if (isPro) soundEngine.playProTicket();
      else soundEngine.playDialTone();
      scene.tweens.add({
        targets: dial,
        angle: dial.angle + 190,
        duration: 420,
        ease: "Back.easeOut",
      });
      const callId = `call-${Math.random().toString(36).slice(2, 8)}`;
      enqueueBall(callId, isPro);
      if (ctx.previewMode) {
        if (!activeCallId) {
          onEvent({ type: "phone:serving", callId, isPro, waitingForOperator: true });
        }
        return;
      }
      void ctx.postAction({
        name: "water/phone.dial",
        data: { sessionId: ctx.sessionId, isPro, callId },
      });
    };

    dial.on("pointerdown", () => fireDial(false));
    handset.on("pointerdown", () => fireDial(false));
    proBtn.on("pointerdown", () => fireDial(true));
    sloth.on("pointerdown", wakeOperator);

    ctx.setTouchTarget({ x: centerX - 240, y: STAGE.height / 2 + 120 });
  };

  const enqueueBall = (id: string, isPro: boolean) => {
    const { scene } = ctx;
    const node = scene.add.container(0, -240);
    const g = scene.add.graphics();
    g.fillStyle(isPro ? THEME_HEX.sunflower : THEME_HEX.aqua, 1);
    g.lineStyle(LINE_WEIGHT.inner + 1, THEME_HEX.ink, 1);
    g.fillCircle(0, 0, 26);
    g.strokeCircle(0, 0, 26);
    node.add(g);
    if (isPro) {
      node.add(
        scene.add
          .text(0, 1, "PRO", {
            fontFamily: '"Gochi Hand", cursive, sans-serif',
            fontSize: "18px",
            color: THEME.ink,
          })
          .setOrigin(0.5)
      );
    }
    ballsLayer.add(node);
    if (isPro && balls.length > 1) {
      // PRO squeezes ahead of waiting balls only — never displaces serving ball at index 0!
      balls.splice(1, 0, { id, isPro, node });
    } else {
      balls.push({ id, isPro, node });
    }
    layoutBalls();
  };

  const layoutBalls = () => {
    balls.forEach((b, i) => {
      ctx.scene.tweens.add({
        targets: b.node,
        y: 112 - i * 56,
        duration: 280,
        ease: "Back.easeOut",
      });
    });
  };

  const onEvent = (ev: StreamEvent): void => {
    if (ev.type === "phone:serving") {
      activeCallId = ev.callId;
      waitingForOperator = ev.waitingForOperator;
      if (waitingForOperator) {
        isFlipped = true;
        ctx.scene.tweens.killTweensOf(stageGroup);
        ctx.scene.tweens.add({
          targets: stageGroup,
          scaleY: -1,
          duration: 360,
          ease: "Back.easeOut",
        });
        ctx.getGulp().setInverted(true);
        ctx.getGulp().setFace("gasp");
        wakeOverlay.setVisible(true);
        ctx.setTouchTarget({ x: ctx.centerX + 140, y: STAGE.height / 2 + 215 });
        ctx.setInstruction?.("Tap the sloth to wake up & flip back!");
      }
    } else if (ev.type === "phone:completed") {
      waitingForOperator = false;
      wakeOverlay.setVisible(false);
      const servedIdx = balls.findIndex((b) => b.id === ev.callId);
      if (servedIdx >= 0) {
        const [removed] = balls.splice(servedIdx, 1);
        removed.node.destroy();
        layoutBalls();
      }
      activeCallId = null;
      if (ev.woken) {
        isFlipped = false;
        mudPouring = true;
        ctx.scene.tweens.killTweensOf(stageGroup);
        ctx.scene.tweens.add({
          targets: stageGroup,
          scaleY: 1,
          duration: 340,
          ease: "Bounce.easeOut",
        });
        ctx.getGulp().setInverted(false);
        ctx.getGulp().setDirty(true);
        ctx.getGulp().setFace("gasp");
        soundEngine.playSinkSplash();
        ctx.setInstruction?.("Gravity fixed! Now filter this brown water!");
        ctx.playHit(ctx.centerX - 320, STAGE.floorY - 210, 22);
        if (!ctx.previewMode) {
          ctx.scene.time.delayedCall(1450, () => {
            ctx.setInstruction?.(null);
            ctx.advanceToStation(5);
          });
        }
      }
    }
  };

  const onInput = (kind: string): void => {
    if (kind === "call") {
      const id = `prev-${Date.now()}`;
      enqueueBall(id, false);
    } else if (kind === "pro") {
      const id = `pro-${Date.now()}`;
      enqueueBall(id, true);
    } else if (kind === "flip") {
      const id = balls[0]?.id ?? "prev-flip";
      if (balls.length === 0) enqueueBall(id, false);
      onEvent({ type: "phone:serving", callId: id, isPro: false, waitingForOperator: true });
    } else if (kind === "wake") {
      onEvent({ type: "phone:completed", callId: activeCallId ?? balls[0]?.id ?? "prev-flip", woken: true });
    } else if (kind === "reset") {
      isFlipped = false;
      waitingForOperator = false;
      mudPouring = false;
      mudStreamGfx.clear();
      activeCallId = null;
      wakeOverlay.setVisible(false);
      ctx.scene.tweens.killTweensOf(stageGroup);
      stageGroup.setScale(1, 1);
      balls.forEach((b) => b.node.destroy());
      balls = [];
      ctx.getGulp().setInverted(false);
      ctx.getGulp().setDirty(false);
      ctx.getGulp().setFace("grin");
      ctx.setTouchTarget({ x: ctx.centerX - 240, y: STAGE.height / 2 + 120 });
      ctx.setInstruction?.("Tap the dial or PRO to call!");
    }
  };

  const update = (time: number): void => {
    // Idle #1: sloth breathes in hammock
    sloth.scaleY = 0.5 + Math.sin(time * 0.0024) * 0.025;
    // Pulsing wake target ring around upside-down sloth when waiting
    wakePulseGfx.clear();
    if (wakeOverlay.visible) {
      const r = 104 + Math.sin(time * 0.009) * 14;
      wakePulseGfx.lineStyle(LINE_WEIGHT.main, THEME_HEX.sunflower, 1);
      wakePulseGfx.strokeEllipse(0, 0, r * 2.25, r * 1.45);
      wakePulseGfx.lineStyle(LINE_WEIGHT.inner, THEME_HEX.ink, 1);
      wakePulseGfx.strokeEllipse(0, 0, r * 2.38, r * 1.56);
    }
    // Idle #2: handset cord bounces
    handset.y = -145 + Math.sin(time * 0.003) * 6;
    // Idle #3: metronome gate ticks at bottom of tube
    const gateAngle = isFlipped ? 0 : Math.sin(time * 0.004) * 0.5;

    tubeGfx.clear();
    // Hammock strings connecting down to sloth at y = -225
    drawInkCurve(
      tubeGfx,
      [
        { x: 35, y: -420 },
        { x: 55, y: -256 },
      ],
      LINE_WEIGHT.hairline,
      THEME_HEX.ink
    );
    drawInkCurve(
      tubeGfx,
      [
        { x: 245, y: -420 },
        { x: 225, y: -256 },
      ],
      LINE_WEIGHT.hairline,
      THEME_HEX.ink
    );
    // Coiled hairline cord from dial to handset
    const cordPts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      cordPts.push({
        x: -320 + t * 80 + Math.sin(i * 2.1) * 14,
        y: -15 + Math.sin(t * Math.PI) * -90 + Math.cos(i * 2.1) * 8,
      });
    }
    drawInkCurve(tubeGfx, cordPts, LINE_WEIGHT.hairline, THEME_HEX.ink);

    // Transparent vertical tube (y = 120..560 -> local -294..146)
    tubeGfx.fillStyle(THEME_HEX.paper, 0.25);
    tubeGfx.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    tubeGfx.fillRoundedRect(96, -240, 88, 390, 12);
    tubeGfx.strokeRoundedRect(96, -240, 88, 390, 12);

    // Metronome gate bar
    const gx = 140;
    const gy = 166;
    tubeGfx.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    tubeGfx.lineBetween(gx, gy, gx + Math.sin(gateAngle) * 62, gy - Math.cos(gateAngle) * 32);
    tubeGfx.fillStyle(THEME_HEX.tomato, 1);
    tubeGfx.fillCircle(gx, gy, 16);
    tubeGfx.strokeCircle(gx, gy, 16);

    // Big brown/mud water pouring straight DOWN from the sky into Gulp once gravity returns!
    mudStreamGfx.clear();
    if (mudPouring) {
      const gxWorld = ctx.getGulp().container.x;
      const rimY = STAGE.floorY - 262;
      drawInkCurve(
        mudStreamGfx,
        [
          { x: gxWorld, y: 0 },
          { x: gxWorld + Math.sin(time * 0.018) * 7, y: rimY * 0.5 },
          { x: gxWorld, y: rimY },
        ],
        52,
        THEME_HEX.ink
      );
      drawInkCurve(
        mudStreamGfx,
        [
          { x: gxWorld, y: 0 },
          { x: gxWorld + Math.sin(time * 0.018) * 7, y: rimY * 0.5 },
          { x: gxWorld, y: rimY },
        ],
        36,
        THEME_HEX.mud
      );
      for (let i = -2; i <= 2; i++) {
        const sx = gxWorld + i * 24 + Math.sin(time * 0.025 + i) * 5;
        const sy = rimY - 14 - Math.abs(Math.cos(time * 0.02 + i)) * 28;
        mudStreamGfx.fillStyle(THEME_HEX.mud, 1);
        mudStreamGfx.lineStyle(4, THEME_HEX.ink, 1);
        mudStreamGfx.fillCircle(sx, sy, 10);
        mudStreamGfx.strokeCircle(sx, sy, 10);
      }
    }
  };

  const destroy = (): void => {
    objs.forEach((o) => o.destroy());
    objs.length = 0;
  };

  return { station: 4, build, onEvent, onInput, update, destroy };
}
