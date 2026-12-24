import Phaser from "phaser";
import type { FlavorName } from "../sim/primitives";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../theme";
import {
  drawGloveSvg,
  inkBrushPath,
  inkShape,
  registerBoilPair,
  subdividePoly,
  wobblyCirclePts,
  type BoilClock,
} from "./ink";

export type GulpFace = "grin" | "gasp" | "strain" | "dizzy" | "asleep" | "triumphant";

/**
 * Generates Gulp's paper-white body, rubber-hose limbs, sunflower 4-finger gloves,
 * and kelly sneakers (~300px tall!) as hand-inked SVG paths.
 */
function buildGulpShellSvg(seed: number, armsUp: boolean): string {
  const glassCorners = [
    { x: 58, y: 40 },
    { x: 182, y: 40 },
    { x: 162, y: 224 },
    { x: 78, y: 224 },
  ];
  const glassPts = subdividePoly(glassCorners, 34, seed, 2.6);

  // Rubber-hose legs
  const leftLeg = inkBrushPath(
    [
      { x: 96, y: 222 },
      { x: 88, y: 256 },
      { x: 92, y: 278 },
    ],
    { size: 11, color: THEME.ink, seed: seed + 1, wobble: 1.4, thinning: 0.25 }
  );
  const rightLeg = inkBrushPath(
    [
      { x: 144, y: 222 },
      { x: 152, y: 256 },
      { x: 148, y: 278 },
    ],
    { size: 11, color: THEME.ink, seed: seed + 2, wobble: 1.4, thinning: 0.25 }
  );

  // Kelly sneakers
  const leftShoe = inkShape(
    subdividePoly(
      [
        { x: 58, y: 274 },
        { x: 102, y: 270 },
        { x: 104, y: 294 },
        { x: 54, y: 294 },
      ],
      22,
      seed + 3,
      1.6
    ),
    THEME.kelly,
    { size: LINE_WEIGHT.inner + 1, seed: seed + 3 }
  );
  const rightShoe = inkShape(
    subdividePoly(
      [
        { x: 138, y: 270 },
        { x: 184, y: 274 },
        { x: 186, y: 294 },
        { x: 136, y: 294 },
      ],
      22,
      seed + 4,
      1.6
    ),
    THEME.kelly,
    { size: LINE_WEIGHT.inner + 1, seed: seed + 4 }
  );

  // Rubber-hose arms + sunflower four-finger gloves
  const leftArmPts = armsUp
    ? [
        { x: 68, y: 122 },
        { x: 38, y: 88 },
        { x: 26, y: 50 },
      ]
    : [
        { x: 68, y: 124 },
        { x: 36, y: 144 },
        { x: 24, y: 170 },
      ];
  const rightArmPts = armsUp
    ? [
        { x: 172, y: 122 },
        { x: 202, y: 88 },
        { x: 214, y: 50 },
      ]
    : [
        { x: 172, y: 124 },
        { x: 204, y: 144 },
        { x: 216, y: 170 },
      ];

  const leftArm = inkBrushPath(leftArmPts, {
    size: 10,
    color: THEME.ink,
    seed: seed + 5,
    wobble: 1.5,
    thinning: 0.25,
  });
  const rightArm = inkBrushPath(rightArmPts, {
    size: 10,
    color: THEME.ink,
    seed: seed + 6,
    wobble: 1.5,
    thinning: 0.25,
  });

  const leftGlove = armsUp
    ? drawGloveSvg(26, 44, 0.85, THEME.sunflower, -22, seed + 7)
    : drawGloveSvg(24, 174, 0.85, THEME.sunflower, -140, seed + 7);
  const rightGlove = armsUp
    ? drawGloveSvg(214, 44, 0.85, THEME.sunflower, 22, seed + 8)
    : drawGloveSvg(216, 174, 0.85, THEME.sunflower, 140, seed + 8);

  // Paper-white tapered glass body
  const body = inkShape(glassPts, THEME.paper, {
    size: LINE_WEIGHT.main,
    seed: seed + 9,
    wobble: 1.6,
  });

  // Rim ellipse at top (no fill shade, crisp paper + aqua opening)
  const rimPts = wobblyCirclePts(120, 42, 63, 14, 24, seed + 10, 2);
  const rim = inkShape(rimPts, THEME.paper, {
    size: LINE_WEIGHT.main,
    seed: seed + 10,
    wobble: 1.1,
  });

  // Few editorial ink ticks along the glass side
  const ticks = `
    <path d="M 74 72 L 82 70 M 76 84 L 84 82 M 78 96 L 85 95"
      fill="none" stroke="${THEME.ink}" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M 68 286 L 82 286 M 156 286 L 170 286"
      fill="none" stroke="${THEME.ink}" stroke-width="3" stroke-linecap="round"/>
  `;

  return `${leftLeg}${rightLeg}${leftShoe}${rightShoe}${leftArm}${rightArm}${leftGlove}${rightGlove}${body}${rim}${ticks}`;
}

