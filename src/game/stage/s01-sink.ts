import Phaser from "phaser";
import { soundEngine } from "../../audio/soundEngine";
import type { StreamEvent } from "../../inngest/bus";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../../theme";
import {
  drawInkCurve,
  inkBrushPath,
  inkShape,
  makeBoilImage,
  moveLaunch,
  movePop,
  moveWobble,
  registerBoilPair,
  subdividePoly,
  wobblyCirclePts,
  type BoilClock,
  type StationContext,
  type StationModule,
} from "../ink";

export async function preloadS01Assets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    // Giant kelly pipe wheel anchor (420 across, cropped at top left)
    registerBoilPair(scene, "s01_wheel", 440, 440, (seed) => {
      const outer = inkShape(wobblyCirclePts(220, 220, 200, 200, 32, seed, 4), THEME.kelly, {
        size: LINE_WEIGHT.main,
        seed,
      });
      const hole = inkShape(wobblyCirclePts(220, 220, 128, 128, 28, seed + 1, 3), THEME.tomato, {
        size: LINE_WEIGHT.main,
        seed: seed + 1,
      });
      const hub = inkShape(wobblyCirclePts(220, 220, 44, 44, 18, seed + 2, 2), THEME.kelly, {
        size: LINE_WEIGHT.main,
        seed: seed + 2,
      });
      let spokes = "";
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.25;
        spokes += inkBrushPath(
          [
            { x: 220 + Math.cos(a) * 42, y: 220 + Math.sin(a) * 42 },
            { x: 220 + Math.cos(a) * 130, y: 220 + Math.sin(a) * 130 },
          ],
          { size: 22, color: THEME.kelly, seed: seed + 10 + i, wobble: 1.5, thinning: 0.1 }
        );
        spokes += inkBrushPath(
          [
            { x: 220 + Math.cos(a) * 42, y: 220 + Math.sin(a) * 42 },
            { x: 220 + Math.cos(a) * 130, y: 220 + Math.sin(a) * 130 },
          ],
          { size: 6, color: THEME.ink, seed: seed + 20 + i, wobble: 1.5 }
        );
      }
      return `${outer}${hole}${spokes}${hub}`;
    }),
    // Paper-white basin
    registerBoilPair(scene, "s01_basin", 170, 130, (seed) => {
      const bowl = inkShape(
        subdividePoly(
          [
            { x: 16, y: 40 },
            { x: 154, y: 40 },
            { x: 132, y: 108 },
            { x: 38, y: 108 },
          ],
          26,
          seed,
          2.5
        ),
        THEME.paper,
        { size: LINE_WEIGHT.main, seed }
      );
      const water = inkShape(wobblyCirclePts(85, 42, 62, 12, 20, seed + 1, 1.5), THEME.aqua, {
        size: LINE_WEIGHT.inner,
        seed: seed + 1,
      });
      const ticks = `<path d="M 38 64 L 48 66 M 42 78 L 52 80" fill="none" stroke="${THEME.ink}" stroke-width="3.5" stroke-linecap="round"/>`;
      return `${bowl}${water}${ticks}`;
    }),
    // Sunflower valve
    registerBoilPair(scene, "s01_valve", 120, 120, (seed) => {
      const outer = inkShape(wobblyCirclePts(60, 60, 48, 48, 22, seed, 2.5), THEME.sunflower, {
        size: LINE_WEIGHT.main,
        seed,
      });
      const inner = inkShape(wobblyCirclePts(60, 60, 26, 26, 16, seed + 1, 1.5), THEME.tomato, {
        size: LINE_WEIGHT.inner,
        seed: seed + 1,
      });
      const bar = inkBrushPath(
        [
          { x: 18, y: 60 },
          { x: 102, y: 60 },
        ],
        { size: 12, color: THEME.ink, seed: seed + 2, wobble: 1.5 }
      );
      const bar2 = inkBrushPath(
        [
          { x: 60, y: 18 },
          { x: 60, y: 102 },
        ],
        { size: 12, color: THEME.ink, seed: seed + 3, wobble: 1.5 }
      );
      return `${outer}${inner}${bar}${bar2}`;
    }),
    // Frog lifeguard on tall chair
    registerBoilPair(scene, "s01_frog", 170, 270, (seed) => {
      const chair =
        inkBrushPath(
          [
            { x: 52, y: 118 },
            { x: 38, y: 262 },
          ],
          { size: 8, color: THEME.ink, seed: seed + 1, wobble: 2 }
        ) +
        inkBrushPath(
          [
            { x: 118, y: 118 },
            { x: 132, y: 262 },
          ],
          { size: 8, color: THEME.ink, seed: seed + 2, wobble: 2 }
        ) +
        inkBrushPath(
          [
            { x: 46, y: 185 },
            { x: 124, y: 185 },
          ],
          { size: 6, color: THEME.ink, seed: seed + 3, wobble: 1.4 }
        ) +
        inkShape(
          subdividePoly(
            [
              { x: 42, y: 112 },
              { x: 128, y: 112 },
              { x: 126, y: 128 },
              { x: 44, y: 128 },
            ],
            22,
            seed + 4,
            1.4
          ),
          THEME.paper,
          { size: LINE_WEIGHT.inner + 1, seed: seed + 4 }
        );
      // Frog body (kelly)
      const body = inkShape(wobblyCirclePts(85, 84, 34, 32, 20, seed + 5, 2.2), THEME.kelly, {
        size: LINE_WEIGHT.main,
        seed: seed + 5,
      });
      // Rubber-hose legs & feet
      const legs =
        inkBrushPath(
          [
            { x: 64, y: 108 },
            { x: 52, y: 138 },
          ],
          { size: 8, color: THEME.ink, seed: seed + 6 }
        ) +
        inkBrushPath(
          [
            { x: 106, y: 108 },
            { x: 118, y: 138 },
          ],
          { size: 8, color: THEME.ink, seed: seed + 7 }
        );
      // Frog eyes
      const eyeL = inkShape(wobblyCirclePts(68, 48, 16, 18, 14, seed + 8, 1.2), THEME.paper, {
        size: LINE_WEIGHT.inner + 1,
        seed: seed + 8,
      });
      const eyeR = inkShape(wobblyCirclePts(102, 48, 16, 18, 14, seed + 9, 1.2), THEME.paper, {
        size: LINE_WEIGHT.inner + 1,
        seed: seed + 9,
      });
      // Whistle on hairline string + sunflower visor cap
      const visor = inkShape(
        subdividePoly(
          [
            { x: 54, y: 54 },
            { x: 118, y: 54 },
            { x: 126, y: 62 },
            { x: 46, y: 62 },
          ],
          18,
          seed + 10,
          1.2
        ),
        THEME.sunflower,
        { size: LINE_WEIGHT.inner, seed: seed + 10 }
      );
      const whistle = `<path d="M 85 96 L 85 108" stroke="${THEME.ink}" stroke-width="2.5"/>` +
        inkShape(wobblyCirclePts(85, 112, 7, 7, 10, seed + 11, 0.8), THEME.sunflower, {
          size: 3,
          seed: seed + 11,
        });
      const mouth = `<path d="M 60 80 Q 85 96 110 80" fill="none" stroke="${THEME.ink}" stroke-width="5" stroke-linecap="round"/>`;
      return `${chair}${legs}${body}${eyeL}${eyeR}<circle cx="70" cy="48" r="5" fill="${THEME.ink}"/><circle cx="100" cy="48" r="5" fill="${THEME.ink}"/>${visor}${mouth}${whistle}`;
    }),
    // Small swimming creature for basins 1–4
    registerBoilPair(scene, "s01_bather", 88, 92, (seed) => {
      const body = inkShape(wobblyCirclePts(44, 52, 28, 28, 16, seed, 2), THEME.paper, {
        size: LINE_WEIGHT.inner + 2,
        seed,
      });
      const cap = inkShape(
        wobblyCirclePts(44, 30, 22, 12, 14, seed + 1, 1.4),
        THEME.sunflower,
        { size: LINE_WEIGHT.inner, seed: seed + 1 }
      );
      return `${body}${cap}<circle cx="34" cy="52" r="4" fill="${THEME.ink}"/><circle cx="54" cy="52" r="4" fill="${THEME.ink}"/><path d="M 36 66 Q 44 72 52 66" fill="none" stroke="${THEME.ink}" stroke-width="4" stroke-linecap="round"/>`;
    }),
    // Hand-inked thirsty person waiting in Station 1 (before Gulp the glass appears at Station 2!)
    registerBoilPair(scene, "s01_person", 220, 310, (seed) => {
      const legL = inkBrushPath([{ x: 92, y: 204 }, { x: 84, y: 268 }], {
        size: 11,
        color: THEME.ink,
        seed,
        wobble: 1.4,
        thinning: 0.2,
      });
      const legR = inkBrushPath([{ x: 128, y: 204 }, { x: 136, y: 268 }], {
        size: 11,
        color: THEME.ink,
        seed: seed + 1,
        wobble: 1.4,
        thinning: 0.2,
      });
      const shoeL = inkShape(
        subdividePoly(
          [
            { x: 54, y: 266 },
            { x: 96, y: 262 },
            { x: 98, y: 288 },
            { x: 50, y: 288 },
          ],
          20,
          seed + 2,
          1.4
        ),
        THEME.kelly,
        { size: LINE_WEIGHT.inner + 1, seed: seed + 2 }
      );
      const shoeR = inkShape(
        subdividePoly(
          [
            { x: 122, y: 262 },
            { x: 168, y: 266 },
            { x: 170, y: 288 },
            { x: 120, y: 288 },
          ],
          20,
          seed + 3,
          1.4
        ),
        THEME.kelly,
        { size: LINE_WEIGHT.inner + 1, seed: seed + 3 }
      );
      const armL = inkBrushPath(
        [
          { x: 74, y: 128 },
          { x: 42, y: 152 },
          { x: 34, y: 184 },
        ],
        { size: 10, color: THEME.ink, seed: seed + 4, wobble: 1.4, thinning: 0.2 }
      );
      const armR = inkBrushPath(
        [
          { x: 146, y: 128 },
          { x: 176, y: 108 },
          { x: 186, y: 80 },
        ],
        { size: 10, color: THEME.ink, seed: seed + 5, wobble: 1.4, thinning: 0.2 }
      );
      const handL = inkShape(wobblyCirclePts(34, 188, 13, 13, 12, seed + 6, 1.2), THEME.sunflower, {
        size: LINE_WEIGHT.inner,
        seed: seed + 6,
      });
      const handR = inkShape(wobblyCirclePts(186, 76, 13, 13, 12, seed + 7, 1.2), THEME.sunflower, {
        size: LINE_WEIGHT.inner,
        seed: seed + 7,
      });
      const torso = inkShape(
        subdividePoly(
          [
            { x: 66, y: 108 },
            { x: 154, y: 108 },
            { x: 148, y: 210 },
            { x: 72, y: 210 },
          ],
          24,
          seed + 8,
          2.2
        ),
        THEME.paper,
        { size: LINE_WEIGHT.main, seed: seed + 8 }
      );
      const head = inkShape(wobblyCirclePts(110, 68, 42, 42, 22, seed + 9, 2.2), THEME.paper, {
        size: LINE_WEIGHT.main,
        seed: seed + 9,
      });
      const cap = inkShape(
        subdividePoly(
          [
            { x: 68, y: 48 },
            { x: 152, y: 48 },
            { x: 168, y: 58 },
            { x: 66, y: 58 },
          ],
          20,
          seed + 10,
          1.4
        ),
        THEME.ultramarine,
        { size: LINE_WEIGHT.inner + 1, seed: seed + 10 }
      );
      const capTop = inkShape(wobblyCirclePts(110, 42, 42, 18, 18, seed + 11, 1.5), THEME.ultramarine, {
        size: LINE_WEIGHT.main - 1,
        seed: seed + 11,
      });
      const face = `<ellipse cx="96" cy="70" rx="6" ry="9" fill="${THEME.ink}"/><ellipse cx="124" cy="70" rx="6" ry="9" fill="${THEME.ink}"/><path d="M 96 90 Q 110 100 124 90" fill="none" stroke="${THEME.ink}" stroke-width="4.5" stroke-linecap="round"/>`;
      return `${legL}${legR}${shoeL}${shoeR}${armL}${armR}${handL}${handR}${torso}${head}${capTop}${cap}${face}`;
    }),
  ]);
}

