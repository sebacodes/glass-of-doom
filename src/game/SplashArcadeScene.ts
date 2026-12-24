import Phaser from "phaser";
import { soundEngine } from "../audio/soundEngine";
import type { StreamEvent } from "../inngest/bus";
import { STATIONS, type StationNumber } from "../sim/primitives";
import {
  LINE_WEIGHT,
  STAGE,
  THEME,
  THEME_HEX,
  getHairlineHex,
  getStationBgColor,
  getStationBgHex,
  prefersReducedMotion,
} from "../theme";
import { createLoudInkGulp, preloadGulpTextures, type LoudInkGulp } from "./gulp";
import {
  BoilClock,
  InkParticles,
  drawInkCurve,
  type Pt,
  type StationContext,
  type StationModule,
} from "./ink";
import { buildWobblyFloorLine, createStationNote, preloadCommonStageAssets } from "./stage/parts";
import { createStation1Sink, preloadS01Assets } from "./stage/s01-sink";
import { createStation2DjFaucet, preloadS02Assets } from "./stage/s02-dj-faucet";
import { createStation3Dice, preloadS03Assets } from "./stage/s03-dice";
import { createStation4Phone, preloadS04Assets } from "./stage/s04-phone";
import { createStation5Filter, preloadS05Assets } from "./stage/s05-filter";
import { createStation6Bacteria, preloadS06Assets } from "./stage/s06-bacteria";
import { createStation7Lottery, preloadS07Assets } from "./stage/s07-lottery";
import { createStation8Wheel, preloadS08Assets } from "./stage/s08-wheel";
import { createStation9Approval, preloadS09Assets } from "./stage/s09-approval";
import { createStation10Mail, preloadS10Assets } from "./stage/s10-mail";
import { createStation11Qr, preloadS11Assets } from "./stage/s11-qr";

export interface StageCallbacks {
  sessionId: string;
  previewStation?: StationNumber;
  onStationChange: (station: StationNumber) => void;
  onSelectGlass: (glassId: string) => void;
  onShowPostcard: (show: boolean) => void;
  onRunEndedEmpty?: () => void;
}

const GULP_DEFAULT_X_OFFSET: Record<StationNumber, number> = {
  1: 280,
  2: -290,
  3: -450,
  4: -320,
  5: -520,
  6: -310,
  7: -330,
  8: -500,
  9: -330,
  10: -320,
  11: -260,
};

const STATION_INSTRUCTIONS: Record<StationNumber, string> = {
  1: "Tap to drink water",
  2: "Roll the dice to pick your glass!",
  3: "Spin the record to open the faucet!",
  4: "Tap the dial or PRO to call!",
  5: "Tap the crank to clean the water!",
  6: "Zap the germs to fill the batch!",
  7: "Pull the lever to clone glasses!",
  8: "Spin the wheel to flavor your water!",
  9: "Stamp Approve or Reject!",
  10: "Fast-forward or snip the parcel!",
  11: "Scan the QR code to rate Gulp!",
};

function getStationCenterX(station: StationNumber): number {
  return (station - 1) * STAGE.spacing + STAGE.width / 2;
}

/** Owning station number for each SSE event, or null if shared/global. */
function getEventStation(ev: StreamEvent): StationNumber | null {
  switch (ev.type) {
    case "sink:entered":
    case "sink:twin_locked":
    case "sink:finished":
      return 1;
    case "dice:landed":
    case "dice:pigeon":
      return 2;
    case "faucet:drop":
      return 3;
    case "phone:queued":
    case "phone:serving":
    case "phone:completed":
      return 4;
    case "filter:started":
    case "filter:clog":
    case "filter:clean":
    case "filter:done":
      return 5;
    case "bacteria:dumped":
      return 6;
    case "lottery:spun":
    case "clone:registered":
      return 7;
    case "wheel:landed":
      return 8;
    case "approval:waiting":
    case "approval:decided":
      return 9;
    case "mail:started":
    case "mail:cancelled":
    case "mail:delivered":
      return 10;
    case "station11:served":
    case "rating:waiting":
    case "rating:received":
      return 11;
    default:
      return null;
  }
}

export class SplashArcadeScene extends Phaser.Scene {
  private callbacks!: StageCallbacks;
  private sessionId = "";
  private previewStation?: StationNumber;
  private activeStation: StationNumber = 1;
  private selectedGlassId = "";
  private ready = false;
  private pendingEvents: StreamEvent[] = [];

