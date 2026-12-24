import Phaser from "phaser";
import { soundEngine } from "../audio/soundEngine";
import { LINE_WEIGHT, STAGE, THEME, THEME_HEX, prefersReducedMotion } from "../theme";
import {
  BoilClock,
  inkBrushPath,
  inkShape,
  makeBoilImage,
  registerBoilPair,
  subdividePoly,
  wobblyCirclePts,
} from "./ink";

/**
 * Loud Ink Intro Scene:
 * Flat ultramarine, inked Earth with face -> sunflower bolt strikes ->
 * tubes, bulbs & rings wrap it -> queue of creatures at one dull tap ->
 * camera pulls back and color floods machine.
 * Only text: "A regular day before New Year..." (Gochi Hand).
 */
export class IntroScene extends Phaser.Scene {
  private onComplete?: () => void;
  private onTerminalLine?: (text: string) => void;
  private finished = false;
  private timers: Phaser.Time.TimerEvent[] = [];
  private boil = new BoilClock();

  constructor() {
    super({ key: "IntroScene" });
  }

  public init(data?: { onComplete?: () => void }): void {
    this.onComplete =
      data?.onComplete ??
      (this.registry.get("onIntroComplete") as (() => void) | undefined);
    this.onTerminalLine = this.registry.get("onIntroTerminalLine") as
      | ((text: string) => void)
      | undefined;
    this.finished = false;
    this.boil.clear();
  }