export function createStation1Sink(boil: BoilClock): StationModule {
  let ctx!: StationContext;
  const objs: Phaser.GameObjects.GameObject[] = [];
  let wheel!: Phaser.GameObjects.Image;
  let valve!: Phaser.GameObjects.Image;
  let frog!: Phaser.GameObjects.Image;
  let person!: Phaser.GameObjects.Image;
  let frogBlinkGfx!: Phaser.GameObjects.Graphics;
  let basinContainers: Phaser.GameObjects.Container[] = [];
  let batherSprites: (Phaser.GameObjects.Image | null)[] = [null, null, null, null, null];
  let stringGfx!: Phaser.GameObjects.Graphics;
  let twinHook!: Phaser.GameObjects.Container;
  let twinSprite!: Phaser.GameObjects.Image;
  let padlock!: Phaser.GameObjects.Image;
  let freeLabel!: Phaser.GameObjects.Text;
  let advanceTimer: Phaser.Time.TimerEvent | null = null;
  let drips: { y: number; slot: number; speed: number }[] = [];
  let npcsLaunched = false;
  let twinQueued = false;
  let activeDripPhase = 0;

  const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    objs.push(o);
    return o;
  };

  const slotXs = [-390, -200, -10, 180, 370];
  const slotYs = [535, 500, 545, 508, 532];

  const build = (context: StationContext): void => {
    ctx = context;
    const { scene, centerX } = ctx;

    // Anchor: giant kelly pipe wheel, 420 across, cropped at top left
    wheel = track(makeBoilImage(scene, centerX - 565, 110, "s01_wheel", boil).setDepth(5));

    // Shared gutter line & hanging tap hairlines
    stringGfx = track(scene.add.graphics().setDepth(14));

    // Five paper-white basins on crooked stilts
    basinContainers = slotXs.map((lx, idx) => {
      const c = track(scene.add.container(centerX + lx, slotYs[idx]).setDepth(18));
      const stilts = scene.add.graphics();
      stilts.lineStyle(LINE_WEIGHT.inner + 1, THEME_HEX.ink, 1);
      const bottom = STAGE.floorY - slotYs[idx];
      stilts.lineBetween(-34, 34, -44 + (idx % 2) * 8, bottom);
      stilts.lineBetween(34, 34, 44 - (idx % 2) * 8, bottom);
      const img = makeBoilImage(scene, 0, 0, "s01_basin", boil);
      c.add([stilts, img]);
      return c;
    });

    // Bathers (hidden until valve tapped)
    batherSprites = slotXs.map((lx, idx) => {
      if (idx === 4) return null;
      const b = track(
        makeBoilImage(scene, centerX + lx, slotYs[idx] - 58, "s01_bather", boil)
          .setDepth(24)
          .setVisible(false)
      );
      return b;
    });

    // Sunflower valve (player target with generous hit zone!)
    valve = track(
      makeBoilImage(scene, centerX + 370, 395, "s01_valve", boil)
        .setDepth(28)
        .setInteractive({
          hitArea: new Phaser.Geom.Circle(120, 120, 165),
          hitAreaCallback: Phaser.Geom.Circle.Contains,
          useHandCursor: true,
        })
    );
    valve.on("pointerdown", () => {
      if (ctx.onStationActive && !ctx.onStationActive()) return;
      ctx.markInteraction();
      soundEngine.unlock();
      moveWobble(scene, valve, 25);
      if (ctx.previewMode) {
        onInput("play");
        return;
      }
      if (!npcsLaunched) {
        npcsLaunched = true;
        freeLabel.setVisible(true);
        ctx.setInstruction?.("One sink is free. Tap again to clone yourself!");
        for (let i = 0; i < 3; i++) {
          void ctx.postAction({
            name: "water/sink.enter",
            data: { sessionId: ctx.sessionId, slotHint: i, isNpc: true, userId: `npc-${i}` },
          });
        }
        void ctx.postAction({
          name: "water/sink.enter",
          data: { sessionId: ctx.sessionId, slotHint: 4, userId: "gulp-primary" },
        });
      } else if (!twinQueued) {
        twinQueued = true;
        twinHook.setVisible(true);
        padlock.setVisible(true);
        soundEngine.playLockClink();
        ctx.setInstruction?.("1 sink per person! Your clone waits");
        void ctx.postAction({
          name: "water/sink.enter",
          data: { sessionId: ctx.sessionId, isTwin: true, userId: "gulp-primary" },
        });
      }
    });

    // FREE label over slot 3 (shown from first tap until clone enters it)
    freeLabel = track(
      scene.add
        .text(centerX + slotXs[3], slotYs[3] - 88, "FREE", {
          fontFamily: '"Gochi Hand", cursive, sans-serif',
          fontSize: "28px",
          color: THEME.paper,
          stroke: THEME.ink,
          strokeThickness: 6,
        })
        .setOrigin(0.5)
        .setDepth(33)
        .setVisible(false)
    );

    // Frog lifeguard on tall chair
    frog = track(makeBoilImage(scene, centerX - 495, STAGE.floorY - 125, "s01_frog", boil).setDepth(26));
    frogBlinkGfx = track(scene.add.graphics().setDepth(27));

    // Waiting thirsty person (before Gulp the glass arrives at Station 2!)
    person = track(makeBoilImage(scene, centerX + 260, STAGE.floorY - 144, "s01_person", boil).setDepth(32));

    // Twin dangling from hook with kelly padlock
    twinHook = track(scene.add.container(centerX + 510, 420).setDepth(30).setVisible(false));
    const miniTwin = makeBoilImage(scene, 0, 0, "gulp_shell", boil).setScale(0.26);
    padlock = makeBoilImage(scene, 0, 12, "ink_padlock", boil).setScale(0.45);
    twinHook.add([miniTwin, padlock]);

    // Animated mini clone launched from the hook into the free sink once unlocked
    twinSprite = track(
      makeBoilImage(scene, centerX + 510, 420, "gulp_shell", boil)
        .setScale(0.26)
        .setDepth(30)
        .setVisible(false)
    );

    // Idle drips
    drips = slotXs.map((_, idx) => ({
      slot: idx,
      y: 230 + idx * 44,
      speed: 170 + idx * 18,
    }));

    ctx.setTouchTarget({ x: centerX + 370, y: 395 });
    ctx.setInstruction?.("Tap to drink water");
  };

  const playTipSequence = () => {
    const { scene, centerX } = ctx;
    basinContainers.forEach((b, idx) => {
      scene.time.delayedCall(idx * 95, () => {
        scene.tweens.add({
          targets: b,
          angle: 26,
          duration: 180,
          yoyo: true,
          ease: "Back.easeOut",
        });
        soundEngine.playSinkSplash();
      });
    });
    moveWobble(scene, person, 10);
    const gulp = ctx.getGulp();
    gulp.setFace("triumphant");
    gulp.setArmsUp(true);
    ctx.setInstruction?.(null);
    ctx.playHit(centerX + 370, 520, 26);
    if (!ctx.previewMode) {
      advanceTimer?.remove(false);
      const waitMs = twinQueued ? 2000 : 700;
      advanceTimer = scene.time.delayedCall(waitMs, () => {
        advanceTimer = null;
        scene.tweens.killTweensOf(twinSprite);
        twinSprite.setVisible(false);
        twinHook.setVisible(false);
        freeLabel.setVisible(false);
        ctx.advanceToStation(2);
      });
    }
  };

  const onEvent = (ev: StreamEvent): void => {
    if (ev.type === "sink:entered") {
      if (ev.kind === "npc") {
        const b = batherSprites[ev.slot];
        if (b) {
          b.setVisible(true).setPosition(ctx.centerX + slotXs[ev.slot], 220);
          moveLaunch(ctx.scene, b, ctx.centerX + slotXs[ev.slot], slotYs[ev.slot] - 48, 40, 380);
        }
      } else if (ev.kind === "gulp") {
        soundEngine.playSinkSplash();
        ctx.playHit(ctx.centerX + slotXs[4], slotYs[4] - 40, 14);
      } else if (ev.kind === "twin") {
        padlock.setVisible(false);
        twinHook.setVisible(false);
        freeLabel.setVisible(false);
        ctx.scene.tweens.killTweensOf(twinSprite);
        twinSprite.setVisible(true).setPosition(twinHook.x, twinHook.y).setAngle(0);
        moveLaunch(
          ctx.scene,
          twinSprite,
          ctx.centerX + slotXs[ev.slot],
          slotYs[ev.slot] - 48,
          40,
          380
        );
      }
    } else if (ev.type === "sink:twin_locked") {
      twinHook.setVisible(ev.locked);
      padlock.setVisible(ev.locked);
    } else if (ev.type === "sink:finished") {
      if (ev.kind === "npc") {
        batherSprites[ev.slot]?.setVisible(false);
      } else if (ev.kind === "twin") {
        ctx.scene.tweens.killTweensOf(twinSprite);
        twinSprite.setVisible(false);
      } else if (ev.kind === "gulp") {
        playTipSequence();
      }
    }
  };

  const onInput = (kind: string): void => {
    if (kind === "play") {
      for (let i = 0; i < 3; i++) {
        onEvent({ type: "sink:entered", slot: i, kind: "npc" });
      }
      freeLabel.setVisible(true);
      twinHook.setVisible(true);
      padlock.setVisible(true);
      movePop(ctx.scene, twinHook, 1);
    } else if (kind === "finish") {
      for (let i = 0; i < 4; i++) {
        batherSprites[i]?.setVisible(false);
      }
      if (twinHook.visible || twinQueued) {
        onEvent({ type: "sink:entered", slot: 3, kind: "twin" });
      } else {
        padlock.setVisible(false);
      }
      playTipSequence();
    } else if (kind === "reset") {
      advanceTimer?.remove(false);
      advanceTimer = null;
      npcsLaunched = false;
      twinQueued = false;
      batherSprites.forEach((b) => b?.setVisible(false));
      ctx.scene.tweens.killTweensOf(twinSprite);
      twinSprite.setVisible(false);
      twinHook.setVisible(false);
      freeLabel.setVisible(false);
      padlock.setVisible(true);
      basinContainers.forEach((b) => b.setAngle(0));
      ctx.getGulp().setFace("grin");
      ctx.getGulp().setArmsUp(false);
      ctx.setInstruction?.("Tap to drink water");
    }
  };

  const update = (time: number, delta: number): void => {
    const dt = delta / 1000;
    activeDripPhase += dt;

    // 1. Giant wheel slowly turns (idle #1)
    wheel.angle += 10 * dt;

    // 2. Basins sway on crooked stilts (idle #2)
    basinContainers.forEach((c, idx) => {
      if (Math.abs(c.angle) < 12) {
        c.angle = Math.sin(time * 0.002 + idx * 1.1) * 2.2;
      }
    });

    // 3. Frog blinks & scans (idle #3), person bounces impatiently
    frog.angle = Math.sin(time * 0.0014) * 2.8;
    person.y = STAGE.floorY - 144 + Math.abs(Math.sin(time * 0.004)) * -8;
    frogBlinkGfx.clear();
    if (Math.floor(activeDripPhase * 2) % 9 === 0) {
      frogBlinkGfx.fillStyle(THEME_HEX.kelly, 1);
      frogBlinkGfx.fillRect(frog.x - 28, frog.y - 98, 56, 22);
      frogBlinkGfx.lineStyle(5, THEME_HEX.ink, 1);
      frogBlinkGfx.lineBetween(frog.x - 26, frog.y - 87, frog.x - 8, frog.y - 87);
      frogBlinkGfx.lineBetween(frog.x + 8, frog.y - 87, frog.x + 26, frog.y - 87);
    }

    // Smooth goose-neck tap hairlines, gutter, twin hook string, and animated drips (60fps!)
    stringGfx.clear();
    const cx = ctx.centerX;
    // Shared gutter linking all five basins to the right edge
    drawInkCurve(
      stringGfx,
      [
        { x: cx - 440, y: 615 },
        { x: cx - 100, y: 632 },
        { x: cx + 260, y: 646 },
        { x: cx + 575, y: 660 },
      ],
      LINE_WEIGHT.inner + 1,
      THEME_HEX.ink
    );

    slotXs.forEach((lx, idx) => {
      const tx = cx + lx;
      // Goose-neck hairline hung from top
      drawInkCurve(
        stringGfx,
        [
          { x: tx, y: 0 },
          { x: tx, y: 170 + (idx % 2) * 22 },
          { x: tx + 18, y: 215 + (idx % 2) * 22 },
          { x: tx + 12, y: 238 + (idx % 2) * 22 },
        ],
        LINE_WEIGHT.hairline,
        THEME_HEX.ink
      );
      // Falling black-outlined aqua drip
      const d = drips[idx];
      d.y += d.speed * dt;
      if (d.y > slotYs[idx] - 12) d.y = 240 + (idx % 2) * 22;
      stringGfx.fillStyle(THEME_HEX.aqua, 1);
      stringGfx.lineStyle(3.5, THEME_HEX.ink, 1);
      stringGfx.fillEllipse(tx + 12, d.y, 12, 16);
      stringGfx.strokeEllipse(tx + 12, d.y, 12, 16);
    });

    if (twinHook.visible) {
      drawInkCurve(
        stringGfx,
        [
          { x: cx + 510, y: 0 },
          { x: cx + 510 + Math.sin(time * 0.004) * 12, y: 220 },
          { x: cx + 510, y: 380 },
        ],
        LINE_WEIGHT.hairline,
        THEME_HEX.ink
      );
      twinHook.angle = Math.sin(time * 0.004) * 7;
    }
  };

  const destroy = (): void => {
    advanceTimer?.remove(false);
    advanceTimer = null;
    if (twinSprite) {
      ctx.scene.tweens.killTweensOf(twinSprite);
    }
    objs.forEach((o) => o.destroy());
    objs.length = 0;
  };

  return { station: 1, build, onEvent, onInput, update, destroy };
}
