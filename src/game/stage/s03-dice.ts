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
  moveWobble,
  registerBoilPair,
  subdividePoly,
  wobblyCirclePts,
  type BoilClock,
  type StationContext,
  type StationModule,
} from "../ink";

export async function preloadS03Assets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    // Anchor: paper-white die 300 across (faces 1-6 rendered cleanly via Graphics pips!)
    registerBoilPair(scene, "s03_die", 320, 320, (seed) =>
      inkShape(
        subdividePoly(
          [
            { x: 24, y: 24 },
            { x: 296, y: 24 },
            { x: 296, y: 296 },
            { x: 24, y: 296 },
          ],
          48,
          seed,
          4.2
        ),
        THEME.paper,
        { size: LINE_WEIGHT.main, seed }
      )
    ),
    // Pigeon in mail cap
    registerBoilPair(scene, "s03_pigeon", 160, 140, (seed) => {
      const body = inkShape(wobblyCirclePts(76, 86, 46, 32, 20, seed, 2.5), THEME.paper, {
        size: LINE_WEIGHT.main,
        seed,
      });
      const head = inkShape(wobblyCirclePts(110, 50, 26, 24, 16, seed + 1, 2), THEME.paper, {
        size: LINE_WEIGHT.main,
        seed: seed + 1,
      });
      const cap = inkShape(
        subdividePoly(
          [
            { x: 84, y: 34 },
            { x: 136, y: 34 },
            { x: 146, y: 42 },
            { x: 86, y: 42 },
          ],
          18,
          seed + 2,
          1.2
        ),
        THEME.ultramarine,
        { size: LINE_WEIGHT.inner, seed: seed + 2 }
      );
      const beak = inkShape(
        [
          { x: 132, y: 46 },
          { x: 154, y: 54 },
          { x: 132, y: 62 },
        ],
        THEME.sunflower,
        { size: LINE_WEIGHT.inner, seed: seed + 3 }
      );
      const wing = inkShape(
        wobblyCirclePts(68, 88, 28, 16, 14, seed + 4, 2),
        THEME.aqua,
        { size: LINE_WEIGHT.inner, seed: seed + 4 }
      );
      return `${body}${wing}${head}${cap}${beak}<circle cx="116" cy="48" r="4.5" fill="${THEME.ink}"/>`;
    }),
    // Bicycle pump for sizing
    registerBoilPair(scene, "s03_pump", 120, 220, (seed) => {
      const cyl = inkShape(
        subdividePoly(
          [
            { x: 38, y: 66 },
            { x: 82, y: 66 },
            { x: 82, y: 204 },
            { x: 38, y: 204 },
          ],
          26,
          seed,
          2
        ),
        THEME.sunflower,
        { size: LINE_WEIGHT.main, seed }
      );
      const handle =
        inkBrushPath(
          [
            { x: 60, y: 66 },
            { x: 60, y: 24 },
          ],
          { size: 9, color: THEME.ink, seed: seed + 1 }
        ) +
        inkBrushPath(
          [
            { x: 22, y: 24 },
            { x: 98, y: 24 },
          ],
          { size: 12, color: THEME.ink, seed: seed + 2 }
        );
      return `${handle}${cyl}`;
    }),
  ]);
}

