/**
 * Single-source-of-truth design tokens for "Empat Puluh Hari di Venesia".
 * Strict metric scale: 1 Three.js unit = 1 meter.
 */

export const FILM_CONFIG = {
  width: 1920,
  height: 1080,
  fps: 24,
  letterboxBarHeight: 138, // 2.39:1 theatrical matte inside 1920x1080
} as const;

export const SCALE = {
  doctorHeight: 1.78,
  doctorEyeLevel: 1.62,
  doctorStrideLength: 1.18,
  doorHeight: 2.35,
  quayHeight: 0.85,
  canalHalfWidth: 4.2,
  quayWalkwayWidth: 4.6,
  bridgeZ: 4.0,
  bridgeSpan: 9.6,
  bridgeWidth: 3.1,
  bridgeApexY: 2.65,
  shipLength: 14.5,
  shipBeam: 4.8,
} as const;

export const LANDMARKS = {
  // Arched stone canal bridge (Ponte di Pietra)
  bridgeCenter: [0, 0, 4.0] as const,
  // East quay walkway center X & stone edge
  eastQuayEdgeX: 4.2,
  eastQuayCenterX: 6.4,
  eastFacadeX: 8.8,
  // West quay walkway center X & stone edge
  westQuayEdgeX: -4.2,
  westQuayCenterX: -6.4,
  westFacadeX: -8.8,
  // Harbour quarantine decree board & wax-sealed scroll on East Quay near lagoon mouth
  decreePost: [4.85, 0.85, -1.6] as const,
  // Moored medieval merchant cog ships in the Venetian lagoon
  heroShip: [-0.6, 0, -18.5] as const,
  sisterShipLeft: [-16.5, 0, -34.0] as const,
  sisterShipRight: [16.0, 0, -40.0] as const,
  // Distant Venetian lagoon skyline silhouettes
  campanile: [-26.0, 0, -76.0] as const,
  basilica: [15.0, 0, -80.0] as const,
  // Quay lantern posts along both embankments (world coordinates at quay surface y = 0.85)
  quayLamps: [
    { pos: [4.55, 0.85, -3.2] as const, side: "east" as const, isHero: true },
    { pos: [4.55, 0.85, 1.4] as const, side: "east" as const, isHero: true },
    { pos: [4.55, 0.85, 9.5] as const, side: "east" as const, isHero: false },
    { pos: [4.55, 0.85, 17.5] as const, side: "east" as const, isHero: false },
    { pos: [-4.55, 0.85, -2.5] as const, side: "west" as const, isHero: false },
    { pos: [-4.55, 0.85, 6.8] as const, side: "west" as const, isHero: true },
    { pos: [-4.55, 0.85, 14.5] as const, side: "west" as const, isHero: false },
  ],
} as const;

export const PALETTE = {
  // Act 1–2 Nocturnal Sea Fog
  nightZenith: "#09101a",
  nightMidSky: "#152230",
  nightHorizon: "#273745",
  nightFog: "#17232e",

  // Act 3 Adriatic Dawn Climax
  dawnZenith: "#1c2f48",
  dawnMidSky: "#58687c",
  dawnHorizon: "#e69f5c",
  dawnSunCore: "#ffe4b5",
  dawnFog: "#8b7260",

  // Venetian Architecture & Stone
  istrianStone: "#7d776d",
  istrianStoneDark: "#45423d",
  cobbleWet: "#36393c",
  waterlineMoss: "#252d25",
  terracottaWall: "#7d4d3d",
  ochrePlaster: "#8f6f4c",
  agedPlaster: "#7a6f62",
  timberDark: "#2d2018",
  shutterGreen: "#2b3b34",
  roofTile: "#693b2d",

  // Canal & Lagoon Water
  waterDeep: "#07131a",
  waterShallow: "#152b34",

  // Hero Character (Il Medico / Plague Doctor)
  coatLeather: "#1b1918",
  coatHighlight: "#382c24",
  mantleCloth: "#232122",
  beakLeather: "#2c241d",
  beakStitch: "#5e4c3a",
  brassAged: "#b88e48",
  brassBright: "#dcb467",
  goggleGlass: "#1a2830",
  gloveLeather: "#221b17",
  caneOak: "#47301f",

  // Ships & Props
  tarredHull: "#241b15",
  weatheredOak: "#4a3627",
  sailCanvas: "#a39175",
  quarantineOchre: "#c9923a",
  waxCrimson: "#94211d",
  parchment: "#d8c6a3",
  ironDark: "#242629",

  // Motivated Practical Light Colors
  lanternWarm: "#ffb354",
  lanternFlame: "#ffe2a6",
  windowAmber: "#e6953e",
  moonKeyCool: "#7ca2c4",
  dawnSunKey: "#ffbe73",
} as const;

/**
 * Deterministic bridge walkway height as a function of X across Ponte di Pietra.
 * Smooth stone arch rising from quayHeight (0.85m) at |x| >= 4.7m to bridgeApexY (2.65m) at x = 0.
 */
export function getBridgeSurfaceY(x: number): number {
  const halfSpan = SCALE.bridgeSpan * 0.5; // 4.8m
  const nx = Math.min(1, Math.abs(x) / halfSpan);
  const arch = Math.cos(nx * Math.PI * 0.5);
  return SCALE.quayHeight + (SCALE.bridgeApexY - SCALE.quayHeight) * arch * arch;
}

/**
 * Deterministic seeded PRNG (mulberry32) — zero Math.random() anywhere in the film.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
