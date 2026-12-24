export const THEME = {
  ink: "#22160F",
  paper: "#FFF8EA",
  tomato: "#FF4A2B",
  ultramarine: "#2A3CFF",
  bubblegum: "#FF6FB5",
  sunflower: "#FFC400",
  kelly: "#13B95B",
  aqua: "#23D5E8",
  mud: "#8A5A2B",
} as const;

export type ThemeColorKey = keyof typeof THEME;

export const THEME_HEX = {
  ink: 0x22160f,
  paper: 0xfff8ea,
  tomato: 0xff4a2b,
  ultramarine: 0x2a3cff,
  bubblegum: 0xff6fb5,
  sunflower: 0xffc400,
  kelly: 0x13b95b,
  aqua: 0x23d5e8,
  mud: 0x8a5a2b,
} as const;

export const LINE_WEIGHT = {
  main: 9,
  mainMin: 6,
  mainMax: 12,
  inner: 5,
  hairline: 2.5,
} as const;

export const STAGE = {
  width: 1920,
  height: 828,
  floorY: 720,
  spacing: 1150,
} as const;

export const STATION_BG_KEY = {
  1: "tomato",
  2: "kelly",
  3: "ultramarine",
  4: "bubblegum",
  5: "ultramarine",
  6: "aqua",
  7: "tomato",
  8: "ultramarine",
  9: "bubblegum",
  10: "aqua",
  11: "tomato",
} as const satisfies Record<number, ThemeColorKey>;

export function getStationBgColor(station: number): string {
  const key = STATION_BG_KEY[station as keyof typeof STATION_BG_KEY] ?? "tomato";
  return THEME[key];
}

export function getStationBgHex(station: number): number {
  const key = STATION_BG_KEY[station as keyof typeof STATION_BG_KEY] ?? "tomato";
  return THEME_HEX[key];
}

/** On ultramarine, hairlines are paper colored. */
export function getHairlineColor(station: number): string {
  const key = STATION_BG_KEY[station as keyof typeof STATION_BG_KEY] ?? "tomato";
  return key === "ultramarine" ? THEME.paper : THEME.ink;
}

export function getHairlineHex(station: number): number {
  const key = STATION_BG_KEY[station as keyof typeof STATION_BG_KEY] ?? "tomato";
  return key === "ultramarine" ? THEME_HEX.paper : THEME_HEX.ink;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Generates CSS custom properties exclusively from THEME so no other color exists.
 */
export function applyThemeCssVars(root: HTMLElement = document.documentElement): void {
  root.style.setProperty("--ink", THEME.ink);
  root.style.setProperty("--paper", THEME.paper);
  root.style.setProperty("--tomato", THEME.tomato);
  root.style.setProperty("--ultramarine", THEME.ultramarine);
  root.style.setProperty("--bubblegum", THEME.bubblegum);
  root.style.setProperty("--sunflower", THEME.sunflower);
  root.style.setProperty("--kelly", THEME.kelly);
  root.style.setProperty("--aqua", THEME.aqua);
  root.style.setProperty("--mud", THEME.mud);
}