  private boil = new BoilClock();
  private particles!: InkParticles;
  private gulp!: LoudInkGulp;

  private modules = new Map<StationNumber, StationModule>();
  private stationNotes = new Map<StationNumber, Phaser.GameObjects.Container>();
  private touchTargets = new Map<StationNumber, Pt | null>();
  private instructions = new Map<StationNumber, string | null>();

  private bgRect!: Phaser.GameObjects.Rectangle;
  private wipeGfx!: Phaser.GameObjects.Graphics;
  private connectorGfx!: Phaser.GameObjects.Graphics;
  private floorGfx!: Phaser.GameObjects.Graphics;
  private pointerGlove!: Phaser.GameObjects.Image;
  private instructionBox!: Phaser.GameObjects.Container;
  private instructionBg!: Phaser.GameObjects.Graphics;
  private instructionLabel!: Phaser.GameObjects.Text;
  private instructionArrow!: Phaser.GameObjects.Graphics;
  private emptyBanner?: Phaser.GameObjects.Container;

  private lastInteractionMs = 0;
  private hitStopMs = 0;
  private runEndedEmpty = false;
  private postcardTimer: Phaser.Time.TimerEvent | null = null;
  private ratingWaitingGlassId: string | null = null;

  constructor() {
    super({ key: "SplashArcadeScene" });
  }

  public init(data?: Partial<StageCallbacks>): void {
    const reg = this.registry.get("stageCallbacks") as StageCallbacks | undefined;
    this.callbacks = {
      sessionId: data?.sessionId ?? reg?.sessionId ?? "local",
      previewStation: data?.previewStation ?? reg?.previewStation,
      onStationChange: data?.onStationChange ?? reg?.onStationChange ?? (() => {}),
      onSelectGlass: data?.onSelectGlass ?? reg?.onSelectGlass ?? (() => {}),
      onShowPostcard: data?.onShowPostcard ?? reg?.onShowPostcard ?? (() => {}),
      onRunEndedEmpty: data?.onRunEndedEmpty ?? reg?.onRunEndedEmpty,
    };
    this.sessionId = this.callbacks.sessionId;
    this.previewStation = this.callbacks.previewStation;
    this.activeStation = this.previewStation ?? 1;
    this.selectedGlassId = `g-${this.sessionId}-0`;
    this.ready = false;
    this.runEndedEmpty = false;
    this.postcardTimer?.remove(false);
    this.postcardTimer = null;
    this.ratingWaitingGlassId = null;
    this.pendingEvents = [];
    this.boil.clear();
    this.modules.clear();
    this.stationNotes.clear();
    this.touchTargets.clear();
    this.instructions.clear();
  }

  public async create(): Promise<void> {
    this.particles = new InkParticles(this);
    this.lastInteractionMs = this.time.now;

    // Flat solid background pinned behind world camera (fills full 1920x828 stage)
    this.bgRect = this.add
      .rectangle(STAGE.width / 2, STAGE.height / 2, STAGE.width, STAGE.height, getStationBgHex(this.activeStation))
      .setScrollFactor(0)
      .setDepth(-100);
    this.cameras.main.setBackgroundColor(getStationBgColor(this.activeStation));

    // Inked circle wipe transition overlay pinned to camera
    this.wipeGfx = this.add.graphics().setScrollFactor(0).setDepth(-90);

    // Preload all Loud Ink assets (2x SVG rasterization with line-boil pairs)
    await Promise.all([
      preloadCommonStageAssets(this),
      preloadGulpTextures(this),
      preloadS01Assets(this),
      preloadS02Assets(this),
      preloadS03Assets(this),
      preloadS04Assets(this),
      preloadS05Assets(this),
      preloadS06Assets(this),
      preloadS07Assets(this),
      preloadS08Assets(this),
      preloadS09Assets(this),
      preloadS10Assets(this),
      preloadS11Assets(this),
    ]);

    if (!this.scene.isActive("SplashArcadeScene")) return;

    // Continuous world bounds spanning all 11 stations
    const worldStartX = 0;
    const worldWidth = STAGE.spacing * 11 + STAGE.width;
    this.cameras.main.setBounds(worldStartX, 0, worldWidth, STAGE.height);

    // Continuous hairline tube-and-string connecting stations
    this.connectorGfx = this.add.graphics().setDepth(4);
    this.drawStationConnectors(this.activeStation);

    // Single thick wobbly floor line at y = 720
    this.floorGfx = buildWobblyFloorLine(this, -100, worldWidth + 200, THEME_HEX.ink);

    // Single Gulp hero across the entire world
    const startX = getStationCenterX(this.activeStation) + GULP_DEFAULT_X_OFFSET[this.activeStation];
    this.gulp = createLoudInkGulp(this, this.boil, startX, STAGE.floorY);
    this.gulp.setFace("grin");

    // Mount station modules (only the previewed station in ?preview=N, else all 11)
    const stationList: StationNumber[] = this.previewStation
      ? [this.previewStation]
      : ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as StationNumber[]);

