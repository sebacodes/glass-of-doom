import Phaser from "phaser";
import { soundEngine } from "../../audio/soundEngine";
import type { StreamEvent } from "../../inngest/bus";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../../theme";
import {
  drawInkCurve,
  drawSpeedArc,
  inkBrushPath,
  inkShape,
  makeBoilImage,
  moveLaunch,
  registerBoilPair,
  subdividePoly,
  wobblyCirclePts,
  type BoilClock,
  type StationContext,
  type StationModule,
} from "../ink";

export async function preloadS10Assets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    // Anchor: clock face 440 across with one hand
    registerBoilPair(scene, "s10_clock", 460, 460, (seed) => {
      const face = inkShape(wobblyCirclePts(230, 230, 212, 212, 36, seed, 4), THEME.paper, {
        size: LINE_WEIGHT.main,
        seed,
      });
      let ticks = "";
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ticks += inkBrushPath(
          [
            { x: 230 + Math.cos(a) * 168, y: 230 + Math.sin(a) * 168 },
            { x: 230 + Math.cos(a) * 194, y: 230 + Math.sin(a) * 194 },
          ],
          { size: i % 3 === 0 ? 9 : 5, color: THEME.ink, seed: seed + i + 1, wobble: 0.9 }
        );
      }
      return `${face}${ticks}`;
    }),
    // Sunflower parcel + snail courier riding it!
    registerBoilPair(scene, "s10_parcel", 170, 180, (seed) => {
      const box = inkShape(
        subdividePoly(
          [
            { x: 22, y: 74 },
            { x: 148, y: 74 },
            { x: 148, y: 164 },
            { x: 22, y: 164 },
          ],
          26,
          seed,
          2.6
        ),
        THEME.sunflower,
        { size: LINE_WEIGHT.main, seed }
      );
      const ribbon = inkBrushPath(
        [
          { x: 85, y: 74 },
          { x: 85, y: 164 },
        ],
        { size: 12, color: THEME.tomato, seed: seed + 1 }
      );
      // Snail riding parcel
      const shell = inkShape(wobblyCirclePts(68, 52, 24, 22, 16, seed + 2, 1.8), THEME.bubblegum, {
        size: LINE_WEIGHT.inner + 1,
        seed: seed + 2,
      });
      const snailBody = inkBrushPath(
        [
          { x: 54, y: 68 },
          { x: 112, y: 68 },
          { x: 118, y: 46 },
        ],
        { size: 16, color: THEME.kelly, seed: seed + 3, thinning: 0.1 }
      );
      return `${box}${ribbon}${snailBody}${shell}<circle cx="118" cy="40" r="5" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="3"/>`;
    }),
    // Giant tomato scissors
    registerBoilPair(scene, "s10_scissors", 120, 120, (seed) => {
      const blade1 = inkBrushPath([{ x: 20, y: 20 }, { x: 96, y: 90 }], {
        size: 10,
        color: THEME.ink,
        seed,
      });
      const blade2 = inkBrushPath([{ x: 20, y: 90 }, { x: 96, y: 20 }], {
        size: 10,
        color: THEME.ink,
        seed: seed + 1,
      });
      const loop1 = inkShape(wobblyCirclePts(26, 26, 16, 16, 12, seed + 2, 1), THEME.tomato, {
        size: LINE_WEIGHT.inner,
        seed: seed + 2,
      });
      const loop2 = inkShape(wobblyCirclePts(26, 86, 16, 16, 12, seed + 3, 1), THEME.tomato, {
        size: LINE_WEIGHT.inner,
        seed: seed + 3,
      });
      return `${blade1}${blade2}${loop1}${loop2}`;
    }),
  ]);
}

