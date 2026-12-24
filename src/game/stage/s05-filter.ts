import Phaser from "phaser";
import { soundEngine } from "../../audio/soundEngine";
import type { StreamEvent } from "../../inngest/bus";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../../theme";
import {
  buildInkStarSvg,
  inkBrushPath,
  inkShape,
  makeBoilImage,
  moveWobble,
  registerBoilPair,
  registerSvgTexture,
  subdividePoly,
  wobblyCirclePts,
  type BoilClock,
  type StationContext,
  type StationModule,
} from "../ink";

export async function preloadS05Assets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    // Anchor: huge kelly pipe loop
    registerBoilPair(scene, "s05_loop", 480, 460, (seed) => {
      const outer = inkShape(wobblyCirclePts(240, 230, 195, 195, 32, seed, 4), THEME.kelly, {
        size: LINE_WEIGHT.main,
        seed,
      });
      const inner = inkShape(wobblyCirclePts(240, 230, 118, 118, 28, seed + 1, 3), THEME.ultramarine, {
        size: LINE_WEIGHT.main,
        seed: seed + 1,
      });
      const lip = inkShape(
        subdividePoly(
          [
            { x: 162, y: 12 },
            { x: 318, y: 12 },
            { x: 318, y: 54 },
            { x: 162, y: 54 },
          ],
          26,
          seed + 2,
          2
        ),
        THEME.kelly,
        { size: LINE_WEIGHT.main, seed: seed + 2 }
      );
      return `${outer}${inner}${lip}`;
    }),
    // Tall funnel with 3 sieves (pebbles, sand, socks)
    registerBoilPair(scene, "s05_funnel", 240, 340, (seed) => {
      const cone = inkShape(
        subdividePoly(
          [
            { x: 20, y: 26 },
            { x: 220, y: 26 },
            { x: 146, y: 240 },
            { x: 146, y: 318 },
            { x: 94, y: 318 },
            { x: 94, y: 240 },
          ],
          32,
          seed,
          2.6
        ),
        THEME.paper,
        { size: LINE_WEIGHT.main, seed }
      );
      // 3 sieve lines
      const sieves = [
        inkBrushPath([{ x: 42, y: 98 }, { x: 198, y: 98 }], { size: 6, color: THEME.ink, seed: seed + 1 }),
        inkBrushPath([{ x: 64, y: 156 }, { x: 176, y: 156 }], { size: 6, color: THEME.ink, seed: seed + 2 }),
        inkBrushPath([{ x: 84, y: 212 }, { x: 156, y: 212 }], { size: 6, color: THEME.ink, seed: seed + 3 }),
      ].join("");
      return `${cone}${sieves}`;
    }),
    // Mole plumber with headlamp
    registerBoilPair(scene, "s05_mole", 170, 170, (seed) => {
      const body = inkShape(wobblyCirclePts(85, 108, 48, 46, 20, seed, 2.5), THEME.mud, {
        size: LINE_WEIGHT.main,
        seed,
      });
      const hat = inkShape(wobblyCirclePts(85, 58, 44, 24, 18, seed + 1, 2), THEME.sunflower, {
        size: LINE_WEIGHT.main,
        seed: seed + 1,
      });
      const lamp = inkShape(wobblyCirclePts(110, 50, 14, 14, 12, seed + 2, 1), THEME.paper, {
        size: LINE_WEIGHT.inner,
        seed: seed + 2,
      });
      const nose = inkShape(wobblyCirclePts(126, 98, 12, 9, 10, seed + 3, 1), THEME.bubblegum, {
        size: LINE_WEIGHT.inner,
        seed: seed + 3,
      });
      const glasses =
        inkShape(wobblyCirclePts(74, 88, 12, 12, 10, seed + 4, 0.8), THEME.paper, { size: 4, seed: seed + 4 }) +
        inkShape(wobblyCirclePts(100, 88, 12, 12, 10, seed + 5, 0.8), THEME.paper, { size: 4, seed: seed + 5 });
      return `${body}${glasses}${nose}${hat}${lamp}`;
    }),
    registerSvgTexture(
      scene,
      "s05_sparkle",
      60,
      60,
      buildInkStarSvg(30, 30, 24, 9, THEME.sunflower, 7)
    ),
  ]);
}