    for (const st of stationList) {
      const mod = this.createModuleForStation(st);
      this.modules.set(st, mod);
      mod.build(this.makeContext(st));

      const meta = STATIONS.find((m) => m.station === st);
      if (meta) {
        const cx = getStationCenterX(st);
        const onUltra = getStationBgHex(st) === THEME_HEX.ultramarine;
        const note = createStationNote(this, cx - 520, 82, meta.name, onUltra);
        note.setVisible(st === this.activeStation);
        this.stationNotes.set(st, note);
      }
    }

    // Station 5 starts Gulp dirty so the filter payoff reads clearly
    if (this.previewStation === 5) {
      this.gulp.setDirty(true);
    }

    // Hand-inked pointer glove shown after 4s inactivity
    this.pointerGlove = this.add
      .image(startX, 340, "ink_pointer_glove")
      .setScale(0.55)
      .setDepth(85)
      .setVisible(false);

    // Loud Ink instruction box anchored near the active interactive target
    this.instructionArrow = this.add.graphics().setDepth(81);
    this.instructionBg = this.add.graphics();
    this.instructionLabel = this.add
      .text(0, 0, "", {
        fontFamily: '"Gochi Hand", cursive, sans-serif',
        fontSize: "30px",
        color: THEME.ink,
        align: "center",
      })
      .setOrigin(0.5);
    this.instructionBox = this.add
      .container(startX, 200, [this.instructionBg, this.instructionLabel])
      .setDepth(82)
      .setVisible(false);

    // Focus initial camera
    this.focusStation(this.activeStation, true);

    // Ready to drain any SSE events that arrived during async SVG rasterization!
    this.ready = true;
    const queued = this.pendingEvents.splice(0, this.pendingEvents.length);
    for (const ev of queued) {
      this.applyStreamEvent(ev);
    }

