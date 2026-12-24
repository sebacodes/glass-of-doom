import Phaser from "phaser";
import { soundEngine } from "../../audio/soundEngine";
import type { StreamEvent } from "../../inngest/bus";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../../theme";
import {
  drawInkCurve,
  inkBrushPath,
  inkShape,
  makeBoilImage,
  registerBoilPair,
  subdividePoly,
  wobblyCirclePts,
  type BoilClock,
  type StationContext,
  type StationModule,
} from "../ink";

export async function preloadS06Assets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    // Anchor: magnifying jar 500 across
    registerBoilPair(scene, "s06_jar", 520, 440, (seed) => {
      const body = inkShape(wobblyCirclePts(260, 226, 238, 198, 36, seed, 4), THEME.paper, {
        size: LINE_WEIGHT.main,
        seed,
      });
      const lid = inkShape(
        subdividePoly(
          [
            { x: 162, y: 12 },
            { x: 358, y: 12 },
            { x: 364, y: 44 },
            { x: 156, y: 44 },
          ],
          28,
          seed + 1,
          2
        ),
        THEME.sunflower,
        { size: LINE_WEIGHT.main, seed: seed + 1 }
      );
      return `${body}${lid}`;
    }),
    // Hedgehog gunner in goggles
    registerBoilPair(scene, "s06_hedgehog", 180, 160, (seed) => {
      const spikes = inkShape(
        [
          { x: 24, y: 92 },
          { x: 38, y: 38 },
          { x: 64, y: 58 },
          { x: 84, y: 20 },
          { x: 108, y: 54 },
          { x: 132, y: 34 },
          { x: 134, y: 96 },
        ],
        THEME.ink,
        { size: 4, seed }
      );
      const face = inkShape(wobblyCirclePts(104, 102, 48, 38, 20, seed + 1, 2.2), THEME.paper, {
        size: LINE_WEIGHT.main,
        seed: seed + 1,
      });
      const goggleL = inkShape(wobblyCirclePts(96, 92, 16, 16, 12, seed + 2, 1), THEME.sunflower, {
        size: LINE_WEIGHT.inner,
        seed: seed + 2,
      });
      const goggleR = inkShape(wobblyCirclePts(126, 92, 16, 16, 12, seed + 3, 1), THEME.sunflower, {
        size: LINE_WEIGHT.inner,
        seed: seed + 3,
      });
      return `${spikes}${face}${goggleL}${goggleR}<circle cx="96" cy="92" r="5" fill="${THEME.ink}"/><circle cx="126" cy="92" r="5" fill="${THEME.ink}"/>`;
    }),
    // Six distinct germ shapes in tomato, kelly, and bubblegum!
    ...[0, 1, 2, 3, 4, 5].map((idx) => {
      const fills = [THEME.tomato, THEME.kelly, THEME.bubblegum];
      const fill = fills[idx % 3];
      return registerBoilPair(scene, `s06_germ_${idx}`, 96, 96, (seed) => {
        const lobes = 5 + (idx % 3) * 2;
        const pts = Array.from({ length: lobes * 2 }, (_, i) => {
          const a = (i / (lobes * 2)) * Math.PI * 2;
          const r = i % 2 === 0 ? 34 : 20 + (idx % 2) * 5;
          return { x: 48 + Math.cos(a) * r, y: 48 + Math.sin(a) * r };
        });
        const body = inkShape(pts, fill, { size: LINE_WEIGHT.inner + 1, seed: seed + idx });
        const eyes =
          `<circle cx="38" cy="44" r="7" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="3.5"/>` +
          `<circle cx="58" cy="44" r="7" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="3.5"/>` +
          `<circle cx="39" cy="44" r="3" fill="${THEME.ink}"/><circle cx="57" cy="44" r="3" fill="${THEME.ink}"/>` +
          inkBrushPath(
            [
              { x: 38, y: 60 },
              { x: 48, y: 66 - (idx % 2) * 8 },
              { x: 58, y: 60 },
            ],
            { size: 4, color: THEME.ink, seed: seed + idx + 9 }
          );
        return `${body}${eyes}`;
      });
    }),
  ]);
}

