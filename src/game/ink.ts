import { getStroke } from "perfect-freehand";
import Phaser from "phaser";
import { LINE_WEIGHT, THEME, THEME_HEX, prefersReducedMotion } from "../theme";
import type { StreamEvent } from "../inngest/bus";
import type { StationNumber } from "../sim/primitives";

export interface Pt {
  x: number;
  y: number;
}

export interface StationContext {
  scene: Phaser.Scene;
  centerX: number;
  sessionId: string;
  previewMode: boolean;
  glassId: string;
  postAction: (payload: Record<string, unknown>) => Promise<void>;
  markInteraction: () => void;
  setTouchTarget: (pt: Pt | null) => void;
  setInstruction?: (text: string | null) => void;
  advanceToStation: (next: StationNumber) => void;
  playHit: (x: number, y: number, count?: number) => void;
  getGulp: () => import("./gulp").LoudInkGulp;
  onStationActive?: () => boolean;
}

export interface StationModule {
  station: StationNumber;
  build(ctx: StationContext): void;
  onEvent(ev: StreamEvent): void;
  onInput(kind: string, payload?: unknown): void;
  update(time: number, delta: number): void;
  destroy(): void;
}

/** Deterministic PRNG for hand-inked wobble & line boil pairs. */
export function seededRand(seed: number, idx: number): number {
  const s = Math.sin(seed * 127.1 + idx * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Converts perfect-freehand polygon points into a smooth quadratic SVG path. */
export function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return "";
  const d: (string | number)[] = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ["M", ...stroke[0], "Q"] as (string | number)[]
  );
  d.push("Z");
  return d.join(" ");
}

/**
 * Hand-inked brush stroke SVG `<path>` using perfect-freehand with variable width (6–12px for main).
 */
export function inkBrushPath(
  points: Pt[],
  opts?: {
    size?: number;
    color?: string;
    closed?: boolean;
    seed?: number;
    wobble?: number;
    thinning?: number;
  }
): string {
  const size = opts?.size ?? LINE_WEIGHT.main;
  const color = opts?.color ?? THEME.ink;
  const closed = opts?.closed ?? false;
  const seed = opts?.seed ?? 1;
  const wobble = opts?.wobble ?? 2.2;
  const thinning = opts?.thinning ?? 0.55;

  const input: number[][] = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const jx = (seededRand(seed, i * 3) - 0.5) * wobble * 2;
    const jy = (seededRand(seed, i * 3 + 1) - 0.5) * wobble * 2;
    const pressure = 0.35 + seededRand(seed, i * 3 + 2) * 0.65;
    input.push([p.x + jx, p.y + jy, pressure]);
  }
  if (closed && input.length > 2) {
    input.push([input[0][0], input[0][1], input[0][2]]);
  }

  const outline = getStroke(input, {
    size,
    thinning,
    smoothing: 0.6,
    streamline: 0.45,
    simulatePressure: false,
  });
  const d = getSvgPathFromStroke(outline);
  return `<path d="${d}" fill="${color}" />`;
}

/** Generates a slightly wobbly closed circle polygon as points. */
export function wobblyCirclePts(
  cx: number,
  cy: number,
  rx: number,
  ry = rx,
  segments = 24,
  seed = 1,
  wobble = 3
): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const rMod = 1 + (seededRand(seed, i) - 0.5) * (wobble / Math.max(20, rx)) * 2.5;
    pts.push({
      x: cx + Math.cos(a) * rx * rMod,
      y: cy + Math.sin(a) * ry * rMod,
    });
  }
  return pts;
}

/** Generates a slightly wobbly closed polygon from corners by subdividing edges. */
export function subdividePoly(corners: Pt[], step = 28, seed = 1, wobble = 2.4): Pt[] {
  const out: Pt[] = [];
  let idx = 0;
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(2, Math.round(dist / step));
    for (let s = 0; s < n; s++) {
      const t = s / n;
      const x = a.x + (b.x - a.x) * t + (seededRand(seed, idx++) - 0.5) * wobble * 2;
      const y = a.y + (b.y - a.y) * t + (seededRand(seed, idx++) - 0.5) * wobble * 2;
      out.push({ x, y });
    }
  }
  return out;
}

