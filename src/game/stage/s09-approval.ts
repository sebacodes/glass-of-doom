import Phaser from "phaser";
import { soundEngine } from "../../audio/soundEngine";
import type { StreamEvent } from "../../inngest/bus";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../../theme";
import {
  drawGloveSvg,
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

export async function preloadS09Assets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    // Anchor: giant gloved hand holding kelly rubber stamp
    registerBoilPair(scene, "s09_stamp_ok", 220, 260, (seed) => {
      const glove = drawGloveSvg(110, 74, 2.1, THEME.paper, 0, seed);
      const handle = inkShape(
        subdividePoly(
          [
            { x: 92, y: 96 },
            { x: 128, y: 96 },
            { x: 136, y: 184 },
            { x: 84, y: 184 },
          ],
          26,
          seed + 1,
          2
        ),
        THEME.ink,
        { size: 0 }
      );
      const pad = inkShape(
        subdividePoly(
          [
            { x: 26, y: 182 },
            { x: 194, y: 182 },
            { x: 194, y: 232 },
            { x: 26, y: 232 },
          ],
          28,
          seed + 2,
          2.6
        ),
        THEME.kelly,
        { size: LINE_WEIGHT.main, seed: seed + 2 }
      );
      const check = inkBrushPath(
        [
          { x: 82, y: 206 },
          { x: 102, y: 222 },
          { x: 138, y: 192 },
        ],
        { size: 9, color: THEME.ink, seed: seed + 3, wobble: 0.8 }
      );
      return `${handle}${glove}${pad}${check}`;
    }),
    // Anchor: giant gloved hand holding tomato rubber stamp
    registerBoilPair(scene, "s09_stamp_no", 220, 260, (seed) => {
      const glove = drawGloveSvg(110, 74, 2.1, THEME.paper, 0, seed + 5);
      const handle = inkShape(
        subdividePoly(
          [
            { x: 92, y: 96 },
            { x: 128, y: 96 },
            { x: 136, y: 184 },
            { x: 84, y: 184 },
          ],
          26,
          seed + 6,
          2
        ),
        THEME.ink,
        { size: 0 }
      );
      const pad = inkShape(
        subdividePoly(
          [
            { x: 26, y: 182 },
            { x: 194, y: 182 },
            { x: 194, y: 232 },
            { x: 26, y: 232 },
          ],
          28,
          seed + 7,
          2.6
        ),
        THEME.tomato,
        { size: LINE_WEIGHT.main, seed: seed + 7 }
      );
      const cross =
        inkBrushPath(
          [
            { x: 90, y: 192 },
            { x: 130, y: 222 },
          ],
          { size: 9, color: THEME.paper, seed: seed + 8, wobble: 0.8 }
        ) +
        inkBrushPath(
          [
            { x: 130, y: 192 },
            { x: 90, y: 222 },
          ],
          { size: 9, color: THEME.paper, seed: seed + 9, wobble: 0.8 }
        );
      return `${handle}${glove}${pad}${cross}`;
    }),
    // Goose guard with tiny helmet
    registerBoilPair(scene, "s09_goose", 160, 240, (seed) => {
      const legs =
        inkBrushPath([{ x: 64, y: 182 }, { x: 64, y: 230 }], { size: 7, color: THEME.sunflower, seed }) +
        inkBrushPath([{ x: 96, y: 182 }, { x: 96, y: 230 }], { size: 7, color: THEME.sunflower, seed: seed + 1 });
      const body = inkShape(wobblyCirclePts(80, 152, 46, 36, 20, seed + 2, 2.5), THEME.paper, {
        size: LINE_WEIGHT.main,
        seed: seed + 2,
      });
      const neck = inkBrushPath(
        [
          { x: 96, y: 126 },
          { x: 102, y: 66 },
        ],
        { size: 28, color: THEME.paper, seed: seed + 3, thinning: 0.05 }
      );
      const neckLine =
        inkBrushPath(
          [
            { x: 84, y: 126 },
            { x: 90, y: 66 },
          ],
          { size: 6, color: THEME.ink, seed: seed + 4 }
        ) +
        inkBrushPath(
          [
            { x: 108, y: 126 },
            { x: 114, y: 66 },
          ],
          { size: 6, color: THEME.ink, seed: seed + 5 }
        );
      const head = inkShape(wobblyCirclePts(104, 58, 22, 20, 14, seed + 6, 1.5), THEME.paper, {
        size: LINE_WEIGHT.main,
        seed: seed + 6,
      });
      const beak = inkShape(
        [
          { x: 122, y: 54 },
          { x: 152, y: 62 },
          { x: 122, y: 68 },
        ],
        THEME.sunflower,
        { size: LINE_WEIGHT.inner, seed: seed + 7 }
      );
      // Tiny helmet!
      const helmet = inkShape(wobblyCirclePts(102, 38, 20, 12, 14, seed + 8, 1.2), THEME.kelly, {
        size: LINE_WEIGHT.inner,
        seed: seed + 8,
      });
      return `${legs}${body}${neck}${neckLine}${head}${beak}${helmet}<circle cx="110" cy="54" r="4" fill="${THEME.ink}"/>`;
    }),
  ]);
}