    this.input.on("pointerdown", () => {
      this.lastInteractionMs = this.time.now;
      this.pointerGlove.setVisible(false);
      soundEngine.unlock();
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cleanupScene();
    });
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      this.cleanupScene();
    });
  }

  private createModuleForStation(station: StationNumber): StationModule {
    switch (station) {
      case 1:
        return createStation1Sink(this.boil);
      case 2:
        return createStation3Dice(this.boil);
      case 3:
        return createStation2DjFaucet(this.boil);
      case 4:
        return createStation4Phone(this.boil);
      case 5:
        return createStation5Filter(this.boil);
      case 6:
        return createStation6Bacteria(this.boil);
      case 7:
        return createStation7Lottery(this.boil);
      case 8:
        return createStation8Wheel(this.boil);
      case 9:
        return createStation9Approval(this.boil);
      case 10:
        return createStation10Mail(this.boil);
      case 11:
        return createStation11Qr(this.boil);
    }
  }

  private makeContext(station: StationNumber): StationContext {
    const scene = this;
    return {
      scene,
      centerX: getStationCenterX(station),
      sessionId: scene.sessionId,
      previewMode: Boolean(scene.previewStation),
      get glassId() {
        return scene.selectedGlassId;
      },
      postAction: async (payload: Record<string, unknown>) => {
        if (scene.previewStation) return;
        try {
          await fetch("/api/act", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
        } catch {
          // Dev network hiccup ignored; real server failure shows in health/drawer
        }
      },
      markInteraction: () => {
        scene.lastInteractionMs = scene.time.now;
        scene.pointerGlove?.setVisible(false);
      },
      setTouchTarget: (pt: Pt | null) => {
        scene.touchTargets.set(station, pt);
      },
      setInstruction: (text: string | null) => {
        scene.instructions.set(station, text);
      },
      advanceToStation: (next: StationNumber) => {
        if (scene.previewStation) return;
        if (next > scene.activeStation) {
          scene.focusStation(next, false);
        }
      },
      playHit: (x: number, y: number, count = 24) => {
        scene.particles.burst(x, y, count, true);
        if (!prefersReducedMotion()) {
          scene.hitStopMs = 75;
          scene.cameras.main.shake(150, 0.006);
        }
      },
      getGulp: () => scene.gulp,
      onStationActive: () => scene.activeStation === station,
    };
  }

  private drawStationConnectors(activeStation: StationNumber): void {
    this.connectorGfx.clear();
    const color = getHairlineHex(activeStation);
    for (let s = 1; s < 11; s++) {
      const x1 = getStationCenterX(s as StationNumber) + 420;
      const x2 = getStationCenterX((s + 1) as StationNumber) - 420;
      const y = s % 2 === 0 ? 156 : 540;
      drawInkCurve(
        this.connectorGfx,
        [
          { x: x1, y },
          { x: (x1 + x2) / 2, y: y + (s % 2 === 0 ? 48 : -44) },
          { x: x2, y },
        ],
        LINE_WEIGHT.hairline,
        color
      );
    }
  }

  private focusStation(next: StationNumber, immediate: boolean): void {
    const prev = this.activeStation;
    this.activeStation = next;
    this.callbacks.onStationChange(next);
    this.lastInteractionMs = this.time.now;
    this.pointerGlove?.setVisible(false);

    // Show note only for active station
    this.stationNotes.forEach((note, st) => {
      note.setVisible(st === next);
    });

    const targetScrollX = getStationCenterX(next) - STAGE.width / 2;
    const nextColor = getStationBgHex(next);

    if (immediate || prefersReducedMotion()) {
      this.cameras.main.scrollX = targetScrollX;
      this.bgRect.setFillStyle(nextColor, 1);
      this.cameras.main.setBackgroundColor(getStationBgColor(next));
      this.drawStationConnectors(next);
      this.wipeGfx.clear();
    } else {
      // Inked circle wipe transition between flat station backgrounds
      const wipeState = { r: 0 };
      this.tweens.add({
        targets: wipeState,
        r: STAGE.width * 0.72,
        duration: 420,
        ease: "Cubic.easeOut",
        onUpdate: () => {
          this.wipeGfx.clear();
          this.wipeGfx.fillStyle(nextColor, 1);
          this.wipeGfx.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
          this.wipeGfx.fillCircle(STAGE.width / 2, STAGE.height / 2, wipeState.r);
          this.wipeGfx.strokeCircle(STAGE.width / 2, STAGE.height / 2, wipeState.r);
        },
        onComplete: () => {
          this.bgRect.setFillStyle(nextColor, 1);
          this.cameras.main.setBackgroundColor(getStationBgColor(next));
          this.drawStationConnectors(next);
          this.wipeGfx.clear();
        },
      });
      this.tweens.add({
        targets: this.cameras.main,
        scrollX: targetScrollX,
        duration: 540,
        ease: "Cubic.easeInOut",
      });
    }

    // Move the single Gulp hero onto the new station's floor mark
    // Stations 1 & 2 show a waiting person until an even roll on Station 2 turns them into Gulp the glass!
    if (this.gulp && (immediate || next !== prev)) {
      const gx = getStationCenterX(next) + GULP_DEFAULT_X_OFFSET[next];
      this.gulp.setShattered(false);
      this.gulp.setInverted(false);
      this.gulp.setArmsUp(next === 11);
      this.gulp.container.setVisible(next >= 3);
      this.gulp.moveTo(gx, STAGE.floorY, immediate);
    }

    // Hide postcard until rating:waiting fires for the glass on Station 11
    if (next !== 11 || this.runEndedEmpty) {
      this.postcardTimer?.remove(false);
      this.postcardTimer = null;
      this.ratingWaitingGlassId = null;
      this.callbacks.onShowPostcard(false);
    }
  }

  public dispatchStationInput(station: StationNumber, kind: string, payload?: unknown): void {
    if (!this.ready) return;
    this.lastInteractionMs = this.time.now;
    this.pointerGlove?.setVisible(false);
    const mod = this.modules.get(station);
    if (!mod) return;
    mod.onInput(kind, payload);
  }

  public applyStreamEvent(ev: StreamEvent): void {
    if (!this.ready) {
      this.pendingEvents.push(ev);
      return;
    }

    // Global snapshot & empty-run handling
    if (ev.type === "state:snapshot") {
      const st = ev.state;
      if (st.activeStation > this.activeStation && !this.previewStation) {
        this.focusStation(st.activeStation, false);
      }
      if (st.clones.length > 0 && st.selectedGlassId) {
        this.selectedGlassId = st.selectedGlassId;
        this.callbacks.onSelectGlass(st.selectedGlassId);
      }
      return;
    }

    if (ev.type === "run:ended_empty") {
      this.runEndedEmpty = true;
      this.postcardTimer?.remove(false);
      this.postcardTimer = null;
      this.ratingWaitingGlassId = null;
      this.callbacks.onShowPostcard(false);
      this.callbacks.onRunEndedEmpty?.();
      this.showEmptyRunCircle();
      return;
    }

    if (ev.type === "lottery:spun") {
      // Forward clone roster to Stations 7, 8, and 9 so split-test runs on every clone!
      this.modules.get(7)?.onEvent(ev);
      this.modules.get(8)?.onEvent(ev);
      this.modules.get(9)?.onEvent(ev);
      if (ev.clones[0]) {
        this.selectedGlassId = ev.clones[0].glassId;
        this.callbacks.onSelectGlass(this.selectedGlassId);
      }
      return;
    }

    if (ev.type === "approval:waiting") {
      this.selectedGlassId = ev.glassId;
      this.callbacks.onSelectGlass(ev.glassId);
      this.modules.get(9)?.onEvent(ev);
      if (!this.previewStation && this.activeStation < 8) {
        this.focusStation(9, false);
      }
      return;
    }

    if (ev.type === "approval:decided") {
      this.modules.get(9)?.onEvent(ev);
      if (ev.approved) {
        this.selectedGlassId = ev.glassId;
        this.callbacks.onSelectGlass(ev.glassId);
      }
      return;
    }

    if (ev.type === "mail:started") {
      this.selectedGlassId = ev.glassId;
      this.callbacks.onSelectGlass(ev.glassId);
      this.modules.get(10)?.onEvent(ev);
      if (!this.previewStation && this.activeStation < 10) {
        this.focusStation(10, false);
      }
      return;
    }

    if (ev.type === "mail:delivered") {
      this.selectedGlassId = ev.glassId;
      this.callbacks.onSelectGlass(ev.glassId);
      this.modules.get(10)?.onEvent(ev);
      return;
    }

    if (ev.type === "station11:served") {
      this.runEndedEmpty = false;
      this.selectedGlassId = ev.glassId;
      this.callbacks.onSelectGlass(ev.glassId);
      if (!this.previewStation && this.activeStation < 11) {
        this.focusStation(11, false);
      }
      this.modules.get(11)?.onEvent(ev);
      return;
    }

    if (ev.type === "rating:waiting") {
      if (this.previewStation && this.previewStation !== 11) return;
      this.ratingWaitingGlassId = ev.glassId;
      this.postcardTimer?.remove(false);
      this.postcardTimer = this.time.delayedCall(1500, () => {
        if (this.runEndedEmpty || this.ratingWaitingGlassId !== ev.glassId) return;
        this.selectedGlassId = ev.glassId;
        this.callbacks.onSelectGlass(ev.glassId);
        this.callbacks.onShowPostcard(true);
      });
      this.modules.get(11)?.onEvent(ev);
      return;
    }

    const owner = getEventStation(ev);
    if (!owner) return;

    // Ignore stale events aimed at earlier stations (forward-only stage!)
    if (!this.previewStation && owner < this.activeStation) return;

    // In preview mode, only route to the previewed station
    if (this.previewStation && owner !== this.previewStation) return;

    this.modules.get(owner)?.onEvent(ev);
  }

  private showEmptyRunCircle(): void {
    this.emptyBanner?.destroy();
    const cx = getStationCenterX(this.activeStation);
    const c = this.add.container(cx, 380).setDepth(95).setSize(220, 220).setInteractive({ useHandCursor: true });
    const g = this.add.graphics();
    g.fillStyle(THEME_HEX.ink, 1);
    g.fillCircle(8, 8, 96);
    g.fillStyle(THEME_HEX.sunflower, 1);
    g.lineStyle(LINE_WEIGHT.main, THEME_HEX.ink, 1);
    g.fillCircle(0, 0, 96);
    g.strokeCircle(0, 0, 96);
    // Hand-drawn replay arc icon
    g.lineStyle(10, THEME_HEX.ink, 1);
    g.beginPath();
    g.arc(0, 0, 42, -Math.PI * 0.85, Math.PI * 0.65, false);
    g.strokePath();
    g.fillStyle(THEME_HEX.ink, 1);
    g.fillTriangle(-44, -22, -14, -46, -12, -8);
    c.add(g);
    c.on("pointerdown", () => {
      window.dispatchEvent(new Event("glass:replay"));
    });
    this.emptyBanner = c;
  }

  public update(time: number, delta: number): void {
    if (!this.ready) return;

    // Hit-stop freeze frame (~75ms) keeps impact punches crisp
    if (this.hitStopMs > 0) {
      this.hitStopMs -= delta;
      this.particles.update(delta);
      return;
    }

    this.boil.update(delta);
    this.particles.update(delta);
    this.gulp.update(time, delta);

    const activeMod = this.modules.get(this.activeStation);
    activeMod?.update(time, delta);

    // Instruction box pointing directly at the active interactive part
    const target = this.touchTargets.get(this.activeStation);
    const customText = this.instructions.has(this.activeStation)
      ? this.instructions.get(this.activeStation)
      : STATION_INSTRUCTIONS[this.activeStation];

    if (target && customText && !this.runEndedEmpty) {
      if (this.instructionLabel.text !== customText) {
        this.instructionLabel.setText(customText);
        const padX = 28;
        const padY = 14;
        const w = Math.max(220, this.instructionLabel.width + padX * 2);
        const h = this.instructionLabel.height + padY * 2;
        this.instructionBg.clear();
        // Hard ink shadow
        this.instructionBg.fillStyle(THEME_HEX.ink, 1);
        this.instructionBg.fillRoundedRect(-w / 2 + 6, -h / 2 + 6, w, h, 14);
        // Flat sunflower fill with thick ink stroke
        this.instructionBg.fillStyle(THEME_HEX.sunflower, 1);
        this.instructionBg.lineStyle(LINE_WEIGHT.inner + 1, THEME_HEX.ink, 1);
        this.instructionBg.fillRoundedRect(-w / 2, -h / 2, w, h, 14);
        this.instructionBg.strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
      }

      const cx = getStationCenterX(this.activeStation);
      const bob = Math.sin(time * 0.005) * 6;
      const boxW = this.instructionLabel.width + 56;
      const minX = cx - STAGE.width / 2 + boxW / 2 + 36;
      const maxX = cx + STAGE.width / 2 - boxW / 2 - 36;
      const placeBelow = target.y < 230;
      const bx = Phaser.Math.Clamp(target.x, minX, maxX);
      const by = placeBelow
        ? Math.min(STAGE.floorY - 80, target.y + 135) + bob
        : Math.max(125, target.y - 145) + bob;

      this.instructionBox.setVisible(true).setPosition(bx, by).setAngle(-2);

      // Hand-inked arrow connecting box edge to target
      const startY = placeBelow ? by - 36 : by + 36;
      const endY = placeBelow ? target.y + 62 : target.y - 68;
      this.instructionArrow.clear();
      this.instructionArrow.setVisible(true);
      drawInkCurve(
        this.instructionArrow,
        [
          { x: bx, y: startY },
          { x: (bx + target.x) / 2 + 12, y: (startY + endY) / 2 },
          { x: target.x, y: endY },
        ],
        LINE_WEIGHT.inner + 1,
        THEME_HEX.ink
      );
      // Arrowhead
      const dir = placeBelow ? -1 : 1;
      this.instructionArrow.fillStyle(THEME_HEX.ink, 1);
      this.instructionArrow.fillTriangle(
        target.x - 13,
        endY - dir * 16,
        target.x + 13,
        endY - dir * 16,
        target.x,
        endY + dir * 4
      );
    } else {
      this.instructionBox.setVisible(false);
      this.instructionArrow.clear();
      this.instructionArrow.setVisible(false);
    }

    // 4s idle pointer glove hint
    if (target && !this.runEndedEmpty && time - this.lastInteractionMs > 4000) {
      this.pointerGlove.setVisible(true);
      this.pointerGlove.setPosition(
        target.x + 28,
        target.y + 38 + Math.sin(time * 0.008) * 14
      );
      this.pointerGlove.setAngle(-12 + Math.sin(time * 0.006) * 6);
    } else if (this.pointerGlove.visible) {
      this.pointerGlove.setVisible(false);
    }
  }

  private cleanupScene(): void {
    this.ready = false;
    this.postcardTimer?.remove(false);
    this.postcardTimer = null;
    this.ratingWaitingGlassId = null;
    this.modules.forEach((m) => m.destroy());
    this.modules.clear();
    this.stationNotes.forEach((n) => n.destroy());
    this.stationNotes.clear();
    this.emptyBanner?.destroy();
    this.particles?.destroy();
    this.boil.clear();
  }
}