/** Smooth closed SVG path string through polygon points via quadratic midpoints. */
export function smoothClosedPath(pts: Pt[]): string {
  if (pts.length < 3) return "";
  const last = pts[pts.length - 1];
  const first = pts[0];
  let d = `M ${(last.x + first.x) / 2} ${(last.y + first.y) / 2}`;
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % pts.length];
    d += ` Q ${cur.x} ${cur.y} ${(cur.x + next.x) / 2} ${(cur.y + next.y) / 2}`;
  }
  return `${d} Z`;
}

/** Smooth open SVG path string through points. */
export function smoothOpenPath(pts: Pt[]): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x} ${pts[i].y} ${midX} ${midY}`;
  }
  const end = pts[pts.length - 1];
  d += ` L ${end.x} ${end.y}`;
  return d;
}

/**
 * Helper: renders a flat-filled wobbly shape with a variable-width brush ink outline.
 */
export function inkShape(
  pts: Pt[],
  fill: string,
  opts?: { size?: number; strokeColor?: string; seed?: number; wobble?: number }
): string {
  const d = smoothClosedPath(pts);
  const fillEl = fill === "none" ? "" : `<path d="${d}" fill="${fill}" />`;
  const strokeEl =
    (opts?.size ?? LINE_WEIGHT.main) > 0
      ? inkBrushPath(pts, {
          size: opts?.size ?? LINE_WEIGHT.main,
          color: opts?.strokeColor ?? THEME.ink,
          closed: true,
          seed: opts?.seed ?? 1,
          wobble: opts?.wobble ?? 1.2,
        })
      : "";
  return fillEl + strokeEl;
}

/** Wraps SVG markup at exact natural viewBox; rasterized at 2x for crisp ink strokes. */
export function wrapInkSvg(w: number, h: number, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}

/**
 * Rasterizes an SVG string into a Phaser texture at 2× resolution (idempotent).
 */
export function registerSvgTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  svgBody: string
): Promise<void> {
  if (scene.textures.exists(key)) return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image(width * 2, height * 2);
    img.onload = () => {
      if (!scene.textures.exists(key)) {
        scene.textures.addImage(key, img);
      }
      resolve();
    };
    img.onerror = () => resolve();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(wrapInkSvg(width, height, svgBody))}`;
  });
}

/**
 * Registers a 2-frame line-boil pair (`${key}_a`, `${key}_b`) rasterized at 2×!
 */
export async function registerBoilPair(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  drawFrame: (boilSeed: number) => string
): Promise<void> {
  await Promise.all([
    registerSvgTexture(scene, `${key}_a`, width, height, drawFrame(11)),
    registerSvgTexture(scene, `${key}_b`, width, height, drawFrame(29)),
  ]);
}

/**
 * Creates a sprite rendered at natural size (scaled down 0.5 because textures are 2× rasterized)
 * and registers it with a BoilGroup so it swaps frames 6 times per second.
 */
export function makeBoilImage(
  scene: Phaser.Scene,
  x: number,
  y: number,
  key: string,
  boil: BoilClock
): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, `${key}_a`).setScale(0.5);
  boil.track(img, `${key}_a`, `${key}_b`);
  return img;
}

/**
 * Swaps tracked line-boil sprites between frame A and frame B at 6Hz.
 */
export class BoilClock {
  private accum = 0;
  private isB = false;
  private readonly intervalMs = 1000 / 6;
  private targets: { img: Phaser.GameObjects.Image; a: string; b: string; enabled: boolean }[] = [];

  public track(img: Phaser.GameObjects.Image, a: string, b: string): void {
    this.targets.push({ img, a, b, enabled: true });
  }

  public setEnabled(img: Phaser.GameObjects.Image, enabled: boolean): void {
    const t = this.targets.find((item) => item.img === img);
    if (t) t.enabled = enabled;
  }

  public update(deltaMs: number): void {
    if (prefersReducedMotion()) return;
    this.accum += deltaMs;
    if (this.accum < this.intervalMs) return;
    this.accum %= this.intervalMs;
    this.isB = !this.isB;
    for (const t of this.targets) {
      if (!t.enabled || !t.img.active) continue;
      const next = this.isB ? t.b : t.a;
      if (t.img.texture.key !== next && t.img.scene.textures.exists(next)) {
        t.img.setTexture(next);
      }
    }
  }

  public clear(): void {
    this.targets = [];
  }
}

/**
 * 12fps pose clock for editorial cartoon character/machine motion.
 */
export class PoseClock {
  private accum = 0;
  private readonly stepMs = 1000 / 12;
  public pose = 0;

  public tick(deltaMs: number): boolean {
    this.accum += deltaMs;
    if (this.accum < this.stepMs) return false;
    this.accum %= this.stepMs;
    this.pose++;
    return true;
  }
}

