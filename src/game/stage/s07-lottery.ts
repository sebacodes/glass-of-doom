import Phaser from "phaser";
import { soundEngine } from "../../audio/soundEngine";
import type { StreamEvent } from "../../inngest/bus";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../../theme";
import {
  drawGloveSvg,
  inkBrushPath,
  inkShape,
  makeBoilImage,
  movePop,
  moveWobble,
  registerBoilPair,
  subdividePoly,
  wobblyCirclePts,
  type BoilClock,
  type StationContext,
  type StationModule,
} from "../ink";

export async function preloadS07Assets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    // Anchor: spoked wheel of light bulbs 560 across behind machine
    registerBoilPair(scene, "s07_bulbwheel", 580, 580, (seed) => {
      const ring = inkShape(wobblyCirclePts(290, 290, 260, 260, 36, seed, 4), "none", {
        size: LINE_WEIGHT.main,
        seed,
      });
      let spokes = "";
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        spokes += inkBrushPath(
          [
            { x: 290, y: 290 },
            { x: 290 + Math.cos(a) * 256, y: 290 + Math.sin(a) * 256 },
          ],
          { size: 3, color: THEME.ink, seed: seed + i + 1, wobble: 1.5 }
        );
      }
      return `${spokes}${ring}`;
    }),
    // Kelly slot cabinet with face
    registerBoilPair(scene, "s07_slot", 380, 360, (seed) => {
      const box = inkShape(
        subdividePoly(
          [
            { x: 26, y: 30 },
            { x: 354, y: 30 },
            { x: 344, y: 336 },
            { x: 36, y: 336 },
          ],
          42,
          seed,
          3.4
        ),
        THEME.kelly,
        { size: LINE_WEIGHT.main, seed }
      );
      const mouth = inkShape(
        subdividePoly(
          [
            { x: 86, y: 248 },
            { x: 294, y: 248 },
            { x: 286, y: 304 },
            { x: 94, y: 304 },
          ],
          32,
          seed + 1,
          2.2
        ),
        THEME.ink,
        { size: LINE_WEIGHT.inner, seed: seed + 1 }
      );
      const eyes =
        inkShape(wobblyCirclePts(126, 76, 18, 22, 12, seed + 2, 1), THEME.paper, {
          size: LINE_WEIGHT.inner,
          seed: seed + 2,
        }) +
        inkShape(wobblyCirclePts(254, 76, 18, 22, 12, seed + 3, 1), THEME.paper, {
          size: LINE_WEIGHT.inner,
          seed: seed + 3,
        }) +
        `<circle cx="126" cy="78" r="7" fill="${THEME.ink}"/><circle cx="254" cy="78" r="7" fill="${THEME.ink}"/>`;
      return `${box}${eyes}${mouth}`;
    }),
    // Boxing-glove lever handle
    registerBoilPair(scene, "s07_glovelever", 110, 110, (seed) =>
      drawGloveSvg(55, 58, 1.45, THEME.sunflower, 0, seed)
    ),
    // Raccoon in visor
    registerBoilPair(scene, "s07_raccoon", 170, 170, (seed) => {
      const body = inkShape(wobblyCirclePts(85, 100, 48, 44, 20, seed, 2.5), THEME.paper, {
        size: LINE_WEIGHT.main,
        seed,
      });
      const ears =
        inkShape([{ x: 42, y: 68 }, { x: 48, y: 26 }, { x: 76, y: 58 }], THEME.ink, { size: 4, seed: seed + 1 }) +
        inkShape([{ x: 128, y: 68 }, { x: 122, y: 26 }, { x: 94, y: 58 }], THEME.ink, { size: 4, seed: seed + 2 });
      const mask = inkShape(wobblyCirclePts(85, 92, 38, 14, 16, seed + 3, 1.5), THEME.ink, { size: 0 });
      const visor = inkShape(
        subdividePoly(
          [
            { x: 44, y: 54 },
            { x: 126, y: 54 },
            { x: 136, y: 66 },
            { x: 36, y: 66 },
          ],
          18,
          seed + 4,
          1.2
        ),
        THEME.sunflower,
        { size: LINE_WEIGHT.inner, seed: seed + 4 }
      );
      const eyes =
        `<circle cx="68" cy="92" r="7" fill="${THEME.paper}"/><circle cx="102" cy="92" r="7" fill="${THEME.paper}"/>` +
        `<circle cx="69" cy="92" r="3" fill="${THEME.ink}"/><circle cx="101" cy="92" r="3" fill="${THEME.ink}"/>`;
      return `${ears}${body}${mask}${eyes}${visor}`;
    }),
  ]);
}