export function createStation5Filter(boil: BoilClock): StationModule {
  let ctx!: StationContext;
  const objs: Phaser.GameObjects.GameObject[] = [];
  let pipeLoop!: Phaser.GameObjects.Image;
  let funnel!: Phaser.GameObjects.Image;
  let mole!: Phaser.GameObjects.Image;
  let hearts: Phaser.GameObjects.Image[] = [];
  let sieveGfx!: Phaser.GameObjects.Graphics;
  let irisGfx!: Phaser.GameObjects.Graphics;
  let crankBtn!: Phaser.GameObjects.Container;
  let sparkle!: Phaser.GameObjects.Image;
  let passText!: Phaser.GameObjects.Text;

  let busy = false;
  let clogsActive = 2;
  let cleanStage = 0; // 0 = mud, 1 = pass 1, 2 = pass 2, 3 = all aqua
  let filterFlowActive = false;
  let flowDrops: { xOff: number; y: number; speed: number; isClean: boolean }[] = [];

  const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    objs.push(o);
    return o;
  };

  const build = (context: StationContext): void => {
    ctx = context;
    const { scene, centerX } = ctx;

    // Anchor: huge kelly pipe loop
    pipeLoop = track(makeBoilImage(scene, centerX + 340, 390, "s05_loop", boil).setDepth(10));

    // Funnel with 3 sieves
    funnel = track(makeBoilImage(scene, centerX - 20, 415, "s05_funnel", boil).setDepth(18));
    sieveGfx = track(scene.add.graphics().setDepth(22));

    // Mole plumber
    mole = track(makeBoilImage(scene, centerX + 205, STAGE.floorY - 82, "s05_mole", boil).setDepth(26));

    // 3 tomato hearts on a paper string (ultramarine background!)
    hearts = [0, 1, 2].map((i) =>
      track(makeBoilImage(scene, centerX - 250 + i * 74, 195, "ink_heart", boil).setDepth(24))
    );

    // Interactive crank (placed cleanly right of Gulp & elevated at depth 45!)
    crankBtn = track(
      scene.add
        .container(centerX - 245, 455)
        .setSize(136, 136)
        .setDepth(45)
        .setInteractive({ useHandCursor: true })
    );
    const cg = scene.add.graphics();
    // Hard ink shadow
    cg.fillStyle(THEME_HEX.ink, 1);
    cg.fillCircle(5, 5, 46);
    cg.fillStyle(THEME_HEX.sunflower, 1);
    cg.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    cg.fillCircle(0, 0, 46);
    cg.strokeCircle(0, 0, 46);
    cg.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    cg.lineBetween(0, 0, 60, -28);
    cg.fillStyle(THEME_HEX.tomato, 1);
    cg.fillCircle(60, -28, 12);
    cg.strokeCircle(60, -28, 12);
    crankBtn.add(cg);

    // Clear Loud Ink filter pass counter under the funnel
    passText = track(
      scene.add
        .text(centerX - 20, 632, "0 / 2", {
          fontFamily: '"Gochi Hand", cursive, sans-serif',
          fontSize: "40px",
          color: THEME.paper,
        })
        .setOrigin(0.5)
        .setDepth(30)
    );

    flowDrops = Array.from({ length: 8 }, (_, i) => ({
      xOff: (i % 3 - 1) * 28,
      y: 255 + i * 38,
      speed: 220 + (i % 3) * 35,
      isClean: false,
    }));

    sparkle = track(scene.add.image(centerX - 20, 250, "s05_sparkle").setScale(0.5).setDepth(32).setVisible(false));
    irisGfx = track(scene.add.graphics().setDepth(50));

    crankBtn.on("pointerdown", () => {
      if (ctx.onStationActive && !ctx.onStationActive()) return;
      if (busy) return;
      busy = true;
      ctx.markInteraction();
      soundEngine.unlock();
      soundEngine.playWarpPipe();
      ctx.setInstruction?.("Filtering pass 1 / 2...");
      filterFlowActive = true;
      scene.tweens.add({ targets: crankBtn, angle: crankBtn.angle + 360, duration: 520 });
      if (ctx.previewMode) {
        playIris();
        scene.time.delayedCall(650, () => {
          onEvent({ type: "filter:clog", attempt: 0, heartsLeft: 2 });
        });
        scene.time.delayedCall(1500, () => {
          onEvent({ type: "filter:clog", attempt: 1, heartsLeft: 1 });
        });
        scene.time.delayedCall(2350, () => {
          onEvent({ type: "filter:clean", heartsLeft: 1 });
          onEvent({ type: "filter:done" });
        });
        return;
      }
      void ctx.postAction({
        name: "water/filter.start",
        data: { sessionId: ctx.sessionId, glassId: ctx.glassId },
      });
    });

    ctx.setTouchTarget({ x: centerX - 245, y: 455 });
    ctx.setInstruction?.("Tap the crank to filter water (2x)!");
  };

  const playIris = () => {
    const st = { r: 0 };
    ctx.scene.tweens.add({
      targets: st,
      r: 1,
      duration: 240,
      yoyo: true,
      onUpdate: () => {
        irisGfx.clear();
        irisGfx.lineStyle(180 * st.r, THEME_HEX.ink, 1);
        irisGfx.strokeCircle(ctx.centerX + 340, 390, 220);
      },
      onComplete: () => irisGfx.clear(),
    });
  };

  const onEvent = (ev: StreamEvent): void => {
    if (ev.type === "filter:started") {
      filterFlowActive = true;
      ctx.setInstruction?.("Filtering pass 1 / 2...");
      passText.setText("1 / 2");
      playIris();
    } else if (ev.type === "filter:clog") {
      const passNum = Math.min(2, ev.attempt + 1);
      clogsActive = Math.max(0, clogsActive - 1);
      cleanStage = Math.max(cleanStage, passNum);
      passText.setText(`${passNum} / 2`);
      ctx.setInstruction?.(
        passNum === 1 ? "Pass 1 done! Filtering pass 2 / 2..." : "Pass 2 done! Finishing clean..."
      );
      soundEngine.playFilterClog();
      moveWobble(ctx.scene, funnel, 14);
      ctx.scene.tweens.add({ targets: crankBtn, angle: crankBtn.angle + 180, duration: 360 });
      const torn = hearts[ev.heartsLeft];
      if (torn) torn.setTexture("ink_heart_torn");
      ctx.getGulp().setFace("strain");
      ctx.playHit(ctx.centerX - 20, passNum === 1 ? 342 : 400, 14);
    } else if (ev.type === "filter:clean") {
      soundEngine.playFilterClean();
      cleanStage = 3;
      clogsActive = 0;
      filterFlowActive = false;
      passText.setText("2 / 2").setColor(THEME.kelly);
      ctx.setInstruction?.("Filtered 2x! Crystal clean!");
      ctx.getGulp().setDirty(false);
      ctx.getGulp().setFace("triumphant");
      sparkle.setVisible(true);
      moveWobble(ctx.scene, sparkle, 20);
    } else if (ev.type === "filter:done") {
      busy = false;
      filterFlowActive = false;
      ctx.playHit(ctx.centerX - 20, 300, 22);
      if (!ctx.previewMode) {
        ctx.scene.time.delayedCall(620, () => {
          ctx.setInstruction?.(null);
          ctx.advanceToStation(6);
        });
      }
    }
  };

  const onInput = (kind: string): void => {
    if (kind === "clog") {
      const attempt = cleanStage === 0 ? 0 : 1;
      onEvent({ type: "filter:clog", attempt, heartsLeft: Math.max(1, clogsActive) });
    } else if (kind === "clean") {
      onEvent({ type: "filter:clean", heartsLeft: 1 });
      onEvent({ type: "filter:done" });
    } else if (kind === "dive") {
      playIris();
    } else if (kind === "reset") {
      busy = false;
      filterFlowActive = false;
      clogsActive = 2;
      cleanStage = 0;
      passText.setText("0 / 2").setColor(THEME.paper);
      hearts.forEach((h) => h.setTexture("ink_heart_a"));
      sparkle.setVisible(false);
      ctx.getGulp().setDirty(true);
      ctx.getGulp().setFace("grin");
      ctx.setTouchTarget({ x: ctx.centerX - 245, y: 455 });
      ctx.setInstruction?.("Tap the crank to filter water (2x)!");
    }
  };

  const update = (time: number, delta: number): void => {
    const dt = delta / 1000;
    const cx = ctx.centerX;

    // Idle #1: pipe loop pulses slightly
    pipeLoop.setScale(0.5 + Math.sin(time * 0.0022) * 0.015);
    // Idle #2: mole bobs polishing wrench
    mole.angle = Math.sin(time * 0.0036) * 6;
    // Idle #3: crank gently rotates
    if (!busy) crankBtn.angle += 6 * dt;

    sieveGfx.clear();
    // Paper string holding the 3 hearts (ultramarine rule!)
    sieveGfx.lineStyle(LINE_WEIGHT.hairline, THEME_HEX.paper, 1);
    sieveGfx.lineBetween(cx - 290, 140, cx - 60, 140);
    hearts.forEach((h) => {
      sieveGfx.lineBetween(h.x, 140, h.x, h.y - 22);
    });

    // Sieve pebbles / sand / socks contents
    const ys = [342, 400, 456];
    ys.forEach((sy, idx) => {
      const col = cleanStage > idx ? THEME_HEX.aqua : THEME_HEX.mud;
      const rattle = Math.sin(time * 0.01 + idx) * (cleanStage > idx ? 1 : 3);
      for (let p = -1; p <= 1; p++) {
        sieveGfx.fillStyle(col, 1);
        sieveGfx.lineStyle(4, THEME_HEX.ink, 1);
        sieveGfx.fillCircle(cx - 20 + p * 26 + rattle, sy - 6, 11);
        sieveGfx.strokeCircle(cx - 20 + p * 26 + rattle, sy - 6, 11);
      }
    });

    // Animated falling water droplets inside funnel while filtering passes run!
    if (filterFlowActive) {
      flowDrops.forEach((d) => {
        d.y += d.speed * dt;
        if (d.y > 575) {
          d.y = 250;
          d.isClean = cleanStage >= 2;
        }
        const dropColor = d.y > 395 && cleanStage >= 1 ? THEME_HEX.aqua : d.isClean ? THEME_HEX.aqua : THEME_HEX.mud;
        sieveGfx.fillStyle(dropColor, 1);
        sieveGfx.lineStyle(3.5, THEME_HEX.ink, 1);
        sieveGfx.fillEllipse(cx - 20 + d.xOff, d.y, 12, 16);
        sieveGfx.strokeEllipse(cx - 20 + d.xOff, d.y, 12, 16);
      });
    }
  };

  const destroy = (): void => {
    objs.forEach((o) => o.destroy());
    objs.length = 0;
  };

  return { station: 5, build, onEvent, onInput, update, destroy };
}