/**
 * Smooth bezier string / rubber-hose cord drawn onto a Phaser Graphics object each frame.
 */
export function drawInkCurve(
  gfx: Phaser.GameObjects.Graphics,
  pts: Pt[],
  width: number = LINE_WEIGHT.hairline,
  color: number = THEME_HEX.ink
): void {
  if (pts.length < 2) return;
  const curve = new Phaser.Curves.Spline(pts.map((p) => new Phaser.Math.Vector2(p.x, p.y)));
  gfx.lineStyle(width, color, 1);
  curve.draw(gfx, Math.max(12, pts.length * 6));
}

/**
 * Draws three short comic impact lines radiating out from (x, y).
 */
export function drawImpactMarks(
  gfx: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  radius = 36,
  angleDeg = -45,
  color: number = THEME_HEX.ink
): void {
  gfx.lineStyle(LINE_WEIGHT.inner, color, 1);
  [-24, 0, 24].forEach((offset) => {
    const a = Phaser.Math.DegToRad(angleDeg + offset);
    gfx.lineBetween(
      x + Math.cos(a) * radius,
      y + Math.sin(a) * radius,
      x + Math.cos(a) * (radius + 22),
      y + Math.sin(a) * (radius + 22)
    );
  });
}

/**
 * Draws a loose secondary speed arc behind a spinning or flying object.
 */
export function drawSpeedArc(
  gfx: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
  color: number = THEME_HEX.ink
): void {
  gfx.lineStyle(LINE_WEIGHT.hairline + 1.5, color, 1);
  gfx.beginPath();
  gfx.arc(cx, cy, radius, Phaser.Math.DegToRad(startDeg), Phaser.Math.DegToRad(endDeg), false);
  gfx.strokePath();
}

interface ConfettiDot {
  gfx: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  life: number;
  maxLife: number;
  isSplat: boolean;
  size: number;
  color: number;
}

/**
 * 60fps flat inked confetti + black ink splats. Zero soft shadows or glow.
 */
export class InkParticles {
  private items: ConfettiDot[] = [];
  private readonly colors = [
    THEME_HEX.paper,
    THEME_HEX.sunflower,
    THEME_HEX.kelly,
    THEME_HEX.aqua,
    THEME_HEX.tomato,
    THEME_HEX.bubblegum,
  ];

  constructor(private readonly scene: Phaser.Scene) {}

  public burst(x: number, y: number, count = 24, includeInkSplats = true): void {
    for (let i = 0; i < count; i++) {
      const isSplat = includeInkSplats && i % 4 === 0;
      const color = isSplat ? THEME_HEX.ink : this.colors[i % this.colors.length];
      const size = isSplat ? 8 + (i % 3) * 4 : 10 + (i % 3) * 4;
      const gfx = this.scene.add.graphics().setDepth(90);
      if (isSplat) {
        gfx.fillStyle(THEME_HEX.ink, 1);
        gfx.fillEllipse(0, 0, size * 1.4, size * 0.9);
      } else {
        gfx.fillStyle(color, 1);
        gfx.lineStyle(3, THEME_HEX.ink, 1);
        gfx.fillRect(-size / 2, -size * 0.35, size, size * 0.7);
        gfx.strokeRect(-size / 2, -size * 0.35, size, size * 0.7);
      }
      gfx.setPosition(x, y);
      const ang = Phaser.Math.FloatBetween(-Math.PI * 0.95, -Math.PI * 0.05);
      const spd = Phaser.Math.FloatBetween(240, 740);
      this.items.push({
        gfx,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 140,
        rot: Phaser.Math.FloatBetween(0, Math.PI * 2),
        spin: Phaser.Math.FloatBetween(-10, 10),
        life: 0,
        maxLife: Phaser.Math.FloatBetween(0.7, 1.35),
        isSplat,
        size,
        color,
      });
    }
  }

  public update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.gfx.destroy();
        this.items.splice(i, 1);
        continue;
      }
      p.vy += 1080 * dt;
      p.vx *= 0.98;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      p.gfx.setPosition(p.x, p.y);
      p.gfx.setRotation(p.rot);
      if (p.life > p.maxLife * 0.8) {
        const s = Math.max(0.01, 1 - (p.life - p.maxLife * 0.8) / (p.maxLife * 0.2));
        p.gfx.setScale(s);
      }
    }
  }

  public destroy(): void {
    this.items.forEach((p) => p.gfx.destroy());
    this.items = [];
  }
}