  private async preloadIntroAssets(): Promise<void> {
    await Promise.all([
      registerBoilPair(this, "intro_earth", 340, 340, (seed) => {
        const globe = inkShape(wobblyCirclePts(170, 170, 134, 134, 28, seed, 3.2), THEME.aqua, {
          size: LINE_WEIGHT.main + 2,
          seed,
        });
        const land1 = inkShape(
          subdividePoly(
            [
              { x: 94, y: 108 },
              { x: 158, y: 92 },
              { x: 164, y: 156 },
              { x: 102, y: 168 },
            ],
            26,
            seed + 1,
            3
          ),
          THEME.kelly,
          { size: LINE_WEIGHT.inner, seed: seed + 1 }
        );
        const land2 = inkShape(
          subdividePoly(
            [
              { x: 186, y: 162 },
              { x: 256, y: 148 },
              { x: 244, y: 232 },
              { x: 178, y: 218 },
            ],
            26,
            seed + 2,
            3
          ),
          THEME.kelly,
          { size: LINE_WEIGHT.inner, seed: seed + 2 }
        );
        const eyes = `
          <ellipse cx="144" cy="148" rx="11" ry="16" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="5"/>
          <ellipse cx="196" cy="148" rx="11" ry="16" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="5"/>
          <circle cx="146" cy="148" r="5" fill="${THEME.ink}"/>
          <circle cx="198" cy="148" r="5" fill="${THEME.ink}"/>
        `;
        const mouth = inkBrushPath(
          [
            { x: 144, y: 192 },
            { x: 170, y: 206 },
            { x: 196, y: 192 },
          ],
          { size: 6, color: THEME.ink, seed: seed + 3, wobble: 0.9 }
        );
        return `${globe}${land1}${land2}${eyes}${mouth}`;
      }),
      registerBoilPair(this, "intro_bolt", 220, 380, (seed) =>
        inkShape(
          [
            { x: 136, y: 12 },
            { x: 38, y: 196 },
            { x: 108, y: 202 },
            { x: 56, y: 364 },
            { x: 184, y: 164 },
            { x: 118, y: 158 },
          ],
          THEME.sunflower,
          { size: LINE_WEIGHT.main, seed, wobble: 2.2 }
        )
      ),
      registerBoilPair(this, "intro_creature_a", 110, 140, (seed) => {
        const legs =
          inkBrushPath([{ x: 40, y: 100 }, { x: 36, y: 132 }], { size: 7, color: THEME.ink, seed }) +
          inkBrushPath([{ x: 70, y: 100 }, { x: 74, y: 132 }], { size: 7, color: THEME.ink, seed: seed + 1 });
        const body = inkShape(wobblyCirclePts(55, 68, 34, 36, 18, seed + 2, 2.5), THEME.bubblegum, {
          size: LINE_WEIGHT.main - 1,
          seed: seed + 2,
        });
        return `${legs}${body}<circle cx="45" cy="58" r="5" fill="${THEME.ink}"/><circle cx="65" cy="58" r="5" fill="${THEME.ink}"/><path d="M 46 76 Q 55 82 64 76" fill="none" stroke="${THEME.ink}" stroke-width="4" stroke-linecap="round"/>`;
      }),
      registerBoilPair(this, "intro_creature_b", 110, 140, (seed) => {
        const legs =
          inkBrushPath([{ x: 40, y: 100 }, { x: 36, y: 132 }], { size: 7, color: THEME.ink, seed }) +
          inkBrushPath([{ x: 70, y: 100 }, { x: 74, y: 132 }], { size: 7, color: THEME.ink, seed: seed + 1 });
        const body = inkShape(
          subdividePoly(
            [
              { x: 24, y: 36 },
              { x: 86, y: 36 },
              { x: 92, y: 104 },
              { x: 18, y: 104 },
            ],
            24,
            seed + 2,
            2.5
          ),
          THEME.kelly,
          { size: LINE_WEIGHT.main - 1, seed: seed + 2 }
        );
        return `${legs}${body}<circle cx="44" cy="60" r="5" fill="${THEME.ink}"/><circle cx="66" cy="60" r="5" fill="${THEME.ink}"/><path d="M 46 80 L 64 80" stroke="${THEME.ink}" stroke-width="4" stroke-linecap="round"/>`;
      }),
      registerBoilPair(this, "intro_tap", 220, 260, (seed) => {
        const pipe = inkShape(
          subdividePoly(
            [
              { x: 84, y: 18 },
              { x: 126, y: 18 },
              { x: 126, y: 132 },
              { x: 186, y: 132 },
              { x: 186, y: 170 },
              { x: 84, y: 170 },
            ],
            28,
            seed,
            2
          ),
          THEME.paper,
          { size: LINE_WEIGHT.main, seed }
        );
        const spout = inkShape(
          subdividePoly(
            [
              { x: 158, y: 168 },
              { x: 186, y: 168 },
              { x: 186, y: 196 },
              { x: 158, y: 196 },
            ],
            14,
            seed + 1,
            1.4
          ),
          THEME.ink,
          { size: 0 }
        );
        const knob = inkShape(wobblyCirclePts(105, 58, 30, 14, 16, seed + 2, 1.5), THEME.tomato, {
          size: LINE_WEIGHT.inner + 1,
          seed: seed + 2,
        });
        return `${pipe}${spout}${knob}`;
      }),
      // Goofy Loud Ink alien with antennae and big mismatched eyes
      registerBoilPair(this, "intro_alien", 150, 170, (seed) => {
        const antL = inkBrushPath([{ x: 54, y: 50 }, { x: 34, y: 16 }], {
          size: 7,
          color: THEME.ink,
          seed,
          wobble: 1.5,
        });
        const antR = inkBrushPath([{ x: 96, y: 50 }, { x: 118, y: 18 }], {
          size: 7,
          color: THEME.ink,
          seed: seed + 1,
          wobble: 1.5,
        });
        const tipL = inkShape(wobblyCirclePts(32, 16, 10, 10, 10, seed + 2, 1), THEME.sunflower, {
          size: LINE_WEIGHT.inner,
          seed: seed + 2,
        });
        const tipR = inkShape(wobblyCirclePts(120, 18, 12, 12, 10, seed + 3, 1), THEME.bubblegum, {
          size: LINE_WEIGHT.inner,
          seed: seed + 3,
        });
        const body = inkShape(wobblyCirclePts(75, 96, 52, 56, 20, seed + 4, 3.2), THEME.kelly, {
          size: LINE_WEIGHT.main,
          seed: seed + 4,
        });
        const eyeL = `<ellipse cx="55" cy="84" rx="16" ry="20" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="5"/><circle cx="59" cy="82" r="7" fill="${THEME.ink}"/>`;
        const eyeR = `<ellipse cx="97" cy="88" rx="12" ry="15" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="5"/><circle cx="94" cy="90" r="6" fill="${THEME.ink}"/>`;
        const eyeTop = `<ellipse cx="76" cy="56" rx="10" ry="12" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="4.5"/><circle cx="76" cy="54" r="4.5" fill="${THEME.ink}"/>`;
        const mouth = `<path d="M 52 122 Q 75 138 98 120" fill="none" stroke="${THEME.ink}" stroke-width="5.5" stroke-linecap="round"/>`;
        return `${antL}${antR}${tipL}${tipR}${body}${eyeL}${eyeR}${eyeTop}${mouth}`;
      }),
      // Crazy Loud Ink spaceship (UFO) with giant googly eyes on the dome & hull
      registerBoilPair(this, "intro_ufo", 230, 150, (seed) => {
        const beam = inkShape(
          [
            { x: 92, y: 108 },
            { x: 138, y: 108 },
            { x: 158, y: 146 },
            { x: 72, y: 146 },
          ],
          THEME.sunflower,
          { size: 0 }
        );
        const dome = inkShape(wobblyCirclePts(115, 62, 50, 38, 18, seed, 2.6), THEME.aqua, {
          size: LINE_WEIGHT.main,
          seed,
        });
        const hull = inkShape(wobblyCirclePts(115, 92, 98, 28, 24, seed + 1, 3), THEME.bubblegum, {
          size: LINE_WEIGHT.main,
          seed: seed + 1,
        });
        const eyes =
          `<ellipse cx="94" cy="58" rx="16" ry="20" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="5"/><circle cx="98" cy="58" r="7" fill="${THEME.ink}"/>` +
          `<ellipse cx="136" cy="56" rx="15" ry="18" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="5"/><circle cx="132" cy="58" r="7" fill="${THEME.ink}"/>` +
          `<circle cx="62" cy="92" r="9" fill="${THEME.sunflower}" stroke="${THEME.ink}" stroke-width="4"/>` +
          `<circle cx="115" cy="96" r="9" fill="${THEME.paper}" stroke="${THEME.ink}" stroke-width="4"/>` +
          `<circle cx="168" cy="92" r="9" fill="${THEME.sunflower}" stroke="${THEME.ink}" stroke-width="4"/>`;
        return `${beam}${dome}${hull}${eyes}`;
      }),
    ]);
  }

