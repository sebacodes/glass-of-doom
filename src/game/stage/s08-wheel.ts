import Phaser from "phaser";
import { soundEngine } from "../../audio/soundEngine";
import type { StreamEvent } from "../../inngest/bus";
import { pickWeightedFlavor, type FlavorName } from "../../sim/primitives";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../../theme";
import {
  drawGloveSvg,
  drawSpeedArc,
  inkShape,
  makeBoilImage,
  movePop,
  moveWobble,
  registerBoilPair,
  registerSvgTexture,
  wobblyCirclePts,
  type BoilClock,
  type StationContext,
  type StationModule,
} from "../ink";

const FLAVOR_META: Record<
  FlavorName,
  {
    label: string;
    pct: string;
    colorHex: number;
    textColor: string;
    minDeg: number;
    maxDeg: number;
    midDeg: number;
  }
> = {
  natural: {
    label: "NATURAL",
    pct: "40%",
    colorHex: THEME_HEX.aqua,
    textColor: THEME.ink,
    minDeg: -74,
    maxDeg: 38,
    midDeg: -18,
  },
  lemon: {
    label: "LEMON",
    pct: "40%",
    colorHex: THEME_HEX.sunflower,
    textColor: THEME.ink,
    minDeg: 70,
    maxDeg: 182,
    midDeg: 126,
  },
  pickle: {
    label: "PICKLE",
    pct: "20%",
    colorHex: THEME_HEX.kelly,
    textColor: THEME.paper,
    minDeg: 212,
    maxDeg: 256,
    midDeg: 234,
  },
};

export async function preloadS08Assets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    // Rubber-glove pointer
    registerSvgTexture(scene, "s08_pointer", 90, 90, drawGloveSvg(45, 48, 1.25, THEME.sunflower, 180, 12)),
    // Pig judge in powdered wig on stool
    registerBoilPair(scene, "s08_judge", 200, 260, (seed) => {
      const stool =
        `<path d="M 62 178 L 48 252 M 138 178 L 152 252 M 58 212 L 142 212" stroke="${THEME.ink}" stroke-width="8" stroke-linecap="round"/>` +
        inkShape(wobblyCirclePts(100, 174, 48, 12, 16, seed, 1.5), THEME.sunflower, {
          size: LINE_WEIGHT.inner + 1,
          seed,
        });
      const robe = inkShape(wobblyCirclePts(100, 134, 52, 46, 20, seed + 1, 2.5), THEME.ink, {
        size: 0,
      });
      const wig = inkShape(wobblyCirclePts(100, 62, 54, 34, 22, seed + 2, 3.6), THEME.paper, {
        size: LINE_WEIGHT.main,
        seed: seed + 2,
      });
      const face = inkShape(wobblyCirclePts(100, 82, 36, 30, 18, seed + 3, 2), THEME.bubblegum, {
        size: LINE_WEIGHT.main,
        seed: seed + 3,
      });
      const snout = inkShape(wobblyCirclePts(100, 92, 18, 12, 12, seed + 4, 1.2), THEME.paper, {
        size: LINE_WEIGHT.inner,
        seed: seed + 4,
      });
      return `${stool}${robe}${wig}${face}${snout}<circle cx="84" cy="76" r="4" fill="${THEME.ink}"/><circle cx="116" cy="76" r="4" fill="${THEME.ink}"/><circle cx="94" cy="92" r="3" fill="${THEME.ink}"/><circle cx="106" cy="92" r="3" fill="${THEME.ink}"/>`;
    }),
  ]);
}

interface CloneVisual {
  glassId: string;
  cloneIndex: number;
  container: Phaser.GameObjects.Container;
  waterGfx: Phaser.GameObjects.Graphics;
  scoreBg: Phaser.GameObjects.Graphics;
  scoreText: Phaser.GameObjects.Text;
  flavorText: Phaser.GameObjects.Text;
  flavor: FlavorName | null;
  score: number | null;
}