export function createStation3Dice(boil: BoilClock): StationModule {
  let ctx!: StationContext;
  const objs: Phaser.GameObjects.GameObject[] = [];
  let dieGroup!: Phaser.GameObjects.Container;
  let pipGfx!: Phaser.GameObjects.Graphics;
  let wireGfx!: Phaser.GameObjects.Graphics;
  let pigeon!: Phaser.GameObjects.Image;
  let pump!: Phaser.GameObjects.Image;
  let person!: Phaser.GameObjects.Image;
  let shardsGfx!: Phaser.GameObjects.Graphics;
  let tapeRollBtn!: Phaser.GameObjects.Container;

  let currentRoll = 4;
  let busyRolling = false;
  let stringSnapped = false;
  let shattered = false;
  let shardState: { x: number; y: number; vx: number; vy: number; r: number }[] = [];

  const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    objs.push(o);
    return o;
  };

  const drawPips = (val: number) => {
    pipGfx.clear();
    pipGfx.fillStyle(THEME_HEX.ink, 1);
    const map: Record<number, [number, number][]> = {
      1: [[0, 0]],
      2: [[-56, -56], [56, 56]],
      3: [[-56, -56], [0, 0], [56, 56]],
      4: [[-56, -56], [56, -56], [-56, 56], [56, 56]],
      5: [[-56, -56], [56, -56], [0, 0], [-56, 56], [56, 56]],
      6: [[-56, -62], [56, -62], [-56, 0], [56, 0], [-56, 62], [56, 62]],
    };
    (map[val] ?? map[4]).forEach(([px, py]) => pipGfx.fillCircle(px, py, 20));
  };

  const build = (context: StationContext): void => {
    ctx = context;
    const { scene, centerX } = ctx;

    wireGfx = track(scene.add.graphics().setDepth(14));
    shardsGfx = track(scene.add.graphics().setDepth(38));

    // Anchor: 300px paper-white die hanging from hook
    dieGroup = track(
      scene.add
        .container(centerX - 30, 320)
        .setSize(300, 300)
        .setDepth(24)
        .setInteractive({ useHandCursor: true })
    );
    const dieImg = makeBoilImage(scene, 0, 0, "s03_die", boil);
    pipGfx = scene.add.graphics();
    dieGroup.add([dieImg, pipGfx]);
    drawPips(currentRoll);

    // Bicycle pump for sizing
    pump = track(makeBoilImage(scene, centerX - 420, STAGE.floorY - 105, "s03_pump", boil).setDepth(20));

    // Waiting person who turns into Gulp the glass on an even roll!
    person = track(makeBoilImage(scene, centerX - 280, STAGE.floorY - 144, "s01_person", boil).setDepth(32));

    // Pigeon in mail cap on perch at x = +400
    pigeon = track(makeBoilImage(scene, centerX + 400, 340, "s03_pigeon", boil).setDepth(28));

    // Sunflower tape roll rebuilds Gulp after odd shatter (reopens die!)
    tapeRollBtn = track(
      scene.add
        .container(centerX - 30, 625)
        .setSize(124, 124)
        .setDepth(44)
        .setVisible(false)
        .setInteractive({ useHandCursor: true })
    );
    const tg = scene.add.graphics();
    // Hard ink shadow
    tg.fillStyle(THEME_HEX.ink, 1);
    tg.fillCircle(5, 5, 48);
    // Sunflower circle with thick ink ring
    tg.fillStyle(THEME_HEX.sunflower, 1);
    tg.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    tg.fillCircle(0, 0, 48);
    tg.strokeCircle(0, 0, 48);
    // Hand-drawn replay arc arrow inside circle
    tg.lineStyle(8, THEME_HEX.ink, 1);
    tg.beginPath();
    tg.arc(0, 0, 22, -Math.PI * 0.8, Math.PI * 0.68, false);
    tg.strokePath();
    tg.fillStyle(THEME_HEX.ink, 1);
    tg.fillTriangle(-24, -12, -8, -26, -6, -4);
    tapeRollBtn.add(tg);
    tapeRollBtn.on("pointerdown", () => {
      onInput("rebuild");
    });

    dieGroup.on("pointerdown", () => {
      if (ctx.onStationActive && !ctx.onStationActive()) return;
      if (busyRolling) return;
      busyRolling = true;
      stringSnapped = true;
      ctx.markInteraction();
      soundEngine.unlock();
      soundEngine.playDiceThrow();
      if (ctx.previewMode) {
        animateBounce(Math.random() < 0.5 ? 6 : 3);
        return;
      }
      void ctx.postAction({
        name: "water/dice.thrown",
        data: { sessionId: ctx.sessionId },
      });
    });

    ctx.setTouchTarget({ x: centerX - 30, y: 320 });
    ctx.setInstruction?.("Roll the dice to pick your glass!");
    ctx.getGulp().setShattered(false);
    ctx.getGulp().container.setVisible(false);
  };

  const animateBounce = (finalRoll: number, onDone?: () => void) => {
    const { scene, centerX } = ctx;
    currentRoll = finalRoll;
    let steps = 0;
    const tick = scene.time.addEvent({
      delay: 75,
      repeat: 5,
      callback: () => {
        steps++;
        drawPips(steps === 6 ? finalRoll : ((steps * 2 + 1) % 6) + 1);
        dieGroup.angle += 55;
      },
    });
    moveLaunch(scene, dieGroup, centerX - 30, 470, 95, 480, () => {
      tick.remove(false);
      dieGroup.angle = 0;
      drawPips(finalRoll);
      onDone?.();
    });
  };

  const shatterGulp = () => {
    shattered = true;
    person.setVisible(false);
    ctx.getGulp().setShattered(true);
    const gx = ctx.centerX - 280;
    const gy = STAGE.floorY - 110;
    shardState = Array.from({ length: 12 }, (_, i) => ({
      x: gx + (i % 4) * 16 - 24,
      y: gy + Math.floor(i / 4) * 16,
      vx: Phaser.Math.FloatBetween(-220, 260),
      vy: Phaser.Math.FloatBetween(-420, -140),
      r: Phaser.Math.FloatBetween(0, Math.PI * 2),
    }));
    soundEngine.playGlassShatter();
    ctx.playHit(gx, gy, 24);
    moveLaunch(ctx.scene, pigeon, gx + 40, STAGE.floorY - 80, 180, 520, () => {
      soundEngine.playPigeonCoo();
      tapeRollBtn.setVisible(true);
      ctx.setTouchTarget({ x: ctx.centerX - 30, y: 625 });
      ctx.setInstruction?.("Odd roll! Tap here to roll again!");
      moveLaunch(ctx.scene, pigeon, ctx.centerX + 400, 340, 150, 520);
    });
  };

  const onEvent = (ev: StreamEvent): void => {
    if (ev.type === "dice:landed") {
      animateBounce(ev.roll, () => {
        busyRolling = false;
        // Transform person into Gulp the glass (sized S / M / L)!
        person.setVisible(false);
        const sizeScale = ev.size === "S" ? 0.78 : ev.size === "M" ? 1 : 1.24;
        ctx.getGulp().setShattered(false);
        ctx.getGulp().container.setVisible(true);
        ctx.getGulp().setInverted(false);
        ctx.getGulp().setDirty(false);
        ctx.getGulp().setSizeScale(sizeScale);
        ctx.getGulp().setFace("triumphant");
        moveWobble(ctx.scene, pump, 14);
        soundEngine.playGulpGrow();
        ctx.setInstruction?.(`Size ${ev.size} glass unlocked!`);
        ctx.playHit(ctx.centerX - 280, STAGE.floorY - 120, 22);
        if (!ctx.previewMode) {
          ctx.scene.time.delayedCall(750, () => {
            ctx.setInstruction?.(null);
            ctx.advanceToStation(3);
          });
        }
      });
    } else if (ev.type === "dice:pigeon") {
      animateBounce(ev.roll, () => {
        busyRolling = false;
        shatterGulp();
      });
    }
  };

  const onInput = (kind: string): void => {
    if (kind === "even") {
      stringSnapped = true;
      onEvent({ type: "dice:landed", roll: 6, size: "L" });
    } else if (kind === "odd") {
      stringSnapped = true;
      onEvent({ type: "dice:pigeon", roll: 3 });
    } else if (kind === "rebuild" || kind === "reset") {
      busyRolling = false;
      shattered = false;
      stringSnapped = false;
      shardState = [];
      shardsGfx.clear();
      tapeRollBtn.setVisible(false);
      dieGroup.setPosition(ctx.centerX - 30, 320).setAngle(0);
      pigeon.setPosition(ctx.centerX + 400, 340);
      person.setVisible(true);
      ctx.getGulp().setShattered(false);
      ctx.getGulp().container.setVisible(false);
      ctx.getGulp().setSizeScale(1);
      ctx.getGulp().setFace("grin");
      ctx.setTouchTarget({ x: ctx.centerX - 30, y: 320 });
      ctx.setInstruction?.("Roll the dice to pick your glass!");
    }
  };

  const update = (time: number, delta: number): void => {
    const dt = delta / 1000;
    const cx = ctx.centerX;

    // Idle #1: die swings like pendulum before snap
    if (!stringSnapped) {
      dieGroup.angle = Math.sin(time * 0.0022) * 10;
      dieGroup.x = cx - 30 + Math.sin(time * 0.0022) * 28;
    }
    // Idle #2: pigeon bobs on perch, person hops gently
    pigeon.angle = Math.sin(time * 0.003) * 4;
    if (person.visible) {
      person.y = STAGE.floorY - 144 + Math.abs(Math.sin(time * 0.0036)) * -6;
    }
    // Idle #3: pump breathes gently
    pump.scaleY = 0.5 + Math.sin(time * 0.0025) * 0.025;

    wireGfx.clear();
    // Perch for pigeon
    drawInkCurve(
      wireGfx,
      [
        { x: cx + 310, y: 392 },
        { x: cx + 520, y: 392 },
      ],
      LINE_WEIGHT.main,
      THEME_HEX.ink
    );
    // Coiled ink spring under seesaw
    const springPts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 10; i++) {
      springPts.push({
        x: cx - 30 + (i % 2 === 0 ? -36 : 36),
        y: STAGE.floorY - 12 - i * 10,
      });
    }
    drawInkCurve(wireGfx, springPts, LINE_WEIGHT.inner, THEME_HEX.ink);

    // Hanging wire
    if (!stringSnapped) {
      drawInkCurve(
        wireGfx,
        [
          { x: cx - 30, y: 0 },
          { x: dieGroup.x, y: dieGroup.y - 140 },
        ],
        LINE_WEIGHT.hairline,
        THEME_HEX.ink
      );
    }

    // 12 outlined glass shards + rolling eyes on floor!
    if (shattered) {
      shardsGfx.clear();
      shardState.forEach((s) => {
        s.vy += 980 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.y > STAGE.floorY - 14) {
          s.y = STAGE.floorY - 14;
          s.vy *= -0.35;
          s.vx *= 0.72;
        }
        shardsGfx.fillStyle(THEME_HEX.paper, 1);
        shardsGfx.lineStyle(5, THEME_HEX.ink, 1);
        shardsGfx.fillTriangle(s.x - 14, s.y + 8, s.x + 4, s.y - 14, s.x + 16, s.y + 10);
        shardsGfx.strokeTriangle(s.x - 14, s.y + 8, s.x + 4, s.y - 14, s.x + 16, s.y + 10);
      });
      // Rolling eyes on floor
      [-26, 26].forEach((ox) => {
        shardsGfx.fillStyle(THEME_HEX.paper, 1);
        shardsGfx.lineStyle(4, THEME_HEX.ink, 1);
        shardsGfx.fillCircle(cx - 280 + ox, STAGE.floorY - 12, 12);
        shardsGfx.strokeCircle(cx - 280 + ox, STAGE.floorY - 12, 12);
        shardsGfx.fillStyle(THEME_HEX.ink, 1);
        shardsGfx.fillCircle(cx - 280 + ox + Math.sin(time * 0.01) * 4, STAGE.floorY - 12, 4);
      });
    }
  };

  const destroy = (): void => {
    objs.forEach((o) => o.destroy());
    objs.length = 0;
  };

  return { station: 2, build, onEvent, onInput, update, destroy };
}