  public async create(): Promise<void> {
    if (this.registry.get("skipIntro")) {
      this.completeIntro();
      return;
    }

    const reduced = prefersReducedMotion();
    const cx = STAGE.width / 2;
    const cy = 385;

    // Flat ultramarine background — zero gradients, zero star clutter
    this.cameras.main.setBackgroundColor(THEME.ultramarine);

    await this.preloadIntroAssets();
    if (this.finished || !this.scene.isActive("IntroScene")) return;

    // Subtle paper hairline orbital ticks
    const orbits = this.add.graphics();
    orbits.lineStyle(LINE_WEIGHT.hairline, THEME_HEX.paper, 1);
    orbits.strokeEllipse(cx, cy, 460, 130);

    // Inked Earth with friendly face
    const earth = makeBoilImage(this, cx, cy, "intro_earth", this.boil).setDepth(10);

    // Single intro line in Gochi Hand
    const introText = this.add
      .text(cx, 665, "A regular day before New Year...", {
        fontFamily: '"Gochi Hand", cursive, sans-serif',
        fontSize: "52px",
        color: THEME.paper,
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.onTerminalLine?.('console.log("Hello world")');

    if (!reduced) {
      this.tweens.add({
        targets: earth,
        angle: 360,
        duration: 14000,
        repeat: -1,
      });
    }

    soundEngine.playIntroHum();

    // Beat 2 (2.4s): Sunflower lightning bolt strikes Earth
    this.timers.push(
      this.time.delayedCall(2400, () => {
        if (this.finished) return;
        const bolt = makeBoilImage(this, cx + 60, 175, "intro_bolt", this.boil).setDepth(25);
        soundEngine.playThunder();
        if (!reduced) {
          this.cameras.main.shake(240, 0.012);
          this.tweens.add({
            targets: earth,
            scale: 0.56,
            duration: 90,
            yoyo: true,
          });
        }
        this.timers.push(this.time.delayedCall(520, () => bolt.destroy()));
      })
    );

    // Beat 3 (3.0s): Vivid Loud Ink color frenzy + crazy background aliens & eyed UFOs BEHIND Earth!
    const crazyBgGroup = this.add.container(0, 0).setDepth(3).setVisible(false);
    let crazyBgTimer: Phaser.Time.TimerEvent | null = null;
    this.timers.push(
      this.time.delayedCall(3000, () => {
        if (this.finished) return;
        orbits.setVisible(false);
        crazyBgGroup.setVisible(true);
        introText.setText("Everything changed when the lightning struck...");
        this.onTerminalLine?.('console.log("WTF!?!")');

        const vividColors = [
          THEME.tomato,
          THEME.bubblegum,
          THEME.kelly,
          THEME.aqua,
          THEME.sunflower,
          THEME.ultramarine,
        ];
        let colorIdx = 0;
        const applyBg = (c: string) => {
          this.cameras.main.setBackgroundColor(c);
          introText.setColor(c === THEME.sunflower ? THEME.ink : THEME.paper);
        };
        applyBg(vividColors[0]);
        crazyBgTimer = this.time.addEvent({
          delay: 320,
          repeat: 12,
          callback: () => {
            if (this.finished) return;
            colorIdx = (colorIdx + 1) % vividColors.length;
            applyBg(vividColors[colorIdx]);
          },
        });
        this.timers.push(crazyBgTimer);

        // Scatter aliens and eyed spaceships across the background (never on top of Earth!)
        const placements: { key: "intro_alien" | "intro_ufo"; x: number; y: number; scale: number; rot: number }[] = [
          { key: "intro_ufo", x: 260, y: 185, scale: 0.62, rot: -12 },
          { key: "intro_alien", x: 180, y: 500, scale: 0.62, rot: 14 },
          { key: "intro_alien", x: 520, y: 150, scale: 0.44, rot: -18 },
          { key: "intro_ufo", x: 1640, y: 205, scale: 0.66, rot: 10 },
          { key: "intro_alien", x: 1710, y: 515, scale: 0.58, rot: -14 },
          { key: "intro_ufo", x: 1420, y: 575, scale: 0.46, rot: 18 },
          { key: "intro_alien", x: 470, y: 590, scale: 0.42, rot: 22 },
          { key: "intro_ufo", x: 1380, y: 145, scale: 0.48, rot: -9 },
        ];

        placements.forEach((p, idx) => {
          const sp = makeBoilImage(this, p.x, p.y, p.key, this.boil)
            .setScale(p.scale)
            .setAngle(p.rot);
          crazyBgGroup.add(sp);
          if (!reduced) {
            this.tweens.add({
              targets: sp,
              y: p.y + (idx % 2 === 0 ? -36 : 36),
              x: p.x + (idx % 3 === 0 ? 28 : -28),
              angle: p.rot + (idx % 2 === 0 ? 18 : -18),
              duration: 520 + (idx % 4) * 110,
              yoyo: true,
              repeat: -1,
              ease: "Sine.easeInOut",
            });
          }
        });
      })
    );

    // Beat 4 (6.8s): Queue of creatures waiting at one dull tap
    const queueGroup = this.add.container(0, 0).setDepth(30).setVisible(false);
    this.timers.push(
      this.time.delayedCall(6800, () => {
        if (this.finished) return;
        crazyBgTimer?.remove(false);
        crazyBgGroup.setVisible(false);
        this.cameras.main.setBackgroundColor(THEME.paper);
        earth.setVisible(false);
        orbits.setVisible(false);
        introText.setText("I just wanted a glass of water...");
        this.onTerminalLine?.("");
        introText.setColor(THEME.ink);
        queueGroup.setVisible(true);

        const floor = this.add.graphics();
        floor.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
        floor.lineBetween(0, STAGE.floorY - 120, STAGE.width, STAGE.floorY - 120);
        queueGroup.add(floor);

        for (let i = 0; i < 4; i++) {
          const key = i % 2 === 0 ? "intro_creature_a" : "intro_creature_b";
          const c = makeBoilImage(this, 430 + i * 165, STAGE.floorY - 185, key, this.boil);
          queueGroup.add(c);
        }

        const tap = makeBoilImage(this, 1340, STAGE.floorY - 245, "intro_tap", this.boil);
        const drop = this.add
          .circle(1426, STAGE.floorY - 175, 11, THEME_HEX.aqua)
          .setStrokeStyle(4, THEME_HEX.ink);
        queueGroup.add([tap, drop]);

        if (!reduced) {
          this.tweens.add({
            targets: drop,
            y: STAGE.floorY - 124,
            duration: 560,
            repeat: 2,
            onRepeat: () => soundEngine.playSinkSplash(),
          });
        }
      })
    );

    // Finish cleanly right after Beat 4
    this.timers.push(
      this.time.delayedCall(9400, () => {
        soundEngine.playFanfare();
        this.completeIntro();
      })
    );

    this.input.once("pointerdown", () => this.completeIntro());
    this.input.keyboard?.once("keydown-SPACE", () => this.completeIntro());
    this.input.keyboard?.once("keydown-ENTER", () => this.completeIntro());
  }

  public update(_time: number, delta: number): void {
    this.boil.update(delta);
  }

  public completeIntro(): void {
    if (this.finished) return;
    this.finished = true;
    for (const t of this.timers) t.remove(false);
    this.timers = [];
    this.boil.clear();
    this.onComplete?.();
    const callbacks = this.registry.get("stageCallbacks");
    this.scene.start("SplashArcadeScene", callbacks);
  }
}
