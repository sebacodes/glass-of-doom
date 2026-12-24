import type Phaser from "phaser";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX } from "../../theme";
import {
  drawGloveSvg,
  inkBrushPath,
  inkShape,
  registerBoilPair,
  registerSvgTexture,
  subdividePoly,
  wobblyCirclePts,
  type BoilClock,
} from "../ink";

/**
 * Shared wobbly tilted note sign beside each station machine (Gochi Hand only).
 */
export function createStationNote(
  scene: Phaser.Scene,
  x: number,
  y: number,
  title: string,
  onUltramarine = false
): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y).setDepth(55);
  c.angle = -3;
  const w = Math.max(150, title.length * 18 + 38);
  const bgColor = onUltramarine ? THEME_HEX.paper : THEME_HEX.paper;
  const g = scene.add.graphics();
  g.fillStyle(THEME_HEX.ink, 1);
  g.fillRoundedRect(-w / 2 + 5, -24 + 5, w, 48, 8);
  g.fillStyle(bgColor, 1);
  g.lineStyle(LINE_WEIGHT.inner, THEME_HEX.ink, 1);
  g.fillRoundedRect(-w / 2, -24, w, 48, 8);
  g.strokeRoundedRect(-w / 2, -24, w, 48, 8);
  const label = scene.add
    .text(0, 1, title, {
      fontFamily: '"Gochi Hand", cursive, sans-serif',
      fontSize: "28px",
      color: THEME.ink,
    })
    .setOrigin(0.5);
  c.add([g, label]);
  return c;
}

/** Preloads common hand-inked UI props used by multiple stations (pointer glove, padlock, shards). */
export async function preloadCommonStageAssets(scene: Phaser.Scene): Promise<void> {
  await Promise.all([
    registerSvgTexture(
      scene,
      "ink_pointer_glove",
      96,
      96,
      drawGloveSvg(48, 52, 1.35, THEME.sunflower, -18, 41)
    ),
    registerBoilPair(scene, "ink_padlock", 96, 108, (seed) => {
      const shackle = inkBrushPath(
        [
          { x: 28, y: 48 },
          { x: 28, y: 26 },
          { x: 48, y: 14 },
          { x: 68, y: 26 },
          { x: 68, y: 48 },
        ],
        { size: 11, color: THEME.ink, seed, wobble: 1.5, thinning: 0.2 }
      );
      const body = inkShape(
        subdividePoly(
          [
            { x: 16, y: 44 },
            { x: 80, y: 44 },
            { x: 82, y: 94 },
            { x: 14, y: 94 },
          ],
          20,
          seed + 2,
          2
        ),
        THEME.kelly,
        { size: LINE_WEIGHT.main, seed: seed + 2 }
      );
      const hole = inkShape(wobblyCirclePts(48, 66, 9, 9, 12, seed + 3, 1.2), THEME.ink, {
        size: 0,
      });
      const slot = inkBrushPath(
        [
          { x: 48, y: 66 },
          { x: 48, y: 82 },
        ],
        { size: 7, color: THEME.ink, seed: seed + 4, wobble: 0.8 }
      );
      return `${shackle}${body}${hole}${slot}`;
    }),
    registerBoilPair(scene, "ink_heart", 64, 60, (seed) =>
      inkShape(
        [
          { x: 32, y: 52 },
          { x: 12, y: 34 },
          { x: 8, y: 18 },
          { x: 20, y: 10 },
          { x: 32, y: 20 },
          { x: 44, y: 10 },
          { x: 56, y: 18 },
          { x: 52, y: 34 },
        ],
        THEME.tomato,
        { size: LINE_WEIGHT.inner + 1, seed, wobble: 1.4 }
      )
    ),
    registerSvgTexture(
      scene,
      "ink_heart_torn",
      64,
      60,
      inkBrushPath(
        [
          { x: 22, y: 48 },
          { x: 10, y: 26 },
          { x: 20, y: 12 },
          { x: 30, y: 22 },
          { x: 24, y: 34 },
          { x: 30, y: 48 },
        ],
        { size: 5, color: THEME.ink, closed: true, seed: 88, wobble: 1.4 }
      ) +
        inkBrushPath(
          [
            { x: 40, y: 48 },
            { x: 54, y: 26 },
            { x: 44, y: 12 },
            { x: 36, y: 22 },
            { x: 42, y: 34 },
            { x: 36, y: 48 },
          ],
          { size: 5, color: THEME.ink, closed: true, seed: 89, wobble: 1.4 }
        )
    ),
  ]);
}

/**
 * Draws the single thick wobbly ink floor line across the stage at y = 720.
 */
export function buildWobblyFloorLine(
  scene: Phaser.Scene,
  startX: number,
  width: number,
  color: number = THEME_HEX.ink
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(20);
  g.lineStyle(LINE_WEIGHT.main, color, 1);
  g.beginPath();
  const steps = Math.max(8, Math.round(width / 64));
  for (let i = 0; i <= steps; i++) {
    const x = startX + (i / steps) * width;
    const y = STAGE.floorY + Math.sin(i * 1.9) * 3.2;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.strokePath();
  return g;
}

export function trackSprite(
  boil: BoilClock,
  img: Phaser.GameObjects.Image,
  key: string
): Phaser.GameObjects.Image {
  boil.track(img, `${key}_a`, `${key}_b`);
  return img;
}