export function createStation7Lottery(boil: BoilClock): StationModule {
  let ctx!: StationContext;
  const objs: Phaser.GameObjects.GameObject[] = [];
  let bulbWheel!: Phaser.GameObjects.Image;
  let bulbGfx!: Phaser.GameObjects.Graphics;
  let cabinet!: Phaser.GameObjects.Image;
  let lever!: Phaser.GameObjects.Container;
  let raccoon!: Phaser.GameObjects.Image;
  let reels: Phaser.GameObjects.Text[] = [];
  let cloneChainGfx!: Phaser.GameObjects.Graphics;
  let cloneSprites: Phaser.GameObjects.Container[] = [];
  let cloneWaterAnim: { gfx: Phaser.GameObjects.Graphics; fill: number }[] = [];

  let busy = false;
  let coinPhase = 0;

  const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    objs.push(o);
    return o;
  };

  const drawCloneGlassWater = (gfx: Phaser.GameObjects.Graphics, fill: number, time: number) => {
    gfx.clear();
    if (fill <= 0.01) return;
    const bottomY = 26;
    const maxTopY = -12;
    const topY = bottomY - (bottomY - maxTopY) * fill;
    gfx.fillStyle(THEME_HEX.aqua, 1);
    gfx.beginPath();
    gfx.moveTo(-16, bottomY);
    gfx.lineTo(-19, topY);
    for (let wx = -19; wx <= 19; wx += 9.5) {
      const wave = Math.sin(time * 0.008 + wx * 0.25) * 2;
      gfx.lineTo(wx, topY + wave);
    }
    gfx.lineTo(16, bottomY);
    gfx.closePath();
    gfx.fillPath();
    gfx.lineStyle(3, THEME_HEX.ink, 1);
    gfx.beginPath();
    for (let wx = -19; wx <= 19; wx += 9.5) {
      const wave = Math.sin(time * 0.008 + wx * 0.25) * 2;
      if (wx === -19) gfx.moveTo(wx, topY + wave);
      else gfx.lineTo(wx, topY + wave);
    }
    gfx.strokePath();
  };

  const build = (context: StationContext): void => {
    ctx = context;
    const { scene, centerX } = ctx;

    // Anchor: spoked bulb wheel 560 across
    bulbWheel = track(makeBoilImage(scene, centerX - 20, 360, "s07_bulbwheel", boil).setDepth(8));
    bulbGfx = track(scene.add.graphics().setDepth(9));

    // Kelly slot cabinet
    cabinet = track(makeBoilImage(scene, centerX - 20, 440, "s07_slot", boil).setDepth(18));

    // 3 reels inside cabinet
    reels = [0, 1, 2].map((i) => {
      const rx = centerX - 115 + i * 95;
      const box = track(scene.add.graphics().setDepth(20));
      box.fillStyle(THEME_HEX.paper, 1);
      box.lineStyle(LINE_WEIGHT.inner, THEME_HEX.ink, 1);
      box.fillRoundedRect(rx - 38, 376, 76, 98, 8);
      box.strokeRoundedRect(rx - 38, 376, 76, 98, 8);
      return track(
        scene.add
          .text(rx, 425, "x2", {
            fontFamily: '"Gochi Hand", cursive, sans-serif',
            fontSize: "46px",
            color: THEME.ink,
          })
          .setOrigin(0.5)
          .setDepth(22)
      );
    });

    // Boxing-glove lever
    lever = track(
      scene.add
        .container(centerX + 205, 435)
        .setSize(110, 190)
        .setDepth(24)
        .setInteractive({ useHandCursor: true })
    );
    const arm = scene.add.graphics();
    arm.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    arm.lineBetween(-30, 30, 0, -65);
    const glove = makeBoilImage(scene, 0, -82, "s07_glovelever", boil);
    lever.add([arm, glove]);

    // Raccoon in visor
    raccoon = track(makeBoilImage(scene, centerX + 390, STAGE.floorY - 82, "s07_raccoon", boil).setDepth(26));
    cloneChainGfx = track(scene.add.graphics().setDepth(30));

    lever.on("pointerdown", () => {
      if (ctx.onStationActive && !ctx.onStationActive()) return;
      if (busy) return;
      busy = true;
      ctx.markInteraction();
      soundEngine.unlock();
      soundEngine.playSlotPull();
      scene.tweens.add({ targets: lever, angle: 40, duration: 220, yoyo: true });
      if (ctx.previewMode) {
        onInput("pull");
        return;
      }
      void ctx.postAction({
        name: "water/lottery.pull",
        data: { sessionId: ctx.sessionId, glassId: ctx.glassId },
      });
    });

    ctx.setTouchTarget({ x: centerX + 205, y: 360 });
    ctx.setInstruction?.("Pull the lever to clone glasses!");
  };

  const onEvent = (ev: StreamEvent): void => {
    if (ev.type !== "lottery:spun") return;
    soundEngine.playSlotWin();
    reels.forEach((r, idx) => {
      ctx.scene.time.delayedCall(idx * 140, () => {
        r.setText(`x${ev.multiplier}`);
        moveWobble(ctx.scene, r, 10);
      });
    });

    cloneSprites.forEach((c) => c.destroy());
    cloneSprites = [];
    cloneWaterAnim = [];

    const count = ev.clones.length;
    const spacing = 114;
    const startX = ctx.centerX - 20 - ((count - 1) * spacing) / 2;

    ev.clones.forEach((_, i) => {
      const container = ctx.scene.add
        .container(startX + i * spacing, STAGE.floorY - 58)
        .setDepth(34);
      const shell = makeBoilImage(ctx.scene, 0, 0, "gulp_shell", boil).setScale(0.38);
      const waterGfx = ctx.scene.add.graphics();
      const faceGfx = ctx.scene.add.graphics();
      faceGfx.fillStyle(THEME_HEX.ink, 1);
      faceGfx.fillEllipse(-8, -14, 5, 8);
      faceGfx.fillEllipse(8, -14, 5, 8);
      faceGfx.lineStyle(3, THEME_HEX.ink, 1);
      faceGfx.beginPath();
      faceGfx.arc(0, -4, 9, 0.2, Math.PI - 0.2, false);
      faceGfx.strokePath();

      const tagBg = ctx.scene.add.graphics();
      tagBg.fillStyle(THEME_HEX.sunflower, 1);
      tagBg.lineStyle(3.5, THEME_HEX.ink, 1);
      tagBg.fillRoundedRect(-24, -78, 48, 28, 7);
      tagBg.strokeRoundedRect(-24, -78, 48, 28, 7);
      const tagTxt = ctx.scene.add
        .text(0, -64, `#${i + 1}`, {
          fontFamily: '"Gochi Hand", cursive, sans-serif',
          fontSize: "22px",
          color: THEME.ink,
        })
        .setOrigin(0.5);

      container.add([shell, waterGfx, faceGfx, tagBg, tagTxt]);
      movePop(ctx.scene, container, 1);
      cloneSprites.push(container);

      // Animate water filling up from empty -> full sequentially!
      const state = { gfx: waterGfx, fill: 0 };
      cloneWaterAnim.push(state);
      ctx.scene.tweens.add({
        targets: state,
        fill: 1,
        delay: 140 + i * 190,
        duration: 460,
        ease: "Cubic.easeOut",
        onStart: () => {
          soundEngine.playSinkSplash();
        },
      });
    });

    ctx.setInstruction?.(
      count === 1
        ? "1 glass filled! Next: flavor test!"
        : `${count} glasses filled for A/B split test!`
    );

    ctx.playHit(ctx.centerX - 20, 420, 26);
    busy = false;
    if (!ctx.previewMode) {
      ctx.scene.time.delayedCall(1650, () => ctx.advanceToStation(8));
    }
  };

  const onInput = (kind: string): void => {
    if (kind === "pull") {
      onEvent({
        type: "lottery:spun",
        multiplier: 3,
        clones: [
          { glassId: "p-c1", cloneIndex: 0 },
          { glassId: "p-c2", cloneIndex: 1 },
          { glassId: "p-c3", cloneIndex: 2 },
        ],
      });
    } else if (kind === "reset") {
      busy = false;
      reels.forEach((r) => r.setText("x2"));
      cloneSprites.forEach((c) => c.destroy());
      cloneSprites = [];
      cloneWaterAnim = [];
      ctx.setInstruction?.("Pull the lever to clone glasses!");
    }
  };

  const update = (time: number, delta: number): void => {
    const dt = delta / 1000;
    const cx = ctx.centerX;
    coinPhase += dt * 4;

    // Idle #1: spoked bulb wheel slowly turns
    bulbWheel.angle += 10 * dt;
    // Idle #2: bulbs chase slowly around ring
    bulbGfx.clear();
    const litIdx = Math.floor(time / 220) % 12;
    for (let i = 0; i < 12; i++) {
      const a = Phaser.Math.DegToRad(bulbWheel.angle) + (i / 12) * Math.PI * 2;
      const bx = cx - 20 + Math.cos(a) * 260;
      const by = 360 + Math.sin(a) * 260;
      bulbGfx.fillStyle(i === litIdx || (i + 6) % 12 === litIdx ? THEME_HEX.sunflower : THEME_HEX.paper, 1);
      bulbGfx.lineStyle(LINE_WEIGHT.inner, THEME_HEX.ink, 1);
      bulbGfx.fillCircle(bx, by, 18);
      bulbGfx.strokeCircle(bx, by, 18);
    }
    // Idle #3: raccoon flips coin
    raccoon.angle = Math.sin(time * 0.0025) * 4;
    cloneChainGfx.clear();
    const coinY = raccoon.y - 68 - Math.abs(Math.sin(coinPhase)) * 46;
    cloneChainGfx.fillStyle(THEME_HEX.sunflower, 1);
    cloneChainGfx.lineStyle(3.5, THEME_HEX.ink, 1);
    cloneChainGfx.fillEllipse(raccoon.x - 42, coinY, 22 * Math.abs(Math.cos(coinPhase)) + 6, 22);
    cloneChainGfx.strokeEllipse(raccoon.x - 42, coinY, 22 * Math.abs(Math.cos(coinPhase)) + 6, 22);

    // Animate rising sloshing aqua water inside each cloned glass!
    cloneWaterAnim.forEach((cw) => {
      drawCloneGlassWater(cw.gfx, cw.fill, time);
    });
  };

  const destroy = (): void => {
    cloneSprites.forEach((c) => c.destroy());
    cloneSprites = [];
    cloneWaterAnim = [];
    objs.forEach((o) => o.destroy());
    objs.length = 0;
  };

  return { station: 7, build, onEvent, onInput, update, destroy };
}
