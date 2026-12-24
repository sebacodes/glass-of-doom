import Phaser from "phaser";
import { soundEngine } from "../../audio/soundEngine";
import type { StreamEvent } from "../../inngest/bus";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../../theme";
import {
  buildInkStarSvg,
  drawInkCurve,
  inkShape,
  makeBoilImage,
  movePop,
  registerBoilPair,
  registerSvgTexture,
  subdividePoly,
  wobblyCirclePts,
  type BoilClock,
  type StationContext,
  type StationModule,
} from "../ink";

export async function preloadS11Assets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    // Anchor: huge kelly trophy outline waiting to be filled sunflower!
    registerBoilPair(scene, "s11_trophy_empty", 360, 400, (seed) => {
      const cup = inkShape(
        subdividePoly(
          [
            { x: 64, y: 40 },
            { x: 296, y: 40 },
            { x: 256, y: 224 },
            { x: 180, y: 266 },
            { x: 104, y: 224 },
          ],
          38,
          seed,
          3.4
        ),
        THEME.tomato,
        { size: LINE_WEIGHT.main + 2, strokeColor: THEME.kelly, seed }
      );
      const base = inkShape(
        subdividePoly(
          [
            { x: 146, y: 262 },
            { x: 214, y: 262 },
            { x: 236, y: 368 },
            { x: 124, y: 368 },
          ],
          28,
          seed + 1,
          2.6
        ),
        THEME.tomato,
        { size: LINE_WEIGHT.main, strokeColor: THEME.kelly, seed: seed + 1 }
      );
      return `${cup}${base}`;
    }),
    registerBoilPair(scene, "s11_trophy_full", 360, 400, (seed) => {
      const cup = inkShape(
        subdividePoly(
          [
            { x: 64, y: 40 },
            { x: 296, y: 40 },
            { x: 256, y: 224 },
            { x: 180, y: 266 },
            { x: 104, y: 224 },
          ],
          38,
          seed,
          3.4
        ),
        THEME.sunflower,
        { size: LINE_WEIGHT.main + 2, strokeColor: THEME.ink, seed }
      );
      const base = inkShape(
        subdividePoly(
          [
            { x: 146, y: 262 },
            { x: 214, y: 262 },
            { x: 236, y: 368 },
            { x: 124, y: 368 },
          ],
          28,
          seed + 1,
          2.6
        ),
        THEME.kelly,
        { size: LINE_WEIGHT.main, strokeColor: THEME.ink, seed: seed + 1 }
      );
      return `${cup}${base}`;
    }),
    // Balloon with sealed envelope
    registerBoilPair(scene, "s11_balloon", 160, 220, (seed) => {
      const bal = inkShape(wobblyCirclePts(80, 74, 58, 66, 24, seed, 3), THEME.sunflower, {
        size: LINE_WEIGHT.main,
        seed,
      });
      const env = inkShape(
        subdividePoly(
          [
            { x: 46, y: 158 },
            { x: 114, y: 158 },
            { x: 114, y: 204 },
            { x: 46, y: 204 },
          ],
          22,
          seed + 1,
          1.6
        ),
        THEME.paper,
        { size: LINE_WEIGHT.inner, seed: seed + 1 }
      );
      return `${bal}${env}`;
    }),
    registerSvgTexture(scene, "s11_star", 72, 72, buildInkStarSvg(36, 36, 30, 12, THEME.sunflower, 13)),
  ]);
}