export function createStation10Mail(boil: BoilClock): StationModule {
  let ctx!: StationContext;
  const objs: Phaser.GameObjects.GameObject[] = [];
  let clock!: Phaser.GameObjects.Image;
  let handGfx!: Phaser.GameObjects.Graphics;
  let zipGfx!: Phaser.GameObjects.Graphics;
  let parcel!: Phaser.GameObjects.Image;
  let scissorsBtn!: Phaser.GameObjects.Image;
  let crankBtn!: Phaser.GameObjects.Container;

  let activeGlassId: string | null = null;
  let deliverAt: number | null = null;
  let snipped = false;
  let speedLines = false;

  const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    objs.push(o);
    return o;
  };

  const build = (context: StationContext): void => {
    ctx = context;
    const { scene, centerX } = ctx;

    // Anchor: clock face 440 across
    clock = track(makeBoilImage(scene, centerX - 10, 320, "s10_clock", boil).setDepth(10));
    handGfx = track(scene.add.graphics().setDepth(14));
    zipGfx = track(scene.add.graphics().setDepth(16));

    // Sunflower parcel + snail courier riding it
    parcel = track(makeBoilImage(scene, centerX - 320, 460, "s10_parcel", boil).setDepth(24));

    // Fast-forward crank
    crankBtn = track(
      scene.add
        .container(centerX - 120, STAGE.floorY - 96)
        .setSize(120, 120)
        .setDepth(28)
        .setInteractive({ useHandCursor: true })
    );
    const cg = scene.add.graphics();
    cg.fillStyle(THEME_HEX.sunflower, 1);
    cg.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    cg.fillCircle(0, 0, 46);
    cg.strokeCircle(0, 0, 46);
    cg.fillStyle(THEME_HEX.ink, 1);
    cg.fillTriangle(-14, -18, -14, 18, 4, 0);
    cg.fillTriangle(4, -18, 4, 18, 22, 0);
    crankBtn.add(cg);

    // Giant tomato scissors
    scissorsBtn = track(
      makeBoilImage(scene, centerX + 120, STAGE.floorY - 96, "s10_scissors", boil)
        .setDepth(28)
        .setInteractive({ useHandCursor: true })
    );

    crankBtn.on("pointerdown", () => {
      if (ctx.onStationActive && !ctx.onStationActive()) return;
      if (!activeGlassId && !ctx.previewMode) return;
      ctx.markInteraction();
      soundEngine.unlock();
      soundEngine.playParcelPop();
      speedLines = true;
      scene.tweens.add({ targets: crankBtn, angle: crankBtn.angle + 360, duration: 360 });
      if (ctx.previewMode) {
        onInput("ff");
        return;
      }
      void ctx.postAction({
        name: "water/mail.fastforward",
        data: { sessionId: ctx.sessionId, glassId: activeGlassId! },
      });
    });

    scissorsBtn.on("pointerdown", () => {
      if (ctx.onStationActive && !ctx.onStationActive()) return;
      if (!activeGlassId && !ctx.previewMode) return;
      ctx.markInteraction();
      soundEngine.unlock();
      soundEngine.playScissors();
      if (ctx.previewMode) {
        onInput("cancel");
        return;
      }
      void ctx.postAction({
        name: "water/mail.cancelled",
        data: { sessionId: ctx.sessionId, glassId: activeGlassId! },
      });
    });

    ctx.setTouchTarget({ x: centerX - 120, y: STAGE.floorY - 96 });
  };

  const onEvent = (ev: StreamEvent): void => {
    if (ev.type === "mail:started") {
      activeGlassId = ev.glassId;
      deliverAt = ev.deliverAt;
      snipped = false;
      speedLines = false;
      parcel.setPosition(ctx.centerX - 320, 460);
      ctx.scene.tweens.add({
        targets: parcel,
        x: ctx.centerX + 320,
        duration: Math.max(400, ev.deliverAt - Date.now()),
        ease: "Sine.easeInOut",
      });
    } else if (ev.type === "mail:cancelled") {
      snipped = true;
      deliverAt = null;
      soundEngine.playScissors();
      ctx.playHit(parcel.x, parcel.y, 18);
      moveLaunch(ctx.scene, parcel, parcel.x + 80, STAGE.floorY - 24, 90, 520);
    } else if (ev.type === "mail:delivered") {
      deliverAt = null;
      speedLines = false;
      soundEngine.playParcelPop();
      ctx.playHit(ctx.centerX + 320, 460, 26);
      if (!ctx.previewMode) {
        ctx.scene.time.delayedCall(520, () => ctx.advanceToStation(11));
      }
    }
  };

  const onInput = (kind: string): void => {
    if (kind === "travel") {
      onEvent({ type: "mail:started", glassId: ctx.glassId, deliverAt: Date.now() + 5000 });
    } else if (kind === "ff") {
      speedLines = true;
      ctx.scene.tweens.add({
        targets: parcel,
        x: ctx.centerX + 320,
        duration: 240,
        onComplete: () => onEvent({ type: "mail:delivered", glassId: ctx.glassId }),
      });
    } else if (kind === "cancel") {
      onEvent({ type: "mail:cancelled", glassId: ctx.glassId });
    } else if (kind === "reset") {
      snipped = false;
      deliverAt = null;
      speedLines = false;
      parcel.setPosition(ctx.centerX - 320, 460).setAngle(0);
    }
  };

  const update = (time: number): void => {
    const cx = ctx.centerX;
    // Idle #1: parcel swings gently
    if (!snipped) parcel.angle = Math.sin(time * 0.004) * 6;
    // Idle #2: scissors open/close gently
    scissorsBtn.angle = Math.sin(time * 0.0025) * 6;
    // Idle #3: clock pulses subtly
    clock.setScale(0.5 + Math.sin(time * 0.0018) * 0.012);

    // One hand on clock face
    handGfx.clear();
    const pct = deliverAt ? Math.max(0, Math.min(1, 1 - (deliverAt - Date.now()) / 5000)) : (time * 0.0002) % 1;
    const ang = -Math.PI / 2 + pct * Math.PI * 2;
    handGfx.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    handGfx.lineBetween(cx - 10, 320, cx - 10 + Math.cos(ang) * 150, 320 + Math.sin(ang) * 150);
    handGfx.fillStyle(THEME_HEX.tomato, 1);
    handGfx.fillCircle(cx - 10, 320, 18);
    handGfx.strokeCircle(cx - 10, 320, 18);

    // Sagging zipline hairline
    zipGfx.clear();
    if (!snipped) {
      drawInkCurve(
        zipGfx,
        [
          { x: cx - 575, y: 360 },
          { x: parcel.x, y: parcel.y - 42 },
          { x: cx + 575, y: 380 },
        ],
        LINE_WEIGHT.hairline,
        THEME_HEX.ink
      );
    }
    if (speedLines) {
      drawSpeedArc(zipGfx, parcel.x - 40, parcel.y, 82, 130, 220, THEME_HEX.ink);
    }
  };

  const destroy = (): void => {
    objs.forEach((o) => o.destroy());
    objs.length = 0;
  };

  return { station: 10, build, onEvent, onInput, update, destroy };
}