export function createStation6Bacteria(boil: BoilClock): StationModule {
  let ctx!: StationContext;
  const objs: Phaser.GameObjects.GameObject[] = [];
  let jar!: Phaser.GameObjects.Image;
  let hedgehog!: Phaser.GameObjects.Image;
  let germs: Phaser.GameObjects.Image[] = [];
  let trayGfx!: Phaser.GameObjects.Graphics;
  let fuseGfx!: Phaser.GameObjects.Graphics;
  let countText!: Phaser.GameObjects.Text;
  let slingGfx!: Phaser.GameObjects.Graphics;

  let shotCount = 0;
  let fuseStartMs: number | null = null;
  let dumpTilt = 0;
  let bandStretch = 0;

  const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    objs.push(o);
    return o;
  };

  const build = (context: StationContext): void => {
    ctx = context;
    const { scene, centerX } = ctx;

    // Anchor: magnifying jar 500 across
    jar = track(makeBoilImage(scene, centerX - 10, 340, "s06_jar", boil).setDepth(10));

    slingGfx = track(scene.add.graphics().setDepth(24));
    trayGfx = track(scene.add.graphics().setDepth(20));
    fuseGfx = track(scene.add.graphics().setDepth(22));

    // Hedgehog gunner
    hedgehog = track(makeBoilImage(scene, centerX - 385, STAGE.floorY - 78, "s06_hedgehog", boil).setDepth(26));

    // Six distinct germs crawling inside jar
    germs = [0, 1, 2, 3, 4, 5].map((idx) => {
      const gx = centerX - 10 + ((idx % 3) - 1) * 115;
      const gy = 300 + (Math.floor(idx / 3) - 0.5) * 105;
      const g = track(
        makeBoilImage(scene, gx, gy, `s06_germ_${idx}`, boil)
          .setDepth(22)
          .setInteractive({ useHandCursor: true })
      );
      g.on("pointerdown", () => {
        if (ctx.onStationActive && !ctx.onStationActive()) return;
        ctx.markInteraction();
        soundEngine.unlock();
        soundEngine.playLaserZap();
        shotCount = Math.min(50, shotCount + 1);
        if (fuseStartMs === null) {
          fuseStartMs = scene.time.now;
        }
        bandStretch = 1;
        countText.setText(`${shotCount}`);
        scene.tweens.add({ targets: g, scaleY: 0.25, duration: 90, yoyo: true });
        ctx.playHit(g.x, g.y, 8);
        if (!ctx.previewMode) {
          void ctx.postAction({
            name: "water/bacteria.shot",
            data: { sessionId: ctx.sessionId, glassId: ctx.glassId, germIndex: idx },
          });
        }
      });
      return g;
    });

    countText = track(
      scene.add
        .text(centerX + 260, 622, "0", {
          fontFamily: '"Gochi Hand", cursive, sans-serif',
          fontSize: "52px",
          color: THEME.ink,
        })
        .setOrigin(0.5)
        .setDepth(28)
    );

    ctx.setTouchTarget({ x: centerX - 10, y: 340 });
  };

  const onEvent = (ev: StreamEvent): void => {
    if (ev.type !== "bacteria:dumped") return;
    soundEngine.playTrayDump();
    dumpTilt = 1;
    // Reset bacteria tray AFTER dump (Section 8 #12!)
    shotCount = 0;
    fuseStartMs = null;
    countText.setText("0");
    ctx.playHit(ctx.centerX - 10, 640, 26);
    if (!ctx.previewMode) {
      ctx.scene.time.delayedCall(580, () => ctx.advanceToStation(7));
    }
  };

  const onInput = (kind: string): void => {
    if (kind === "shot") {
      shotCount = Math.min(50, shotCount + 1);
      if (fuseStartMs === null) fuseStartMs = ctx.scene.time.now;
      bandStretch = 1;
      countText.setText(`${shotCount}`);
      soundEngine.playLaserZap();
    } else if (kind === "dump") {
      onEvent({ type: "bacteria:dumped", count: shotCount || 6 });
    } else if (kind === "reset") {
      shotCount = 0;
      fuseStartMs = null;
      dumpTilt = 0;
      countText.setText("0");
    }
  };

  const update = (time: number, delta: number): void => {
    const dt = delta / 1000;
    const cx = ctx.centerX;
    bandStretch = Math.max(0, bandStretch - dt * 5);
    dumpTilt = Math.max(0, dumpTilt - dt * 1.8);

    // Idle #1: germs crawl & wobble
    germs.forEach((g, idx) => {
      g.angle = Math.sin(time * 0.004 + idx * 1.3) * 14;
      g.scaleX = 0.5 + Math.sin(time * 0.005 + idx) * 0.03;
    });
    // Idle #2: hedgehog breathes
    hedgehog.angle = Math.sin(time * 0.0028) * 3;
    // Idle #3: jar gently floats
    jar.y = 340 + Math.sin(time * 0.0018) * 4;

    // Slingshot band
    slingGfx.clear();
    const sx = cx - 320;
    drawInkCurve(slingGfx, [{ x: sx, y: STAGE.floorY }, { x: sx, y: 545 }], LINE_WEIGHT.main, THEME_HEX.ink);
    drawInkCurve(
      slingGfx,
      [
        { x: sx - 24, y: 530 },
        { x: sx - bandStretch * 62, y: 550 },
        { x: sx + 24, y: 530 },
      ],
      LINE_WEIGHT.inner,
      THEME_HEX.ink
    );

    // Tray hung on two hairlines
    trayGfx.clear();
    const trayY = 626;
    drawInkCurve(trayGfx, [{ x: cx - 150, y: 0 }, { x: cx - 150, y: trayY }], LINE_WEIGHT.hairline, THEME_HEX.ink);
    drawInkCurve(trayGfx, [{ x: cx + 130, y: 0 }, { x: cx + 130, y: trayY }], LINE_WEIGHT.hairline, THEME_HEX.ink);
    trayGfx.fillStyle(THEME_HEX.paper, 1);
    trayGfx.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    const tilt = dumpTilt * 28;
    trayGfx.fillRoundedRect(cx - 165, trayY + tilt * 0.4, 310, 44, 10);
    trayGfx.strokeRoundedRect(cx - 165, trayY + tilt * 0.4, 310, 44, 10);

    // Beads in tray
    for (let i = 0; i < Math.min(24, shotCount); i++) {
      trayGfx.fillStyle(THEME_HEX.sunflower, 1);
      trayGfx.lineStyle(3, THEME_HEX.ink, 1);
      trayGfx.fillCircle(cx - 135 + (i % 12) * 22, trayY + 18 + (i >= 12 ? 12 : 0), 8);
      trayGfx.strokeCircle(cx - 135 + (i % 12) * 22, trayY + 18 + (i >= 12 ? 12 : 0), 8);
    }

    // Long curly fuse (never restarts after first shot!)
    fuseGfx.clear();
    const pct = fuseStartMs === null ? 1 : Math.max(0, 1 - (time - fuseStartMs) / 5000);
    const fusePts: { x: number; y: number }[] = [];
    const maxSegs = Math.max(2, Math.round(16 * pct));
    for (let i = 0; i < maxSegs; i++) {
      fusePts.push({
        x: cx - 190 - i * 16,
        y: 640 + Math.sin(i * 1.4) * 18,
      });
    }
    drawInkCurve(fuseGfx, fusePts, LINE_WEIGHT.inner, THEME_HEX.ink);
    if (fuseStartMs !== null && pct > 0) {
      const tip = fusePts[fusePts.length - 1];
      fuseGfx.fillStyle(THEME_HEX.sunflower, 1);
      fuseGfx.lineStyle(3, THEME_HEX.ink, 1);
      fuseGfx.fillCircle(tip.x, tip.y, 12 + Math.sin(time * 0.04) * 4);
      fuseGfx.strokeCircle(tip.x, tip.y, 12 + Math.sin(time * 0.04) * 4);
    }
  };

  const destroy = (): void => {
    objs.forEach((o) => o.destroy());
    objs.length = 0;
  };

  return { station: 6, build, onEvent, onInput, update, destroy };
}