export function createStation11Qr(boil: BoilClock): StationModule {
  let ctx!: StationContext;
  const objs: Phaser.GameObjects.GameObject[] = [];
  let trophy!: Phaser.GameObjects.Image;
  let balloon!: Phaser.GameObjects.Image;
  let stoolGfx!: Phaser.GameObjects.Graphics;
  let stars: Phaser.GameObjects.Image[] = [];
  let castPeeks: Phaser.GameObjects.Image[] = [];

  const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    objs.push(o);
    return o;
  };

  const build = (context: StationContext): void => {
    ctx = context;
    const { scene, centerX } = ctx;

    // Anchor: huge kelly trophy outline waiting to fill sunflower (kept x < 150 so x > 150 stays empty for QR postcard!)
    trophy = track(makeBoilImage(scene, centerX - 240, 310, "s11_trophy_empty", boil).setDepth(10));

    // Stool under Gulp at x = -260
    stoolGfx = track(scene.add.graphics().setDepth(18));

    // Waiting balloon + sealed envelope
    balloon = track(makeBoilImage(scene, centerX - 40, 210, "s11_balloon", boil).setDepth(26));

    // Cast leaning in from left edge
    castPeeks = [
      track(makeBoilImage(scene, centerX - 520, 560, "s01_frog", boil).setScale(0.32).setDepth(22)),
      track(makeBoilImage(scene, centerX - 480, 220, "s03_pigeon", boil).setScale(0.36).setDepth(22)),
    ];

    ctx.setTouchTarget(null);
  };

  const onEvent = (ev: StreamEvent): void => {
    if (ev.type === "station11:served") {
      ctx.getGulp().setFace("triumphant");
      ctx.getGulp().setArmsUp(true);
      ctx.playHit(ctx.centerX - 260, STAGE.floorY - 160, 28);
      // Cast bows out while balloon waits
      castPeeks.forEach((c) => {
        ctx.scene.tweens.add({ targets: c, x: c.x - 160, duration: 500, ease: "Quad.easeIn" });
      });
    } else if (ev.type === "rating:received") {
      soundEngine.playTrophyDrop();
      balloon.setVisible(false);
      boil.setEnabled(trophy, false);
      trophy.setTexture("s11_trophy_full_a");
      boil.track(trophy, "s11_trophy_full_a", "s11_trophy_full_b");
      movePop(ctx.scene, trophy, 0.56);

      stars.forEach((s) => s.destroy());
      stars = Array.from({ length: ev.stars }, (_, i) => {
        const st = ctx.scene.add
          .image(ctx.centerX - 380 + i * 68, 80, "s11_star")
          .setScale(0.5)
          .setDepth(32);
        ctx.scene.tweens.add({
          targets: st,
          y: 260 + (i % 2) * 28,
          duration: 420 + i * 90,
          ease: "Bounce.easeOut",
        });
        return st;
      });
      ctx.playHit(ctx.centerX - 240, 290, 28);
    }
  };

  const onInput = (kind: string): void => {
    if (kind === "served") {
      onEvent({ type: "station11:served", glassId: ctx.glassId, flavor: "lemon" });
    } else if (kind === "rate") {
      onEvent({ type: "rating:received", glassId: ctx.glassId, stars: 5, flavor: "lemon" });
    } else if (kind === "reset") {
      balloon.setVisible(true);
      boil.setEnabled(trophy, false);
      trophy.setTexture("s11_trophy_empty_a").setScale(0.5);
      boil.track(trophy, "s11_trophy_empty_a", "s11_trophy_empty_b");
      stars.forEach((s) => s.destroy());
      stars = [];
      castPeeks.forEach((c, idx) => c.setX(ctx.centerX - (idx === 0 ? 520 : 480)));
      ctx.getGulp().setFace("grin");
      ctx.getGulp().setArmsUp(false);
    }
  };

  const update = (time: number): void => {
    const cx = ctx.centerX;
    // Idle #1: balloon floats gently
    balloon.y = 210 + Math.sin(time * 0.0024) * 14;
    // Idle #2: trophy outline pulses subtly
    if (balloon.visible) trophy.angle = Math.sin(time * 0.0018) * 2;
    // Idle #3: cast peeks wiggle
    castPeeks.forEach((c, i) => {
      c.angle = Math.sin(time * 0.003 + i) * 5;
    });

    // Stool under Gulp + balloon hairline string
    stoolGfx.clear();
    drawInkCurve(
      stoolGfx,
      [
        { x: cx - 320, y: STAGE.floorY - 64 },
        { x: cx - 200, y: STAGE.floorY - 64 },
      ],
      LINE_WEIGHT.main,
      THEME_HEX.ink
    );
    stoolGfx.lineStyle(LINE_WEIGHT.inner, THEME_HEX.ink, 1);
    stoolGfx.lineBetween(cx - 300, STAGE.floorY - 64, cx - 314, STAGE.floorY);
    stoolGfx.lineBetween(cx - 220, STAGE.floorY - 64, cx - 206, STAGE.floorY);
    if (balloon.visible) {
      drawInkCurve(
        stoolGfx,
        [
          { x: balloon.x, y: balloon.y + 42 },
          { x: balloon.x + Math.sin(time * 0.003) * 14, y: 450 },
          { x: cx - 40, y: STAGE.floorY },
        ],
        LINE_WEIGHT.hairline,
        THEME_HEX.ink
      );
    }
  };

  const destroy = (): void => {
    stars.forEach((s) => s.destroy());
    stars = [];
    objs.forEach((o) => o.destroy());
    objs.length = 0;
  };

  return { station: 11, build, onEvent, onInput, update, destroy };
}