/**
 * Shared cartoon motion helpers (anticipation squash, arc launch, wobble, pop, 80ms impact hit-stop).
 */
export function moveAnticipate(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Container | Phaser.GameObjects.Image | Phaser.GameObjects.Text,
  onDone?: () => void
): void {
  const bx = target.scaleX;
  const by = target.scaleY;
  scene.tweens.add({
    targets: target,
    scaleX: bx * 1.15,
    scaleY: by * 0.82,
    duration: 140,
    ease: "Quad.easeOut",
    onComplete: () => {
      scene.tweens.add({
        targets: target,
        scaleX: bx,
        scaleY: by,
        duration: 110,
        onComplete: () => onDone?.(),
      });
    },
  });
}

export function moveLaunch(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Container | Phaser.GameObjects.Image | Phaser.GameObjects.Text,
  toX: number,
  toY: number,
  arcHeight = 140,
  duration = 440,
  onDone?: () => void
): void {
  const sx = target.x;
  const sy = target.y;
  const bx = target.scaleX;
  const by = target.scaleY;
  target.setScale(bx * 0.84, by * 1.24);
  const st = { t: 0 };
  scene.tweens.add({
    targets: st,
    t: 1,
    duration,
    ease: "Sine.easeInOut",
    onUpdate: () => {
      target.x = Phaser.Math.Linear(sx, toX, st.t);
      target.y = Phaser.Math.Linear(sy, toY, st.t) - Math.sin(st.t * Math.PI) * arcHeight;
    },
    onComplete: () => {
      target.setScale(bx, by);
      onDone?.();
    },
  });
}

export function movePop(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Container | Phaser.GameObjects.Image | Phaser.GameObjects.Text,
  finalScale = 1,
  onDone?: () => void
): void {
  target.setScale(0.01);
  scene.tweens.add({
    targets: target,
    scale: finalScale * 1.22,
    duration: 150,
    ease: "Back.easeOut",
    onComplete: () => {
      scene.tweens.add({
        targets: target,
        scale: finalScale,
        duration: 110,
        ease: "Quad.easeOut",
        onComplete: () => onDone?.(),
      });
    },
  });
}

export function moveWobble(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Container | Phaser.GameObjects.Image | Phaser.GameObjects.Text,
  deg = 9
): void {
  const base = target.angle;
  const st = { t: 0 };
  scene.tweens.add({
    targets: st,
    t: 1,
    duration: 540,
    onUpdate: () => {
      target.angle = base + Math.sin(st.t * Math.PI * 6) * deg * (1 - st.t);
    },
    onComplete: () => {
      target.angle = base;
    },
  });
}

/**
 * Generates an SVG hand-inked star (5 points, wobbly brush outline).
 */
export function buildInkStarSvg(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
  seed = 1
): string {
  const pts: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push({
      x: cx + Math.cos(a) * r + (seededRand(seed, i) - 0.5) * 3,
      y: cy + Math.sin(a) * r + (seededRand(seed, i + 11) - 0.5) * 3,
    });
  }
  return inkShape(pts, fill, { size: LINE_WEIGHT.inner + 1, seed, wobble: 0.9 });
}

/**
 * Hand-inked four-finger rubber-hose glove helper (sunflower default per Gulp spec).
 */
export function drawGloveSvg(
  cx: number,
  cy: number,
  scale = 1,
  fill: string = THEME.sunflower,
  rotDeg = 0,
  seed = 3
): string {
  const s = scale;
  return `<g transform="translate(${cx},${cy}) rotate(${rotDeg}) scale(${s})">
    ${inkShape(
      [
        { x: -16, y: 12 },
        { x: -20, y: -4 },
        { x: -14, y: -22 },
        { x: -6, y: -22 },
        { x: -4, y: -8 },
        { x: -2, y: -28 },
        { x: 6, y: -28 },
        { x: 6, y: -9 },
        { x: 10, y: -26 },
        { x: 18, y: -24 },
        { x: 16, y: -6 },
        { x: 24, y: -12 },
        { x: 28, y: -4 },
        { x: 16, y: 12 },
      ],
      fill,
      { size: LINE_WEIGHT.inner + 1, seed, wobble: 0.9 }
    )}
    <path d="M -10 4 Q 2 8 12 2" fill="none" stroke="${THEME.ink}" stroke-width="3" stroke-linecap="round"/>
  </g>`;
}