export async function preloadGulpTextures(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    registerBoilPair(scene, "gulp_shell", 240, 310, (s) => buildGulpShellSvg(s, false)),
    registerBoilPair(scene, "gulp_arms_up", 240, 310, (s) => buildGulpShellSvg(s, true)),
  ]);
}

export interface LoudInkGulp {
  container: Phaser.GameObjects.Container;
  setFace(face: GulpFace): void;
  setSizeScale(scale: number): void;
  setInverted(inv: boolean): void;
  setDirty(dirty: boolean): void;
  setFlavor(flavor: FlavorName | null): void;
  setArmsUp(up: boolean): void;
  setShattered(shattered: boolean): void;
  moveTo(x: number, feetY?: number, immediate?: boolean): void;
  update(time: number, delta: number): void;
}

/**
 * The ONE AND ONLY Gulp hero (~300px tall), anchored at his feet on y = 720.
 * Features flat sloshing water reactive to horizontal velocity, six expressive faces,
 * line boil at 6fps, and rubber-hose limbs.
 */
export function createLoudInkGulp(
  scene: Phaser.Scene,
  boil: BoilClock,
  startX: number,
  feetY: number = STAGE.floorY
): LoudInkGulp {
  // Container origin is at feet center (x, y=feetY) so Gulp scales/squashes cleanly on the floor line.
  const container = scene.add.container(startX, feetY).setDepth(40);
  const shell = scene.add.image(0, -155, "gulp_shell_a").setScale(0.5);
  boil.track(shell, "gulp_shell_a", "gulp_shell_b");

  // Dynamic water drawn flat inside glass outline each frame, sloshing opposite movement!
  const waterGfx = scene.add.graphics();
  // Dynamic face (tall oval eyes, wide elastic mouth)
  const faceGfx = scene.add.graphics();
  // Flavor garnish (lemon wedge or pickle spear)
  const garnishGfx = scene.add.graphics();
  // Rim stroke redrawn lightly above water so top edge looks crisp
  const rimOverlay = scene.add.graphics();

  container.add([shell, waterGfx, rimOverlay, faceGfx, garnishGfx]);

  let face: GulpFace = "grin";
  let sizeScale = 1;
  let inverted = false;
  let dirty = false;
  let flavor: FlavorName | null = null;
  let armsUp = false;
  let shattered = false;
  let prevX = startX;
  let sloshTilt = 0;
  let blinkTimer = 2600;
  let isBlinking = false;

  const drawFace = () => {
    faceGfx.clear();
    if (shattered) return;
    const eyeY = -205;
    const leftX = -21;
    const rightX = 21;

    if (face === "asleep" || (isBlinking && face === "grin")) {
      faceGfx.lineStyle(5, THEME_HEX.ink, 1);
      faceGfx.beginPath();
      faceGfx.arc(leftX, eyeY + 4, 10, 0.2, Math.PI - 0.2, false);
      faceGfx.strokePath();
      faceGfx.beginPath();
      faceGfx.arc(rightX, eyeY + 4, 10, 0.2, Math.PI - 0.2, false);
      faceGfx.strokePath();
    } else if (face === "dizzy") {
      faceGfx.lineStyle(5, THEME_HEX.ink, 1);
      [leftX, rightX].forEach((ex) => {
        faceGfx.lineBetween(ex - 9, eyeY - 9, ex + 9, eyeY + 9);
        faceGfx.lineBetween(ex + 9, eyeY - 9, ex - 9, eyeY + 9);
      });
    } else {
      // Tall oval eyes!
      [leftX, rightX].forEach((ex) => {
        faceGfx.fillStyle(THEME_HEX.paper, 1);
        faceGfx.lineStyle(5, THEME_HEX.ink, 1);
        faceGfx.fillEllipse(ex, eyeY, 20, face === "gasp" ? 36 : 30);
        faceGfx.strokeEllipse(ex, eyeY, 20, face === "gasp" ? 36 : 30);
        faceGfx.fillStyle(THEME_HEX.ink, 1);
        const pupilOffset = face === "strain" ? 3 : 0;
        faceGfx.fillEllipse(ex + 2, eyeY + pupilOffset, 8, face === "gasp" ? 10 : 14);
      });
      if (face === "strain") {
        faceGfx.lineStyle(5, THEME_HEX.ink, 1);
        faceGfx.lineBetween(leftX - 12, eyeY - 22, leftX + 12, eyeY - 12);
        faceGfx.lineBetween(rightX + 12, eyeY - 22, rightX - 12, eyeY - 12);
      }
    }

    // Wide elastic mouth
    const mouthY = -156;
    if (face === "grin") {
      faceGfx.fillStyle(THEME_HEX.ink, 1);
      faceGfx.beginPath();
      faceGfx.arc(0, mouthY - 4, 24, 0, Math.PI, false);
      faceGfx.closePath();
      faceGfx.fillPath();
      faceGfx.fillStyle(THEME_HEX.tomato, 1);
      faceGfx.fillEllipse(0, mouthY + 12, 20, 10);
    } else if (face === "gasp") {
      faceGfx.fillStyle(THEME_HEX.ink, 1);
      faceGfx.fillEllipse(0, mouthY + 4, 22, 32);
    } else if (face === "strain") {
      faceGfx.lineStyle(5, THEME_HEX.ink, 1);
      faceGfx.beginPath();
      faceGfx.moveTo(-22, mouthY + 4);
      faceGfx.lineTo(-10, mouthY - 4);
      faceGfx.lineTo(0, mouthY + 6);
      faceGfx.lineTo(10, mouthY - 4);
      faceGfx.lineTo(22, mouthY + 4);
      faceGfx.strokePath();
    } else if (face === "dizzy") {
      faceGfx.lineStyle(5, THEME_HEX.ink, 1);
      faceGfx.strokeCircle(0, mouthY + 4, 10);
    } else if (face === "asleep") {
      faceGfx.fillStyle(THEME_HEX.ink, 1);
      faceGfx.fillCircle(0, mouthY + 6, 8);
    } else if (face === "triumphant") {
      faceGfx.fillStyle(THEME_HEX.paper, 1);
      faceGfx.lineStyle(5, THEME_HEX.ink, 1);
      faceGfx.beginPath();
      faceGfx.arc(0, mouthY - 8, 30, 0, Math.PI, false);
      faceGfx.closePath();
      faceGfx.fillPath();
      faceGfx.strokePath();
      faceGfx.lineStyle(4, THEME_HEX.ink, 1);
      faceGfx.lineBetween(-26, mouthY + 4, 26, mouthY + 4);
    }
  };

  const drawGarnish = () => {
    garnishGfx.clear();
    if (shattered || !flavor) return;
    if (flavor === "lemon") {
      garnishGfx.fillStyle(THEME_HEX.sunflower, 1);
      garnishGfx.lineStyle(6, THEME_HEX.ink, 1);
      garnishGfx.fillCircle(52, -268, 22);
      garnishGfx.strokeCircle(52, -268, 22);
      garnishGfx.lineStyle(3, THEME_HEX.ink, 1);
      garnishGfx.lineBetween(36, -268, 68, -268);
      garnishGfx.lineBetween(52, -284, 52, -252);
    } else if (flavor === "pickle") {
      garnishGfx.fillStyle(THEME_HEX.kelly, 1);
      garnishGfx.lineStyle(6, THEME_HEX.ink, 1);
      garnishGfx.fillEllipse(44, -278, 22, 52);
      garnishGfx.strokeEllipse(44, -278, 22, 52);
    }
  };

  const applyScale = () => {
    const sy = inverted ? -sizeScale : sizeScale;
    const yOff = inverted ? -300 * sizeScale : 0;
    container.setScale(sizeScale, sy);
    container.y = feetY + yOff;
  };

  const setArmsUp = (up: boolean) => {
    if (armsUp === up) return;
    armsUp = up;
    const prefix = up ? "gulp_arms_up" : "gulp_shell";
    boil.setEnabled(shell, false);
    shell.setTexture(`${prefix}_a`);
    boil.track(shell, `${prefix}_a`, `${prefix}_b`);
  };

  return {
    container,
    setFace(f) {
      face = f;
      drawFace();
    },
    setSizeScale(scale) {
      sizeScale = scale;
      applyScale();
    },
    setInverted(inv) {
      inverted = inv;
      applyScale();
    },
    setDirty(d) {
      dirty = d;
    },
    setFlavor(f) {
      flavor = f;
      drawGarnish();
    },
    setArmsUp,
    setShattered(s) {
      shattered = s;
      container.setVisible(!s);
    },
    moveTo(x, nextFeetY = STAGE.floorY, immediate = false) {
      scene.tweens.killTweensOf(container);
      const yOff = inverted ? -300 * sizeScale : 0;
      if (immediate) {
        container.setPosition(x, nextFeetY + yOff);
        prevX = x;
      } else {
        scene.tweens.add({
          targets: container,
          x,
          y: nextFeetY + yOff,
          duration: 580,
          ease: "Back.easeOut",
        });
      }
    },
    update(time, delta) {
      if (shattered || !container.visible) return;

      // Blink timer
      blinkTimer -= delta;
      if (blinkTimer <= 0) {
        isBlinking = !isBlinking;
        blinkTimer = isBlinking ? 140 : 2400 + Math.random() * 1400;
        drawFace();
      }

      // Compute velocity so flat water sloshes AGAINST horizontal movement!
      const dx = container.x - prevX;
      prevX = container.x;
      const targetTilt = Phaser.Math.Clamp(-dx * 2.1, -24, 24);
      sloshTilt += (targetTilt - sloshTilt) * 0.18;

      waterGfx.clear();
      const fillHex = dirty
        ? THEME_HEX.mud
        : flavor === "lemon"
        ? THEME_HEX.sunflower
        : flavor === "pickle"
        ? THEME_HEX.kelly
        : THEME_HEX.aqua;
      const baseTop = -172;
      const bottomY = -88;
      waterGfx.fillStyle(fillHex, 1);
      waterGfx.beginPath();
      waterGfx.moveTo(-40, bottomY);
      waterGfx.lineTo(-48, baseTop + sloshTilt);
      for (let wx = -48; wx <= 48; wx += 12) {
        const pct = wx / 48;
        const wave = Math.sin(time * 0.008 + wx * 0.11) * 5;
        waterGfx.lineTo(wx, baseTop - sloshTilt * pct + wave);
      }
      waterGfx.lineTo(40, bottomY);
      waterGfx.closePath();
      waterGfx.fillPath();

      // Wavy top ink line on water surface
      waterGfx.lineStyle(4, THEME_HEX.ink, 1);
      waterGfx.beginPath();
      for (let wx = -48; wx <= 48; wx += 12) {
        const pct = wx / 48;
        const wave = Math.sin(time * 0.008 + wx * 0.11) * 5;
        const wy = baseTop - sloshTilt * pct + wave;
        if (wx === -48) waterGfx.moveTo(wx, wy);
        else waterGfx.lineTo(wx, wy);
      }
      waterGfx.strokePath();

      // Tiny paper water rim line to crisp up top
      rimOverlay.clear();
      rimOverlay.lineStyle(4, THEME_HEX.ink, 1);
      rimOverlay.strokeEllipse(0, -268, 120, 24);

      drawFace();
    },
  };
}

/**
 * Reusable inline SVG Gulp for the Evaluate page so it is drawn by the exact same hand!
 */
export function buildEvaluateGulpSvg(): string {
  return buildGulpShellSvg(7, true) +
    `<path d="M 80 148 Q 120 132 160 148 L 152 214 L 88 214 Z" fill="${THEME.aqua}" />
     <path d="M 80 148 Q 100 138 120 148 T 160 148" fill="none" stroke="${THEME.ink}" stroke-width="5" stroke-linecap="round"/>
     <ellipse cx="99" cy="108" rx="10" ry="15" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="5"/>
     <ellipse cx="141" cy="108" rx="10" ry="15" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="5"/>
     <ellipse cx="101" cy="108" rx="4" ry="7" fill="${THEME.ink}"/>
     <ellipse cx="143" cy="108" rx="4" ry="7" fill="${THEME.ink}"/>
     <path d="M 94 148 A 26 22 0 0 0 146 148 Z" fill="${THEME.ink}"/>
     <ellipse cx="120" cy="162" rx="11" ry="6" fill="${THEME.tomato}"/>`;
}