export function createStation8Wheel(boil: BoilClock): StationModule {
  let ctx!: StationContext;
  const objs: Phaser.GameObjects.GameObject[] = [];
  let wheelGroup!: Phaser.GameObjects.Container;
  let pointer!: Phaser.GameObjects.Image;
  let judge!: Phaser.GameObjects.Image;
  let speedGfx!: Phaser.GameObjects.Graphics;
  let thumbGfx!: Phaser.GameObjects.Graphics;

  let spinning = false;
  let clonesData: { glassId: string; cloneIndex: number }[] = [];
  let cloneVisuals: CloneVisual[] = [];
  let landedCount = 0;
  let advanceTimer: Phaser.Time.TimerEvent | null = null;

  const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    objs.push(o);
    return o;
  };

  const paintCloneGlass = (cv: CloneVisual) => {
    cv.waterGfx.clear();
    const fillHex = cv.flavor ? FLAVOR_META[cv.flavor].colorHex : THEME_HEX.aqua;
    cv.waterGfx.fillStyle(fillHex, 1);
    cv.waterGfx.fillRect(-17, -8, 34, 34);
    cv.waterGfx.lineStyle(3, THEME_HEX.ink, 1);
    cv.waterGfx.lineBetween(-18, -8, 18, -8);

    cv.scoreBg.clear();
    const badgeFill =
      cv.score === null
        ? THEME_HEX.paper
        : cv.score === 1
        ? THEME_HEX.kelly
        : THEME_HEX.tomato;
    cv.scoreBg.fillStyle(badgeFill, 1);
    cv.scoreBg.lineStyle(3.5, THEME_HEX.ink, 1);
    cv.scoreBg.fillRoundedRect(-38, -96, 76, 30, 8);
    cv.scoreBg.strokeRoundedRect(-38, -96, 76, 30, 8);
    cv.scoreText
      .setText(cv.score === null ? `#${cv.cloneIndex + 1}` : `score ${cv.score}`)
      .setColor(cv.score === null ? THEME.ink : THEME.paper);

    cv.flavorText.setText(cv.flavor ? FLAVOR_META[cv.flavor].label : "TEST");
  };

  const rebuildCloneRack = () => {
    cloneVisuals.forEach((cv) => cv.container.destroy());
    cloneVisuals = [];
    if (clonesData.length === 0) return;

    const count = clonesData.length;
    const baseX = ctx.centerX + 670;
    const spacing = 104;
    const startX = baseX - ((count - 1) * spacing) / 2;

    clonesData.forEach((clone, idx) => {
      const container = ctx.scene.add
        .container(startX + idx * spacing, STAGE.floorY - 62)
        .setDepth(28);
      const shell = makeBoilImage(ctx.scene, 0, 0, "gulp_shell", boil).setScale(0.36);
      const waterGfx = ctx.scene.add.graphics();
      const faceGfx = ctx.scene.add.graphics();
      faceGfx.fillStyle(THEME_HEX.ink, 1);
      faceGfx.fillEllipse(-7, -15, 4.5, 7);
      faceGfx.fillEllipse(7, -15, 4.5, 7);
      faceGfx.lineStyle(2.5, THEME_HEX.ink, 1);
      faceGfx.beginPath();
      faceGfx.arc(0, -6, 8, 0.2, Math.PI - 0.2, false);
      faceGfx.strokePath();

      const scoreBg = ctx.scene.add.graphics();
      const scoreText = ctx.scene.add
        .text(0, -81, `#${idx + 1}`, {
          fontFamily: '"Gochi Hand", cursive, sans-serif',
          fontSize: "20px",
          color: THEME.ink,
        })
        .setOrigin(0.5);

      const flavorText = ctx.scene.add
        .text(0, 44, "TEST", {
          fontFamily: '"Gochi Hand", cursive, sans-serif',
          fontSize: "19px",
          color: THEME.paper,
        })
        .setOrigin(0.5);

      container.add([shell, waterGfx, faceGfx, scoreBg, scoreText, flavorText]);
      const cv: CloneVisual = {
        glassId: clone.glassId,
        cloneIndex: clone.cloneIndex,
        container,
        waterGfx,
        scoreBg,
        scoreText,
        flavorText,
        flavor: null,
        score: null,
      };
      paintCloneGlass(cv);
      cloneVisuals.push(cv);
      movePop(ctx.scene, container, 1);
    });
  };

  /** Computes forward wheel angle so the top pointer (-90°) physically lands inside the winning flavor slice. */
  const spinToFlavor = (targetFlavor: FlavorName, onDone?: () => void) => {
    const meta = FLAVOR_META[targetFlavor];
    const sliceAngle = Phaser.Math.FloatBetween(meta.minDeg, meta.maxDeg);
    const desiredMod = ((-90 - sliceAngle) % 360 + 360) % 360;
    const currentMod = ((wheelGroup.angle % 360) + 360) % 360;
    const deltaAngle = ((desiredMod - currentMod) % 360 + 360) % 360;
    const targetAngle = wheelGroup.angle + 720 + deltaAngle;

    spinning = true;
    ctx.scene.tweens.killTweensOf(wheelGroup);
    soundEngine.playWheelTick();
    ctx.scene.tweens.add({
      targets: wheelGroup,
      angle: targetAngle,
      duration: 950,
      ease: "Cubic.easeOut",
      onComplete: () => {
        spinning = false;
        onDone?.();
      },
    });
  };

  const applyLandingEffects = (flavor: FlavorName, judgeApproved: boolean, cloneIndex?: number) => {
    const score = judgeApproved ? 1 : 0;

    // Color Gulp the glass to match the selected flavor!
    if (cloneIndex === undefined || cloneIndex === 0) {
      ctx.getGulp().setDirty(false);
      ctx.getGulp().setFlavor(flavor);
      drawThumb(judgeApproved);
      moveWobble(ctx.scene, judge, 10);
      soundEngine.playJudge(judgeApproved);
      ctx.playHit(ctx.centerX - 60, 410, 22);
    }

    // Update clone rack visual for split-testing (group.experiment · step.score)
    if (cloneVisuals.length > 0) {
      const match =
        cloneIndex !== undefined
          ? cloneVisuals.find((cv) => cv.cloneIndex === cloneIndex)
          : cloneVisuals[0];
      const targets = cloneIndex === undefined ? cloneVisuals : match ? [match] : [];
      targets.forEach((cv) => {
        cv.flavor = flavor;
        cv.score = score;
        paintCloneGlass(cv);
        moveWobble(ctx.scene, cv.container, 10);
      });
    }

    const total = Math.max(1, clonesData.length);
    if (total > 1 && cloneVisuals.every((cv) => cv.flavor !== null)) {
      const summary = cloneVisuals
        .map((cv) => `#${cv.cloneIndex + 1} ${FLAVOR_META[cv.flavor!].label}(${cv.score})`)
        .join(" · ");
      ctx.setInstruction?.(`Split test: ${summary}`);
    } else {
      ctx.setInstruction?.(`${FLAVOR_META[flavor].label}! score: ${score}`);
    }
  };

  const build = (context: StationContext): void => {
    ctx = context;
    const { scene, centerX } = ctx;

    // Anchor: wheel 600 across with fat rim & hairline paper spokes (40/40/20!)
    wheelGroup = track(
      scene.add
        .container(centerX - 60, 410)
        .setSize(600, 600)
        .setDepth(16)
        .setInteractive({ useHandCursor: true })
    );
    const wg = scene.add.graphics();
    const slice = (start: number, end: number, fill: number) => {
      wg.fillStyle(fill, 1);
      wg.lineStyle(LINE_WEIGHT.hairline, THEME_HEX.paper, 1);
      wg.beginPath();
      wg.moveTo(0, 0);
      wg.arc(0, 0, 290, Phaser.Math.DegToRad(start), Phaser.Math.DegToRad(end), false);
      wg.closePath();
      wg.fillPath();
      wg.strokePath();
    };
    slice(-90, 54, THEME_HEX.aqua); // natural 40%
    slice(54, 198, THEME_HEX.sunflower); // lemon 40%
    slice(198, 270, THEME_HEX.kelly); // pickle 20%
    wg.lineStyle(LINE_WEIGHT.main + 4, THEME_HEX.ink, 1);
    wg.strokeCircle(0, 0, 290);
    // Center hub
    wg.fillStyle(THEME_HEX.paper, 1);
    wg.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    wg.fillCircle(0, 0, 42);
    wg.strokeCircle(0, 0, 42);
    // Drawn slice markers placed clear of the labels (near outer rim)
    wg.fillStyle(THEME_HEX.paper, 1);
    wg.lineStyle(4, THEME_HEX.ink, 1);
    wg.fillCircle(Math.cos(Phaser.Math.DegToRad(-18)) * 240, Math.sin(Phaser.Math.DegToRad(-18)) * 240, 18);
    wg.strokeCircle(Math.cos(Phaser.Math.DegToRad(-18)) * 240, Math.sin(Phaser.Math.DegToRad(-18)) * 240, 18);
    wg.fillStyle(THEME_HEX.paper, 1);
    wg.fillCircle(Math.cos(Phaser.Math.DegToRad(126)) * 240, Math.sin(Phaser.Math.DegToRad(126)) * 240, 19);
    wg.strokeCircle(Math.cos(Phaser.Math.DegToRad(126)) * 240, Math.sin(Phaser.Math.DegToRad(126)) * 240, 19);
    wg.fillStyle(THEME_HEX.ink, 1);
    wg.fillEllipse(Math.cos(Phaser.Math.DegToRad(234)) * 242, Math.sin(Phaser.Math.DegToRad(234)) * 242, 24, 40);
    wheelGroup.add(wg);

    // Bold readable water flavor labels inside each slice (aligned upright at the top pointer!)
    (["natural", "lemon", "pickle"] as FlavorName[]).forEach((name) => {
      const meta = FLAVOR_META[name];
      const rad = Phaser.Math.DegToRad(meta.midDeg);
      const lx = Math.cos(rad) * 164;
      const ly = Math.sin(rad) * 164;
      const label = scene.add
        .text(lx, ly, `${meta.label}\n${meta.pct}`, {
          fontFamily: '"Gochi Hand", cursive, sans-serif',
          fontSize: name === "pickle" ? "28px" : "34px",
          color: meta.textColor,
          align: "center",
          lineSpacing: -4,
        })
        .setOrigin(0.5)
        .setAngle(meta.midDeg + 90);
      wheelGroup.add(label);
    });

    pointer = track(scene.add.image(centerX - 60, 108, "s08_pointer").setScale(0.5).setDepth(26));
    speedGfx = track(scene.add.graphics().setDepth(22));

    // Pig judge in wig on stool at x = +400
    judge = track(makeBoilImage(scene, centerX + 400, STAGE.floorY - 125, "s08_judge", boil).setDepth(24));
    thumbGfx = track(scene.add.graphics().setDepth(28));

    wheelGroup.on("pointerdown", () => {
      if (ctx.onStationActive && !ctx.onStationActive()) return;
      if (spinning) return;
      ctx.markInteraction();
      soundEngine.unlock();
      if (ctx.previewMode) {
        onInput("spin");
        return;
      }
      spinning = true;
      landedCount = 0;
      soundEngine.playWheelTick();
      // Initial spin while waiting for real Inngest/fallback wheel:landed event
      ctx.scene.tweens.add({
        targets: wheelGroup,
        angle: wheelGroup.angle + 540,
        duration: 900,
        ease: "Cubic.easeOut",
      });
      void ctx.postAction({
        name: "water/wheel.spin",
        data: {
          sessionId: ctx.sessionId,
          spinId: `spin-${Date.now()}`,
          clones:
            clonesData.length > 0
              ? clonesData
              : [{ glassId: ctx.glassId, cloneIndex: 0 }],
        },
      });
    });

    ctx.setTouchTarget({ x: centerX - 60, y: 410 });
    ctx.setInstruction?.("Spin the wheel to flavor your water!");
  };

  const drawThumb = (approved: boolean) => {
    thumbGfx.clear();
    const x = ctx.centerX + 325;
    const y = STAGE.floorY - 155;
    thumbGfx.fillStyle(approved ? THEME_HEX.kelly : THEME_HEX.tomato, 1);
    thumbGfx.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    thumbGfx.fillCircle(x, y, 42);
    thumbGfx.strokeCircle(x, y, 42);
    // Hand-drawn thumb paddle bar
    thumbGfx.fillStyle(THEME_HEX.paper, 1);
    thumbGfx.fillRoundedRect(x - 10, approved ? y - 28 : y + 4, 20, 24, 6);
    thumbGfx.strokeRoundedRect(x - 10, approved ? y - 28 : y + 4, 20, 24, 6);
  };

  const onEvent = (ev: StreamEvent): void => {
    if (ev.type === "lottery:spun") {
      clonesData = ev.clones;
      landedCount = 0;
      if (clonesData.length > 1) {
        rebuildCloneRack();
        ctx.setInstruction?.(`Spin to split-test ${clonesData.length} glasses!`);
      } else {
        ctx.setInstruction?.("Spin the wheel to flavor your water!");
      }
    } else if (ev.type === "wheel:landed") {
      const idx = ev.cloneIndex ?? 0;
      landedCount += 1;

      if (idx === 0) {
        // Align wheel pointer to the exact winning flavor for clone #1
        const meta = FLAVOR_META[ev.flavor];
        const sliceAngle = Phaser.Math.FloatBetween(meta.minDeg, meta.maxDeg);
        const desiredMod = ((-90 - sliceAngle) % 360 + 360) % 360;
        const currentMod = ((wheelGroup.angle % 360) + 360) % 360;
        const deltaAngle = ((desiredMod - currentMod) % 360 + 360) % 360;
        ctx.scene.tweens.killTweensOf(wheelGroup);
        ctx.scene.tweens.add({
          targets: wheelGroup,
          angle: wheelGroup.angle + 360 + deltaAngle,
          duration: 620,
          ease: "Cubic.easeOut",
          onComplete: () => {
            spinning = false;
            applyLandingEffects(ev.flavor, ev.judgeApproved, ev.cloneIndex);
          },
        });
      } else {
        ctx.scene.time.delayedCall(260 + idx * 240, () => {
          applyLandingEffects(ev.flavor, ev.judgeApproved, ev.cloneIndex);
        });
      }

      const expected = Math.max(1, clonesData.length);
      if (!ctx.previewMode && landedCount >= expected) {
        advanceTimer?.remove(false);
        advanceTimer = ctx.scene.time.delayedCall(2200, () => ctx.advanceToStation(9));
      }
    }
  };

  const onInput = (kind: string): void => {
    if (kind === "spin") {
      if (spinning) return;
      const picked = pickWeightedFlavor(Math.random());
      spinToFlavor(picked, () => {
        applyLandingEffects(picked, picked !== "pickle");
      });
    } else if (kind === "verdict_natural") {
      spinToFlavor("natural", () => {
        applyLandingEffects("natural", true);
      });
    } else if (kind === "verdict_lemon" || kind === "verdict_ok") {
      spinToFlavor("lemon", () => {
        applyLandingEffects("lemon", true);
      });
    } else if (kind === "verdict_pickle") {
      spinToFlavor("pickle", () => {
        applyLandingEffects("pickle", false);
      });
    } else if (kind === "reset") {
      advanceTimer?.remove(false);
      advanceTimer = null;
      spinning = false;
      landedCount = 0;
      thumbGfx.clear();
      ctx.getGulp().setDirty(false);
      ctx.getGulp().setFlavor(null);
      cloneVisuals.forEach((cv) => {
        cv.flavor = null;
        cv.score = null;
        paintCloneGlass(cv);
      });
      ctx.setInstruction?.(
        clonesData.length > 1
          ? `Spin to split-test ${clonesData.length} glasses!`
          : "Spin the wheel to flavor your water!"
      );
    }
  };

  const update = (time: number, delta: number): void => {
    const dt = delta / 1000;
    // Idle #1: wheel creaks slowly
    if (!spinning) wheelGroup.angle += 5 * dt;
    // Idle #2: pointer glove flicks gently
    pointer.angle = spinning ? Math.sin(time * 0.04) * 28 : Math.sin(time * 0.002) * 4;
    // Idle #3: judge taps hoof
    judge.y = STAGE.floorY - 125 + Math.sin(time * 0.005) * 4;

    speedGfx.clear();
    if (spinning) {
      drawSpeedArc(speedGfx, ctx.centerX - 60, 410, 315, -35, 35, THEME_HEX.paper);
      drawSpeedArc(speedGfx, ctx.centerX - 60, 410, 315, 145, 215, THEME_HEX.paper);
    }
  };

  const destroy = (): void => {
    advanceTimer?.remove(false);
    advanceTimer = null;
    cloneVisuals.forEach((cv) => cv.container.destroy());
    cloneVisuals = [];
    objs.forEach((o) => o.destroy());
    objs.length = 0;
  };

  return { station: 8, build, onEvent, onInput, update, destroy };
}