export function createStation9Approval(boil: BoilClock): StationModule {
  let ctx!: StationContext;
  const objs: Phaser.GameObjects.GameObject[] = [];
  let stampOk!: Phaser.GameObjects.Image;
  let stampNo!: Phaser.GameObjects.Image;
  let goose!: Phaser.GameObjects.Image;
  let drawbridge!: Phaser.GameObjects.Graphics;
  let waterGfx!: Phaser.GameObjects.Graphics;
  let cloneButtons: Phaser.GameObjects.Container[] = [];

  let bridgeAngle = -52;
  let clones: { glassId: string; cloneIndex: number; settled?: boolean; ready?: boolean }[] = [];
  let selectedIdx = 0;
  let hourglassSpin = 0;

  const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    objs.push(o);
    return o;
  };

  const refreshCloneTabs = () => {
    cloneButtons.forEach((b) => b.destroy());
    cloneButtons = [];
    if (clones.length <= 1) return;
    clones.forEach((c, idx) => {
      const btn = ctx.scene.add
        .container(ctx.centerX - 80 + idx * 80, 120)
        .setSize(60, 60)
        .setDepth(35)
        .setInteractive({ useHandCursor: true });
      const bg = ctx.scene.add.graphics();
      const fill = c.settled
        ? THEME_HEX.ink
        : idx === selectedIdx
        ? THEME_HEX.sunflower
        : THEME_HEX.paper;
      bg.fillStyle(fill, 1);
      bg.lineStyle(LINE_WEIGHT.inner, THEME_HEX.ink, 1);
      bg.fillCircle(0, 0, 26);
      bg.strokeCircle(0, 0, 26);
      const t = ctx.scene.add
        .text(0, 1, `${idx + 1}`, {
          fontFamily: '"Gochi Hand", cursive, sans-serif',
          fontSize: "28px",
          color: c.settled ? THEME.paper : THEME.ink,
        })
        .setOrigin(0.5);
      btn.add([bg, t]);
      btn.on("pointerdown", () => {
        selectedIdx = idx;
        refreshCloneTabs();
      });
      cloneButtons.push(btn);
    });
  };

  const build = (context: StationContext): void => {
    ctx = context;
    const { scene, centerX } = ctx;

    waterGfx = track(scene.add.graphics().setDepth(14));
    drawbridge = track(scene.add.graphics().setDepth(18));

    // Anchor: TWO enormous gloved hands holding rubber stamps!
    stampOk = track(
      makeBoilImage(scene, centerX - 185, 290, "s09_stamp_ok", boil)
        .setDepth(26)
        .setInteractive({ useHandCursor: true })
    );
    stampNo = track(
      makeBoilImage(scene, centerX + 185, 290, "s09_stamp_no", boil)
        .setDepth(26)
        .setInteractive({ useHandCursor: true })
    );

    // Goose guard with tiny helmet
    goose = track(makeBoilImage(scene, centerX + 410, STAGE.floorY - 115, "s09_goose", boil).setDepth(22));

    const decide = (approved: boolean) => {
      if (ctx.onStationActive && !ctx.onStationActive()) return;
      const target = clones[selectedIdx] ?? { glassId: ctx.glassId, cloneIndex: 0, ready: true };
      if (!ctx.previewMode && clones.length > 0 && !target.ready) return;
      ctx.markInteraction();
      soundEngine.unlock();
      soundEngine.playStamp(approved);
      const hand = approved ? stampOk : stampNo;
      scene.tweens.add({
        targets: hand,
        y: 440,
        duration: 140,
        ease: "Quad.easeIn",
        yoyo: true,
      });
      if (ctx.previewMode) {
        onEvent({ type: "approval:decided", glassId: target.glassId, approved });
        return;
      }
      void ctx.postAction({
        name: "water/approval.decided",
        data: { sessionId: ctx.sessionId, glassId: target.glassId, approved },
      });
    };

    stampOk.on("pointerdown", () => decide(true));
    stampNo.on("pointerdown", () => decide(false));

    ctx.setTouchTarget({ x: centerX - 185, y: 290 });
  };

  const onEvent = (ev: StreamEvent): void => {
    if (ev.type === "lottery:spun") {
      clones = ev.clones.map((c) => ({ ...c, settled: false, ready: false }));
      selectedIdx = 0;
      refreshCloneTabs();
    } else if (ev.type === "approval:waiting") {
      const c = clones.find((item) => item.glassId === ev.glassId);
      if (c) c.ready = true;
      refreshCloneTabs();
    } else if (ev.type === "approval:decided") {
      const c = clones.find((item) => item.glassId === ev.glassId);
      if (c) c.settled = true;
      if (ev.approved) {
        const bridgeTween = { a: bridgeAngle };
        ctx.scene.tweens.add({
          targets: bridgeTween,
          a: 0,
          duration: 380,
          ease: "Bounce.easeOut",
          onUpdate: () => {
            bridgeAngle = bridgeTween.a;
          },
        });
        ctx.getGulp().setFace("triumphant");
        ctx.playHit(ctx.centerX - 60, STAGE.floorY - 90, 26);
        if (!ctx.previewMode) {
          ctx.scene.time.delayedCall(620, () => ctx.advanceToStation(10));
        }
      } else {
        moveWobble(ctx.scene, goose, 12);
        ctx.getGulp().setFace("dizzy");
        ctx.playHit(ctx.centerX + 60, STAGE.floorY - 40, 18);
        const nextIdx = clones.findIndex((item) => !item.settled);
        if (nextIdx >= 0) {
          selectedIdx = nextIdx;
          refreshCloneTabs();
        }
      }
      refreshCloneTabs();
    }
  };

  const onInput = (kind: string): void => {
    if (kind === "approve") {
      onEvent({ type: "approval:decided", glassId: ctx.glassId, approved: true });
    } else if (kind === "reject") {
      onEvent({ type: "approval:decided", glassId: ctx.glassId, approved: false });
    } else if (kind === "reset") {
      bridgeAngle = -52;
      clones = [];
      refreshCloneTabs();
      ctx.getGulp().setFace("grin");
    }
  };

  const update = (time: number, delta: number): void => {
    const dt = delta / 1000;
    const cx = ctx.centerX;
    hourglassSpin += dt * 1.4;

    // Idle #1: stamps hover out of phase
    stampOk.y = Math.max(stampOk.y, 286 + Math.sin(time * 0.0026) * 8);
    stampNo.y = Math.max(stampNo.y, 286 + Math.sin(time * 0.0026 + 2) * 8);
    // Idle #2: goose stares and bobs
    goose.angle = Math.sin(time * 0.0022) * 3;

    // Idle #3: circling shark fins in aqua moat under plank drawbridge!
    waterGfx.clear();
    const moatL = cx - 260;
    const moatW = 520;
    waterGfx.fillStyle(THEME_HEX.aqua, 1);
    waterGfx.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    waterGfx.fillRect(moatL, STAGE.floorY - 58, moatW, 66);
    waterGfx.strokeRect(moatL, STAGE.floorY - 58, moatW, 66);
    [0, 1].forEach((f) => {
      const fx = moatL + 110 + ((time * 0.08 + f * 220) % 300);
      waterGfx.fillStyle(THEME_HEX.ink, 1);
      waterGfx.fillTriangle(fx - 16, STAGE.floorY - 58, fx + 4, STAGE.floorY - 102, fx + 22, STAGE.floorY - 58);
    });

    // Hourglass icon beside stamps
    const hx = cx;
    const hy = 205;
    const hAngle = Math.floor(hourglassSpin) % 2 === 0 ? 0 : Math.PI;
    waterGfx.fillStyle(THEME_HEX.sunflower, 1);
    waterGfx.lineStyle(LINE_WEIGHT.inner, THEME_HEX.ink, 1);
    const dy = hAngle === 0 ? 22 : -22;
    waterGfx.fillTriangle(hx - 18, hy - dy, hx + 18, hy - dy, hx, hy);
    waterGfx.fillTriangle(hx - 18, hy + dy, hx + 18, hy + dy, hx, hy);
    waterGfx.strokeTriangle(hx - 18, hy - dy, hx + 18, hy - dy, hx, hy);
    waterGfx.strokeTriangle(hx - 18, hy + dy, hx + 18, hy + dy, hx, hy);

    // Plank drawbridge + pulley hairline!
    drawbridge.clear();
    const hingeX = cx - 260;
    const hingeY = STAGE.floorY - 62;
    const rad = Phaser.Math.DegToRad(bridgeAngle);
    const tipX = hingeX + Math.cos(rad) * 320;
    const tipY = hingeY + Math.sin(rad) * 320;
    drawInkCurve(
      drawbridge,
      [
        { x: hingeX + 40, y: 0 },
        { x: tipX - 18, y: tipY },
      ],
      LINE_WEIGHT.hairline,
      THEME_HEX.ink
    );
    drawInkCurve(
      drawbridge,
      [
        { x: hingeX, y: hingeY },
        { x: tipX, y: tipY },
      ],
      28,
      THEME_HEX.ink
    );
    drawInkCurve(
      drawbridge,
      [
        { x: hingeX, y: hingeY },
        { x: tipX, y: tipY },
      ],
      16,
      THEME_HEX.sunflower
    );
  };

  const destroy = (): void => {
    cloneButtons.forEach((b) => b.destroy());
    cloneButtons = [];
    objs.forEach((o) => o.destroy());
    objs.length = 0;
  };

  return { station: 9, build, onEvent, onInput, update, destroy };
}
