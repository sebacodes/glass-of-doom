import Phaser from "phaser";
import { soundEngine } from "../../audio/soundEngine";
import type { StreamEvent } from "../../inngest/bus";
import { computeScratchBpm } from "../../sim/primitives";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../../theme";
import {
  drawInkCurve,
  drawSpeedArc,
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

export async function preloadS02Assets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    // Anchor: ink record 520 across with paper grooves
    registerBoilPair(scene, "s02_record", 540, 540, (seed) => {
      const disc = inkShape(wobblyCirclePts(270, 270, 256, 256, 36, seed, 3.5), THEME.ink, {
        size: 0,
      });
      const grooves = [226, 196, 166, 134]
        .map(
          (r, i) =>
            `<path d="M ${270 - r} 270 A ${r} ${r} 0 0 1 ${270 + r * 0.68} ${270 - r * 0.72}"
              fill="none" stroke="${THEME.paper}" stroke-width="${i % 2 === 0 ? 3 : 2.5}" stroke-linecap="round"/>
             <path d="M ${270 + r} 270 A ${r} ${r} 0 0 1 ${270 - r * 0.5} ${270 + r * 0.86}"
              fill="none" stroke="${THEME.paper}" stroke-width="2.5" stroke-linecap="round"/>`
        )
        .join("");
      const label = inkShape(wobblyCirclePts(270, 270, 74, 74, 24, seed + 2, 2.4), THEME.sunflower, {
        size: LINE_WEIGHT.main,
        strokeColor: THEME.paper,
        seed: seed + 2,
      });
      const spindle = inkShape(wobblyCirclePts(270, 270, 14, 14, 12, seed + 3, 1), THEME.ink, {
        size: 0,
      });
      return `${disc}${grooves}${label}${spindle}`;
    }),
    // Sunflower speaker horn
    registerBoilPair(scene, "s02_horn", 170, 150, (seed) => {
      const cone = inkShape(
        subdividePoly(
          [
            { x: 18, y: 54 },
            { x: 146, y: 18 },
            { x: 146, y: 132 },
            { x: 18, y: 94 },
          ],
          24,
          seed,
          2.6
        ),
        THEME.sunflower,
        { size: LINE_WEIGHT.main, seed }
      );
      const bell = inkShape(wobblyCirclePts(142, 75, 20, 56, 20, seed + 1, 2.2), THEME.ink, {
        size: LINE_WEIGHT.inner,
        seed: seed + 1,
      });
      return `${cone}${bell}`;
    }),
    // Octopus DJ in headphones (bubblegum / paper contrast on ultramarine!)
    registerBoilPair(scene, "s02_octopus", 250, 240, (seed) => {
      const head = inkShape(wobblyCirclePts(125, 92, 68, 62, 24, seed, 3), THEME.bubblegum, {
        size: LINE_WEIGHT.main,
        seed,
      });
      // Headphones band + earcups
      const band = inkBrushPath(
        [
          { x: 54, y: 98 },
          { x: 64, y: 34 },
          { x: 125, y: 18 },
          { x: 186, y: 34 },
          { x: 196, y: 98 },
        ],
        { size: 10, color: THEME.ink, seed: seed + 1, wobble: 1.4, thinning: 0.2 }
      );
      const cupL = inkShape(wobblyCirclePts(54, 102, 22, 30, 14, seed + 2, 1.5), THEME.sunflower, {
        size: LINE_WEIGHT.inner + 1,
        seed: seed + 2,
      });
      const cupR = inkShape(wobblyCirclePts(196, 102, 22, 30, 14, seed + 3, 1.5), THEME.sunflower, {
        size: LINE_WEIGHT.inner + 1,
        seed: seed + 3,
      });
      const eyes =
        inkShape(wobblyCirclePts(102, 92, 14, 18, 12, seed + 4, 1), THEME.paper, {
          size: LINE_WEIGHT.inner,
          seed: seed + 4,
        }) +
        inkShape(wobblyCirclePts(148, 92, 14, 18, 12, seed + 5, 1), THEME.paper, {
          size: LINE_WEIGHT.inner,
          seed: seed + 5,
        }) +
        `<ellipse cx="104" cy="92" rx="5" ry="7" fill="${THEME.ink}"/><ellipse cx="146" cy="92" rx="5" ry="7" fill="${THEME.ink}"/>`;
      const smile = `<path d="M 102 122 Q 125 138 148 122" fill="none" stroke="${THEME.ink}" stroke-width="5" stroke-linecap="round"/>`;
      return `${band}${head}${cupL}${cupR}${eyes}${smile}`;
    }),
    // Kelly checkpoint flag
    registerBoilPair(scene, "s02_flag", 150, 240, (seed) => {
      const pole = inkBrushPath(
        [
          { x: 24, y: 226 },
          { x: 24, y: 24 },
        ],
        { size: 11, color: THEME.ink, seed, wobble: 1.5, thinning: 0.2 }
      );
      const pennant = inkShape(
        subdividePoly(
          [
            { x: 28, y: 26 },
            { x: 136, y: 58 },
            { x: 28, y: 98 },
          ],
          22,
          seed + 1,
          2.6
        ),
        THEME.kelly,
        { size: LINE_WEIGHT.main, seed: seed + 1 }
      );
      return `${pole}${pennant}`;
    }),
    // Big unmistakable cartoon faucet/tap with sunflower cross-handle valve!
    registerBoilPair(scene, "s02_faucet", 260, 240, (seed) => {
      const pipe = inkShape(
        subdividePoly(
          [
            { x: 246, y: 66 },
            { x: 108, y: 66 },
            { x: 64, y: 84 },
            { x: 46, y: 140 },
            { x: 46, y: 178 },
            { x: 102, y: 178 },
            { x: 102, y: 126 },
            { x: 128, y: 116 },
            { x: 246, y: 116 },
          ],
          26,
          seed,
          2.2
        ),
        THEME.paper,
        { size: LINE_WEIGHT.main, seed }
      );
      const nozzle = inkShape(
        subdividePoly(
          [
            { x: 34, y: 172 },
            { x: 114, y: 172 },
            { x: 114, y: 204 },
            { x: 34, y: 204 },
          ],
          18,
          seed + 1,
          1.6
        ),
        THEME.aqua,
        { size: LINE_WEIGHT.main, seed: seed + 1 }
      );
      const stem = inkBrushPath(
        [
          { x: 162, y: 66 },
          { x: 162, y: 34 },
        ],
        { size: 16, color: THEME.ink, seed: seed + 2, wobble: 0.8 }
      );
      const handle = inkShape(
        subdividePoly(
          [
            { x: 112, y: 18 },
            { x: 212, y: 18 },
            { x: 212, y: 42 },
            { x: 112, y: 42 },
          ],
          22,
          seed + 3,
          1.8
        ),
        THEME.sunflower,
        { size: LINE_WEIGHT.main, seed: seed + 3 }
      );
      const cap = inkShape(wobblyCirclePts(162, 30, 14, 14, 12, seed + 4, 1), THEME.tomato, {
        size: LINE_WEIGHT.inner,
        seed: seed + 4,
      });
      return `${stem}${pipe}${nozzle}${handle}${cap}`;
    }),
  ]);
}

export function createStation2DjFaucet(boil: BoilClock): StationModule {
  let ctx!: StationContext;
  const objs: Phaser.GameObjects.GameObject[] = [];
  let record!: Phaser.GameObjects.Image;
  let hornL!: Phaser.GameObjects.Image;
  let hornR!: Phaser.GameObjects.Image;
  let octopus!: Phaser.GameObjects.Image;
  let flag!: Phaser.GameObjects.Image;
  let faucet!: Phaser.GameObjects.Image;
  let dynGfx!: Phaser.GameObjects.Graphics;
  let bpmLabel!: Phaser.GameObjects.Text;

  let scratchTimestamps: number[] = [];
  let scratchCount = 0;
  let peakBpm = 0;
  let currentBpm = 0;
  let beadsRemaining = 24;
  let quietTimerMs = 0;
  let phase: "idle" | "scratch" | "quiet" | "success" | "fail" = "idle";
  let isDragging = false;
  let dragStartAngle = 0;
  let hornPunch = 0;
  let armAngle = -0.35;
  let jetProgress = 0;
  let cleanupPtr: (() => void) | null = null;

  const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    objs.push(o);
    return o;
  };

  const build = (context: StationContext): void => {
    ctx = context;
    const { scene, centerX } = ctx;

    // Anchor: ink record 520 across, center (-40, 500)
    record = track(
      makeBoilImage(scene, centerX - 40, 500, "s02_record", boil)
        .setDepth(14)
        .setInteractive({ useHandCursor: true })
    );

    // Two sunflower speaker horns at top corners
    hornL = track(makeBoilImage(scene, centerX - 455, 130, "s02_horn", boil).setDepth(12));
    hornR = track(
      makeBoilImage(scene, centerX + 455, 130, "s02_horn", boil)
        .setFlipX(true)
        .setDepth(12)
    );

    // Octopus DJ behind record (four rubber-hose arms drawn dynamically at 60fps!)
    octopus = track(makeBoilImage(scene, centerX - 40, 210, "s02_octopus", boil).setDepth(18));

    // Kelly checkpoint flag (folded/small until success snaps it up!)
    flag = track(
      makeBoilImage(scene, centerX + 520, STAGE.floorY - 115, "s02_flag", boil)
        .setDepth(22)
        .setScale(0.28)
        .setAngle(45)
    );

    // Big unmistakable faucet/tap right of the turntable!
    faucet = track(makeBoilImage(scene, centerX + 410, 330, "s02_faucet", boil).setDepth(24));

    // Dynamic 60fps ink layer: 24 beads ring, octopus 4 arms, bent-arm faucet needle, speed arcs, aqua jet!
    dynGfx = track(scene.add.graphics().setDepth(26));

    // Live BPM readout (game-state number only)
    bpmLabel = track(
      scene.add
        .text(centerX - 40, 128, "0 BPM", {
          fontFamily: '"Gochi Hand", cursive, sans-serif',
          fontSize: "44px",
          color: THEME.paper,
        })
        .setOrigin(0.5)
        .setDepth(30)
    );

    const recordScratch = (deltaRad: number, skipNet = false) => {
      const now = Date.now();
      scratchTimestamps.push(now);
      if (scratchTimestamps.length > 20) scratchTimestamps.shift();
      scratchCount++;
      currentBpm = computeScratchBpm(scratchTimestamps, now);
      peakBpm = Math.max(peakBpm, currentBpm);
      beadsRemaining = 24;
      quietTimerMs = 3000;
      phase = "scratch";
      hornPunch = 1;
      jetProgress = 0;
      record.rotation += deltaRad;
      bpmLabel.setText(`${peakBpm} BPM`);
      bpmLabel.setColor(peakBpm >= 120 ? THEME.kelly : THEME.sunflower);
      ctx.setInstruction?.(
        peakBpm >= 120
          ? "Now pause 3s to open the faucet!"
          : "Spin faster (120+ BPM) to open faucet!"
      );
      soundEngine.playScratch(currentBpm);
      if (!skipNet && !ctx.previewMode) {
        void ctx.postAction({
          name: "water/faucet.scratch",
          data: {
            sessionId: ctx.sessionId,
            bpm: currentBpm,
            peakBpm,
            scratchCount,
          },
        });
      }
    };

    const onMove = (p: Phaser.Input.Pointer) => {
      if (!isDragging || !p.isDown) return;
      const cur = Phaser.Math.Angle.Between(record.x, record.y, p.worldX, p.worldY);
      const d = Phaser.Math.Angle.Wrap(cur - dragStartAngle);
      dragStartAngle = cur;
      if (Math.abs(d) > 0.05) {
        recordScratch(d * 1.3);
      }
    };
    const onUp = () => {
      isDragging = false;
    };

    record.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (ctx.onStationActive && !ctx.onStationActive()) return;
      ctx.markInteraction();
      soundEngine.unlock();
      isDragging = true;
      dragStartAngle = Phaser.Math.Angle.Between(record.x, record.y, p.worldX, p.worldY);
      recordScratch(0.35);
    });
    scene.input.on("pointermove", onMove);
    scene.input.on("pointerup", onUp);
    cleanupPtr = () => {
      scene.input.off("pointermove", onMove);
      scene.input.off("pointerup", onUp);
    };

    ctx.setTouchTarget({ x: centerX - 40, y: 500 });
    ctx.setInstruction?.("Spin the record to open the faucet!");
  };

  const onEvent = (ev: StreamEvent): void => {
    if (ev.type !== "faucet:drop") return;
    bpmLabel.setText(`${ev.bpm} BPM`);
    if (ev.ok) {
      phase = "success";
      quietTimerMs = 0;
      beadsRemaining = 0;
      armAngle = 0.05;
      jetProgress = 1;
      soundEngine.playFaucetBlast();
      soundEngine.playCheckpoint();
      flag.setAngle(0);
      movePop(ctx.scene, flag, 0.52);
      ctx.getGulp().setFace("gasp");
      ctx.getGulp().setArmsUp(true);
      ctx.setInstruction?.("Oh no! Call the water company to fix gravity!");
      ctx.playHit(ctx.centerX + 355, 390, 26);
      if (!ctx.previewMode) {
        ctx.scene.time.delayedCall(2400, () => {
          ctx.setInstruction?.(null);
          ctx.advanceToStation(4);
        });
      }
    } else {
      phase = "fail";
      quietTimerMs = 0;
      beadsRemaining = 0;
      armAngle = -0.85;
      moveWobble(ctx.scene, octopus, 12);
      soundEngine.playCrowdBoo();
      ctx.setInstruction?.("Too slow! Spin faster to open faucet!");
      ctx.getGulp().setFace("gasp");
    }
  };

  const onInput = (kind: string): void => {
    if (kind === "scratch") {
      peakBpm = 148;
      currentBpm = 148;
      phase = "scratch";
      quietTimerMs = 3000;
      beadsRemaining = 24;
      hornPunch = 1;
      record.rotation += 0.7;
      bpmLabel.setText("148 BPM").setColor(THEME.kelly);
      soundEngine.playScratch(148);
    } else if (kind === "quiet") {
      phase = "quiet";
      quietTimerMs = 3000;
    } else if (kind === "success") {
      onEvent({ type: "faucet:drop", bpm: peakBpm || 148, ok: true });
    } else if (kind === "fail") {
      onEvent({ type: "faucet:drop", bpm: 78, ok: false });
    } else if (kind === "reset") {
      phase = "idle";
      scratchTimestamps = [];
      scratchCount = 0;
      peakBpm = 0;
      currentBpm = 0;
      beadsRemaining = 24;
      quietTimerMs = 0;
      jetProgress = 0;
      armAngle = -0.35;
      flag.setScale(0.28).setAngle(45);
      bpmLabel.setText("0 BPM").setColor(THEME.paper);
      ctx.setInstruction?.("Spin the record to open the faucet!");
      ctx.getGulp().setFace("grin");
      ctx.getGulp().setArmsUp(false);
    }
  };

  const update = (time: number, delta: number): void => {
    const dt = delta / 1000;
    const cx = ctx.centerX;
    const rx = cx - 40;
    const ry = 500;

    // Idle #1: record turns slowly
    if (phase === "idle" || phase === "success") {
      record.angle += (phase === "success" ? 95 : 22) * dt;
    }
    // Idle #2: octopus nods
    octopus.y = 210 + Math.sin(time * 0.005) * 9;
    octopus.angle = Math.sin(time * 0.0025) * 4;
    // Idle #3: sunflower horns breathe / wilt on fail
    hornPunch = Math.max(0, hornPunch - dt * 3.5);
    const hornScale =
      phase === "fail" ? 0.44 : 0.5 + hornPunch * 0.12 + Math.sin(time * 0.004) * 0.025;
    hornL.setScale(hornScale).setAngle(phase === "fail" ? -28 : 0);
    hornR.setScale(hornScale).setAngle(phase === "fail" ? 28 : 0);

    // Quiet 3s countdown drops beads one by one
    if (quietTimerMs > 0) {
      quietTimerMs = Math.max(0, quietTimerMs - delta);
      beadsRemaining = Math.ceil((quietTimerMs / 3000) * 24);
      if (quietTimerMs < 2400 && phase === "scratch") {
        phase = "quiet";
      }
      if (quietTimerMs === 0 && ctx.previewMode && phase === "quiet") {
        onEvent({ type: "faucet:drop", bpm: peakBpm || 140, ok: (peakBpm || 140) >= 120 });
      }
    }

    dynGfx.clear();

    // Paper hairlines on ultramarine!
    // 24-bead countdown ring around the 520px record
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI / 2 + (i / 24) * Math.PI * 2;
      const bx = rx + Math.cos(a) * 282;
      const by = ry + Math.sin(a) * 282;
      if (i < beadsRemaining) {
        dynGfx.fillStyle(phase === "quiet" ? THEME_HEX.sunflower : THEME_HEX.paper, 1);
        dynGfx.lineStyle(3.5, THEME_HEX.ink, 1);
        dynGfx.fillCircle(bx, by, 10);
        dynGfx.strokeCircle(bx, by, 10);
      } else {
        dynGfx.lineStyle(2.5, THEME_HEX.paper, 0.55);
        dynGfx.strokeCircle(bx, by, 8);
      }
    }

    // Four visible octopus rubber-hose arms!
    const armPhase = time * 0.008;
    const armEnds =
      phase === "fail"
        ? [
            { x: rx - 24, y: 205 },
            { x: rx + 24, y: 205 },
            { x: rx - 85, y: 310 },
            { x: rx + 85, y: 310 },
          ]
        : phase === "quiet"
        ? [
            { x: rx - 145, y: 120 }, // One arm held straight up!
            { x: rx + 135, y: 315 },
            { x: rx - 110, y: 325 },
            { x: rx + 95, y: 340 },
          ]
        : phase === "scratch"
        ? [
            { x: rx - 170 + Math.sin(armPhase) * 28, y: 350 + Math.cos(armPhase) * 24 },
            { x: rx + 160 + Math.cos(armPhase) * 26, y: 330 + Math.sin(armPhase) * 22 },
            { x: rx - 125, y: 410 + Math.sin(armPhase * 1.3) * 26 },
            { x: rx + 110, y: 420 + Math.cos(armPhase * 1.2) * 24 },
          ]
        : [
            { x: rx - 135, y: 335 + Math.sin(armPhase * 0.5) * 14 },
            { x: rx + 135, y: 335 + Math.cos(armPhase * 0.5) * 14 },
            { x: rx - 92, y: 372 },
            { x: rx + 92, y: 372 },
          ];

    const armStarts = [
      { x: rx - 58, y: octopus.y + 38 },
      { x: rx + 58, y: octopus.y + 38 },
      { x: rx - 32, y: octopus.y + 52 },
      { x: rx + 32, y: octopus.y + 52 },
    ];
    armStarts.forEach((st, i) => {
      const end = armEnds[i];
      drawInkCurve(
        dynGfx,
        [
          st,
          { x: (st.x + end.x) / 2 + (i % 2 === 0 ? -24 : 24), y: (st.y + end.y) / 2 },
          end,
        ],
        12,
        THEME_HEX.bubblegum
      );
      drawInkCurve(
        dynGfx,
        [
          st,
          { x: (st.x + end.x) / 2 + (i % 2 === 0 ? -24 : 24), y: (st.y + end.y) / 2 },
          end,
        ],
        3.5,
        THEME_HEX.ink
      );
    });

    // Contraption string connecting record spindle directly to the faucet valve handle!
    drawInkCurve(
      dynGfx,
      [
        { x: rx + 250, y: ry - 120 },
        { x: cx + 280, y: 270 + Math.sin(time * 0.008) * (phase === "scratch" ? 12 : 3) },
        { x: faucet.x - 44, y: faucet.y - 90 },
      ],
      LINE_WEIGHT.hairline,
      THEME_HEX.paper
    );

    // Spout nozzle world coordinates (matches s02_faucet SVG spout at bottom-left of image)
    const spoutX = faucet.x - 56;
    const spoutY = faucet.y + 82;

    // Subtle drip preview when idle/scratching so faucet is unmistakably a water tap!
    const previewDripY = spoutY + 18 + ((time * 0.22) % 180);
    dynGfx.fillStyle(THEME_HEX.aqua, 1);
    dynGfx.lineStyle(3.5, THEME_HEX.ink, 1);
    dynGfx.fillEllipse(spoutX, previewDripY, 14, 20);
    dynGfx.strokeEllipse(spoutX, previewDripY, 14, 20);

    // Loose second speed arcs when scratching!
    if (phase === "scratch") {
      drawSpeedArc(dynGfx, rx, ry, 232, -40, 25, THEME_HEX.paper);
      drawSpeedArc(dynGfx, rx, ry, 214, 140, 210, THEME_HEX.paper);
    }

    // Anti-gravity chaos! Water goes UP, LEFT, and RIGHT — never straight down!
    if (jetProgress > 0) {
      const wobble = Math.sin(time * 0.016) * 26;
      const streams: { pts: { x: number; y: number }[]; w: number }[] = [
        // Shooting UP to the ceiling
        {
          pts: [
            { x: spoutX, y: spoutY },
            { x: spoutX - 95 + wobble * 0.5, y: spoutY - 120 },
            { x: spoutX - 30 - wobble * 0.7, y: 12 },
          ],
          w: 36,
        },
        // Shooting wildly LEFT across the turntable
        {
          pts: [
            { x: spoutX, y: spoutY },
            { x: spoutX - 240, y: spoutY - 50 + wobble },
            { x: cx - 540, y: 185 - wobble * 0.8 },
          ],
          w: 32,
        },
        // Shooting wildly RIGHT off the screen
        {
          pts: [
            { x: spoutX, y: spoutY },
            { x: spoutX + 180, y: spoutY - 75 - wobble },
            { x: cx + 690, y: 110 + wobble * 0.6 },
          ],
          w: 30,
        },
      ];
      for (const s of streams) {
        drawInkCurve(dynGfx, s.pts, s.w + 14, THEME_HEX.ink);
        drawInkCurve(dynGfx, s.pts, s.w, THEME_HEX.aqua);
      }
      // Floating droplets drifting UPWARD (broken gravity!)
      for (let i = 0; i < 9; i++) {
        const dx = spoutX - 340 + i * 95 + Math.sin(time * 0.008 + i) * 22;
        const dy = spoutY + 20 - ((time * 0.24 + i * 68) % 360);
        dynGfx.fillStyle(THEME_HEX.aqua, 1);
        dynGfx.lineStyle(4, THEME_HEX.ink, 1);
        dynGfx.fillCircle(dx, dy, 10 + (i % 3) * 3);
        dynGfx.strokeCircle(dx, dy, 10 + (i % 3) * 3);
      }
    }
  };

  const destroy = (): void => {
    cleanupPtr?.();
    cleanupPtr = null;
    objs.forEach((o) => o.destroy());
    objs.length = 0;
  };

  return { station: 3, build, onEvent, onInput, update, destroy };
}
