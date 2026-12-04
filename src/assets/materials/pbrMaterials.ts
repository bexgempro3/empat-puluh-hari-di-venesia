import * as THREE from "three";
import { mulberry32, PALETTE } from "../../data/design-tokens";

export interface MaterialBundle {
  istrianStone: THREE.MeshStandardMaterial;
  wetCobble: THREE.MeshStandardMaterial;
  waterlineStone: THREE.MeshStandardMaterial;
  terracottaWall: THREE.MeshStandardMaterial;
  ochreWall: THREE.MeshStandardMaterial;
  agedPlaster: THREE.MeshStandardMaterial;
  roofTile: THREE.MeshStandardMaterial;
  shutterWood: THREE.MeshStandardMaterial;
  tarredHull: THREE.MeshStandardMaterial;
  weatheredOak: THREE.MeshStandardMaterial;
  waxedLeather: THREE.MeshStandardMaterial;
  mantleCloth: THREE.MeshStandardMaterial;
  beakLeather: THREE.MeshStandardMaterial;
  agedBrass: THREE.MeshStandardMaterial;
  ironDark: THREE.MeshStandardMaterial;
  waxCrimson: THREE.MeshPhysicalMaterial;
  goggleGlass: THREE.MeshPhysicalMaterial;
  decreeBoard: THREE.MeshStandardMaterial;
  parchmentScroll: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function toTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function paintNoiseBlots(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rng: () => number,
  count: number,
  colors: string[],
  minR: number,
  maxR: number,
  alpha: number
): void {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = minR + rng() * (maxR - minR);
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    ctx.globalAlpha = alpha * (0.4 + rng() * 0.6);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function buildStoneBlockTextures(
  seed: number,
  baseHex: string,
  darkHex: string,
  lightHex: string,
  cols: number,
  rows: number,
  wetPuddles: boolean,
  repeatX: number,
  repeatY: number,
  textures: THREE.Texture[]
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const rng = mulberry32(seed);

  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cRgh, ctxRgh] = makeCanvas(size, size);
  const [cBmp, ctxBmp] = makeCanvas(size, size);

  // Mortar background
  ctxCol.fillStyle = darkHex;
  ctxCol.fillRect(0, 0, size, size);
  ctxRgh.fillStyle = "#e6e6e6"; // rough mortar
  ctxRgh.fillRect(0, 0, size, size);
  ctxBmp.fillStyle = "#222222"; // recessed seam
  ctxBmp.fillRect(0, 0, size, size);

  const bw = size / cols;
  const bh = size / rows;
  const mortar = Math.max(2, Math.round(size * 0.009));

  for (let r = 0; r < rows; r++) {
    const rowOffset = r % 2 === 1 ? bw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + rowOffset + mortar * 0.5;
      const y = r * bh + mortar * 0.5;
      const w = bw - mortar;
      const h = bh - mortar;
      const shade = rng();

      ctxCol.fillStyle = shade < 0.3 ? darkHex : shade > 0.72 ? lightHex : baseHex;
      ctxCol.fillRect(x, y, w, h);

      // Subtle bevel edge highlight on top of block
      ctxCol.fillStyle = "rgba(255,248,236,0.08)";
      ctxCol.fillRect(x, y, w, 2);
      ctxCol.fillStyle = "rgba(0,0,0,0.16)";
      ctxCol.fillRect(x, y + h - 3, w, 3);

      // Roughness per stone
      const rVal = Math.round(135 + rng() * 75);
      ctxRgh.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      ctxRgh.fillRect(x, y, w, h);

      // Bump per stone
      const bVal = Math.round(170 + rng() * 65);
      ctxBmp.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      ctxBmp.fillRect(x, y, w, h);
    }
  }

  // Organic grime & surface pitting
  paintNoiseBlots(ctxCol, size, size, rng, 280, ["#1c211c", "#4d4a44", "#9c9488"], 4, 24, 0.14);
  paintNoiseBlots(ctxBmp, size, size, rng, 340, ["#666666", "#dddddd"], 2, 10, 0.18);

  // Damp rain puddles on wet cobblestones (dramatic specular reflection breakup!)
  if (wetPuddles) {
    for (let p = 0; p < 14; p++) {
      const px = rng() * size;
      const py = rng() * size;
      const rx = 28 + rng() * 65;
      const ry = 22 + rng() * 52;
      const gradR = ctxRgh.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
      gradR.addColorStop(0, "rgba(18,18,18,0.92)"); // mirror-wet center
      gradR.addColorStop(0.65, "rgba(55,55,55,0.65)");
      gradR.addColorStop(1, "rgba(160,160,160,0)");
      ctxRgh.fillStyle = gradR;
      ctxRgh.beginPath();
      ctxRgh.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      ctxRgh.fill();

      // Darken wet stone albedo slightly
      const gradC = ctxCol.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
      gradC.addColorStop(0, "rgba(8,12,16,0.38)");
      gradC.addColorStop(1, "rgba(8,12,16,0)");
      ctxCol.fillStyle = gradC;
      ctxCol.beginPath();
      ctxCol.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctxCol.fill();
    }
  }

  const map = toTexture(cCol, true, repeatX, repeatY);
  const roughnessMap = toTexture(cRgh, false, repeatX, repeatY);
  const bumpMap = toTexture(cBmp, false, repeatX, repeatY);
  textures.push(map, roughnessMap, bumpMap);
  return { map, roughnessMap, bumpMap };
}

function buildStuccoTextures(
  seed: number,
  baseHex: string,
  accentHex: string,
  textures: THREE.Texture[]
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const rng = mulberry32(seed);
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cRgh, ctxRgh] = makeCanvas(size, size);
  const [cBmp, ctxBmp] = makeCanvas(size, size);

  ctxCol.fillStyle = baseHex;
  ctxCol.fillRect(0, 0, size, size);
  ctxRgh.fillStyle = "#c8c8c8";
  ctxRgh.fillRect(0, 0, size, size);
  ctxBmp.fillStyle = "#909090";
  ctxBmp.fillRect(0, 0, size, size);

  // Layered aged Venetian plaster patches
  paintNoiseBlots(ctxCol, size, size, rng, 180, [accentHex, "#4d3e35", "#9d8d79"], 10, 56, 0.16);
  paintNoiseBlots(ctxRgh, size, size, rng, 140, ["#999999", "#ececec"], 12, 48, 0.25);
  paintNoiseBlots(ctxBmp, size, size, rng, 260, ["#606060", "#c8c8c8"], 4, 24, 0.22);

  // Subtle vertical rain streaks from eaves
  for (let i = 0; i < 45; i++) {
    const x = rng() * size;
    const h = 80 + rng() * 300;
    const g = ctxCol.createLinearGradient(x, 0, x, h);
    g.addColorStop(0, "rgba(18,20,20,0.28)");
    g.addColorStop(1, "rgba(18,20,20,0)");
    ctxCol.fillStyle = g;
    ctxCol.fillRect(x, 0, 2 + rng() * 5, h);
  }

  // Ground / canal waterline moss & damp patina along bottom 22% (UV y=0 -> canvas bottom!)
  const patina = ctxCol.createLinearGradient(0, size * 0.72, 0, size);
  patina.addColorStop(0, "rgba(22,30,24,0)");
  patina.addColorStop(0.55, "rgba(24,33,26,0.45)");
  patina.addColorStop(1, "rgba(16,23,19,0.85)");
  ctxCol.fillStyle = patina;
  ctxCol.fillRect(0, size * 0.72, size, size * 0.28);

  const dampRgh = ctxRgh.createLinearGradient(0, size * 0.76, 0, size);
  dampRgh.addColorStop(0, "rgba(80,80,80,0)");
  dampRgh.addColorStop(1, "rgba(60,60,60,0.65)");
  ctxRgh.fillStyle = dampRgh;
  ctxRgh.fillRect(0, size * 0.76, size, size * 0.24);

  const map = toTexture(cCol, true, 1, 1);
  const roughnessMap = toTexture(cRgh, false, 1, 1);
  const bumpMap = toTexture(cBmp, false, 1, 1);
  textures.push(map, roughnessMap, bumpMap);
  return { map, roughnessMap, bumpMap };
}

function buildWoodPlankTextures(
  seed: number,
  baseHex: string,
  grainHex: string,
  planks: number,
  repeatX: number,
  repeatY: number,
  textures: THREE.Texture[]
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const rng = mulberry32(seed);
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cRgh, ctxRgh] = makeCanvas(size, size);
  const [cBmp, ctxBmp] = makeCanvas(size, size);

  ctxCol.fillStyle = baseHex;
  ctxCol.fillRect(0, 0, size, size);
  ctxRgh.fillStyle = "#b8b8b8";
  ctxRgh.fillRect(0, 0, size, size);
  ctxBmp.fillStyle = "#888888";
  ctxBmp.fillRect(0, 0, size, size);

  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    ctxCol.fillStyle = rng() > 0.5 ? "rgba(0,0,0,0.12)" : "rgba(255,235,205,0.06)";
    ctxCol.fillRect(0, y0, size, ph);

    // Horizontal wood grain streaks
    for (let g = 0; g < 22; g++) {
      const gy = y0 + rng() * ph;
      ctxCol.strokeStyle = grainHex;
      ctxCol.globalAlpha = 0.14 + rng() * 0.22;
      ctxCol.lineWidth = 1 + rng() * 2.2;
      ctxCol.beginPath();
      ctxCol.moveTo(0, gy);
      ctxCol.bezierCurveTo(size * 0.33, gy + (rng() - 0.5) * 6, size * 0.66, gy + (rng() - 0.5) * 6, size, gy);
      ctxCol.stroke();

      ctxBmp.strokeStyle = rng() > 0.5 ? "#505050" : "#b8b8b8";
      ctxBmp.globalAlpha = 0.28;
      ctxBmp.beginPath();
      ctxBmp.moveTo(0, gy);
      ctxBmp.lineTo(size, gy);
      ctxBmp.stroke();
    }
    ctxCol.globalAlpha = 1;
    ctxBmp.globalAlpha = 1;

    // Dark tarred caulk seam between planks
    ctxCol.fillStyle = "#120d0a";
    ctxCol.fillRect(0, y0, size, 3);
    ctxBmp.fillStyle = "#181818";
    ctxBmp.fillRect(0, y0, size, 3);
    ctxRgh.fillStyle = "#666666";
    ctxRgh.fillRect(0, y0, size, 3);
  }

  const map = toTexture(cCol, true, repeatX, repeatY);
  const roughnessMap = toTexture(cRgh, false, repeatX, repeatY);
  const bumpMap = toTexture(cBmp, false, repeatX, repeatY);
  textures.push(map, roughnessMap, bumpMap);
  return { map, roughnessMap, bumpMap };
}

function buildLeatherTextures(
  seed: number,
  baseHex: string,
  wornHex: string,
  stitched: boolean,
  textures: THREE.Texture[]
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const rng = mulberry32(seed);
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cRgh, ctxRgh] = makeCanvas(size, size);
  const [cBmp, ctxBmp] = makeCanvas(size, size);

  ctxCol.fillStyle = baseHex;
  ctxCol.fillRect(0, 0, size, size);
  ctxRgh.fillStyle = "#7c7c7c"; // waxed sheen
  ctxRgh.fillRect(0, 0, size, size);
  ctxBmp.fillStyle = "#808080";
  ctxBmp.fillRect(0, 0, size, size);

  // Subtle oiled leather pebble grain & worn edge patina
  paintNoiseBlots(ctxCol, size, size, rng, 220, [wornHex, "#110f0e"], 6, 36, 0.16);
  paintNoiseBlots(ctxRgh, size, size, rng, 260, ["#4a4a4a", "#a6a6a6"], 8, 32, 0.25);
  paintNoiseBlots(ctxBmp, size, size, rng, 950, ["#585858", "#b5b5b5"], 1.5, 4.5, 0.28);

  // Subtle folded creases
  for (let i = 0; i < 24; i++) {
    const x1 = rng() * size;
    const y1 = rng() * size;
    ctxCol.strokeStyle = wornHex;
    ctxCol.globalAlpha = 0.16;
    ctxCol.lineWidth = 2;
    ctxCol.beginPath();
    ctxCol.moveTo(x1, y1);
    ctxCol.quadraticCurveTo(x1 + (rng() - 0.5) * 90, y1 + 40, x1 + (rng() - 0.5) * 70, y1 + 95);
    ctxCol.stroke();
  }
  ctxCol.globalAlpha = 1;

  if (stitched) {
    // Hand-stitched seam detail running along beak center
    ctxCol.strokeStyle = PALETTE.beakStitch;
    ctxCol.lineWidth = 3;
    ctxCol.setLineDash([8, 7]);
    ctxCol.beginPath();
    ctxCol.moveTo(size * 0.5, 0);
    ctxCol.lineTo(size * 0.5, size);
    ctxCol.stroke();
    ctxCol.setLineDash([]);

    ctxBmp.strokeStyle = "#f0f0f0";
    ctxBmp.lineWidth = 4;
    ctxBmp.setLineDash([8, 7]);
    ctxBmp.beginPath();
    ctxBmp.moveTo(size * 0.5, 0);
    ctxBmp.lineTo(size * 0.5, size);
    ctxBmp.stroke();
    ctxBmp.setLineDash([]);
  }

  const map = toTexture(cCol, true, 1, 1);
  const roughnessMap = toTexture(cRgh, false, 1, 1);
  const bumpMap = toTexture(cBmp, false, 1, 1);
  textures.push(map, roughnessMap, bumpMap);
  return { map, roughnessMap, bumpMap };
}

function buildDecreeBoardTexture(textures: THREE.Texture[]): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const rng = mulberry32(4040);
  const [c, ctx] = makeCanvas(w, h);

  // Aged dark Venetian oak planks
  ctx.fillStyle = "#342419";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) {
    const y = i * (h / 4);
    ctx.fillStyle = i % 2 === 0 ? "rgba(0,0,0,0.12)" : "rgba(255,220,175,0.05)";
    ctx.fillRect(0, y, w, h / 4);
    ctx.fillStyle = "#160e09";
    ctx.fillRect(0, y, w, 4);
  }
  paintNoiseBlots(ctx, w, h, rng, 180, ["#1d140e", "#523b29"], 8, 42, 0.18);

  // Carved weathered ochre border frame
  ctx.strokeStyle = "#b58b4e";
  ctx.lineWidth = 10;
  ctx.strokeRect(26, 26, w - 52, h - 52);
  ctx.strokeStyle = "rgba(181,139,78,0.45)";
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // Bold weathered Roman numeral XL & QUARANTA GIORNI inscription
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#e6cfa4";
  ctx.font = "bold 175px Georgia, serif";
  ctx.fillText("XL", w * 0.5, h * 0.37);

  ctx.fillStyle = "#d9b87c";
  ctx.font = "600 54px Georgia, serif";
  ctx.fillText("QUARANTA GIORNI", w * 0.5, h * 0.68);

  ctx.fillStyle = "rgba(220,196,154,0.72)";
  ctx.font = "italic 30px Georgia, serif";
  ctx.fillText("PORTO DI VENEZIA · DECRETO SANITÀ", w * 0.5, h * 0.83);

  // Iron nail heads & subtle rain grime over lettering
  for (const [nx, ny] of [[56, 56], [w - 56, 56], [56, h - 56], [w - 56, h - 56]]) {
    ctx.fillStyle = "#18191b";
    ctx.beginPath();
    ctx.arc(nx, ny, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  paintNoiseBlots(ctx, w, h, rng, 70, ["#1b1510"], 10, 38, 0.14);

  const tex = toTexture(c, true, 1, 1);
  textures.push(tex);
  return tex;
}

function buildParchmentTexture(textures: THREE.Texture[]): THREE.CanvasTexture {
  const w = 512;
  const h = 640;
  const rng = mulberry32(1377);
  const [c, ctx] = makeCanvas(w, h);

  ctx.fillStyle = PALETTE.parchment;
  ctx.fillRect(0, 0, w, h);
  paintNoiseBlots(ctx, w, h, rng, 140, ["#b89f74", "#e8d9bc", "#8f744c"], 12, 60, 0.22);

  // Dark aged parchment edges
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.22, w * 0.5, h * 0.5, w * 0.68);
  grad.addColorStop(0, "rgba(70,48,24,0)");
  grad.addColorStop(1, "rgba(55,36,16,0.48)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Medieval script lines (calligraphic impression)
  ctx.fillStyle = "#3a2819";
  ctx.textAlign = "center";
  ctx.font = "bold 36px Georgia, serif";
  ctx.fillText("ORDINE DEL DOGE", w * 0.5, 92);

  ctx.strokeStyle = "#4b3522";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(80, 118);
  ctx.lineTo(w - 80, 118);
  ctx.stroke();

  ctx.strokeStyle = "rgba(52,36,22,0.72)";
  ctx.lineWidth = 4;
  for (let row = 0; row < 10; row++) {
    const y = 160 + row * 34;
    let x = 76;
    while (x < w - 95) {
      const seg = 22 + rng() * 54;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + seg * 0.5, y + (rng() - 0.5) * 8, Math.min(w - 76, x + seg), y);
      ctx.stroke();
      x += seg + 12;
    }
  }

  const tex = toTexture(c, true, 1, 1);
  textures.push(tex);
  return tex;
}

function buildContactShadowTexture(textures: THREE.Texture[]): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(4,7,10,0.72)");
  grad.addColorStop(0.5, "rgba(4,7,10,0.34)");
  grad.addColorStop(1, "rgba(4,7,10,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = toTexture(c, true, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(tex);
  return tex;
}

/**
 * Create the complete shared PBR material library ONCE per <ThreeCanvas> lifecycle.
 */
export function createVeniceMaterials(): MaterialBundle {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const stoneTex = buildStoneBlockTextures(101, "#7b756b", "#494640", "#979084", 4, 8, false, 2, 2, textures);
  const cobbleTex = buildStoneBlockTextures(202, "#46494c", "#262a2d", "#5e6165", 8, 12, true, 3, 6, textures);
  const waterStoneTex = buildStoneBlockTextures(303, "#363c35", "#1c221d", "#4c5149", 5, 6, true, 2, 1, textures);
  const terraTex = buildStuccoTextures(404, PALETTE.terracottaWall, "#63382c", textures);
  const ochreTex = buildStuccoTextures(505, PALETTE.ochrePlaster, "#6f5235", textures);
  const plasterTex = buildStuccoTextures(606, PALETTE.agedPlaster, "#575046", textures);
  const roofTex = buildStoneBlockTextures(707, PALETTE.roofTile, "#48261c", "#834c3b", 6, 10, false, 3, 3, textures);
  const tarOakTex = buildWoodPlankTextures(808, PALETTE.tarredHull, "#120c08", 8, 2, 2, textures);
  const oakTex = buildWoodPlankTextures(909, PALETTE.weatheredOak, "#261810", 6, 2, 2, textures);
  const coatTex = buildLeatherTextures(1010, "#191716", "#2f2722", false, textures);
  // Historically authentic weathered bone-ivory Venetian plague mask leather/gesso -> razor-sharp silhouette contrast!
  const beakTex = buildLeatherTextures(1111, "#cfc1a8", "#96856c", true, textures);
  const decreeMap = buildDecreeBoardTexture(textures);
  const parchmentMap = buildParchmentTexture(textures);
  const contactMap = buildContactShadowTexture(textures);

  const istrianStone = reg(
    new THREE.MeshStandardMaterial({
      ...stoneTex,
      roughness: 0.88,
      metalness: 0.04,
      bumpScale: 0.045,
    })
  );

  const wetCobble = reg(
    new THREE.MeshStandardMaterial({
      ...cobbleTex,
      roughness: 0.85,
      metalness: 0.08,
      bumpScale: 0.05,
      envMapIntensity: 1.35,
    })
  );

  const waterlineStone = reg(
    new THREE.MeshStandardMaterial({
      ...waterStoneTex,
      roughness: 0.58,
      metalness: 0.06,
      bumpScale: 0.055,
    })
  );

  const terracottaWall = reg(
    new THREE.MeshStandardMaterial({
      ...terraTex,
      roughness: 0.9,
      metalness: 0.02,
      bumpScale: 0.035,
    })
  );

  const ochreWall = reg(
    new THREE.MeshStandardMaterial({
      ...ochreTex,
      roughness: 0.9,
      metalness: 0.02,
      bumpScale: 0.035,
    })
  );

  const agedPlaster = reg(
    new THREE.MeshStandardMaterial({
      ...plasterTex,
      roughness: 0.92,
      metalness: 0.02,
      bumpScale: 0.03,
    })
  );

  const roofTile = reg(
    new THREE.MeshStandardMaterial({
      ...roofTex,
      roughness: 0.86,
      metalness: 0.03,
      bumpScale: 0.04,
    })
  );

  const shutterWood = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.shutterGreen,
      roughnessMap: oakTex.roughnessMap,
      bumpMap: oakTex.bumpMap,
      roughness: 0.84,
      metalness: 0.04,
      bumpScale: 0.03,
    })
  );

  const tarredHull = reg(
    new THREE.MeshStandardMaterial({
      ...tarOakTex,
      roughness: 0.64,
      metalness: 0.06,
      bumpScale: 0.05,
    })
  );

  const weatheredOak = reg(
    new THREE.MeshStandardMaterial({
      ...oakTex,
      roughness: 0.78,
      metalness: 0.05,
      bumpScale: 0.04,
    })
  );

  const waxedLeather = reg(
    new THREE.MeshStandardMaterial({
      ...coatTex,
      roughness: 0.86,
      metalness: 0.03,
      bumpScale: 0.036,
      envMapIntensity: 0.55,
      side: THREE.DoubleSide,
    })
  );

  const mantleCloth = reg(
    new THREE.MeshStandardMaterial({
      color: "#181a1c",
      roughnessMap: coatTex.roughnessMap,
      bumpMap: coatTex.bumpMap,
      roughness: 0.94,
      metalness: 0.02,
      bumpScale: 0.03,
      envMapIntensity: 0.42,
      side: THREE.DoubleSide,
    })
  );

  const beakLeather = reg(
    new THREE.MeshStandardMaterial({
      ...beakTex,
      roughness: 0.72,
      metalness: 0.03,
      bumpScale: 0.034,
      envMapIntensity: 0.85,
      side: THREE.DoubleSide,
    })
  );

  const agedBrass = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.brassAged,
      roughnessMap: coatTex.roughnessMap,
      roughness: 0.34,
      metalness: 0.88,
      envMapIntensity: 1.5,
    })
  );

  const ironDark = reg(
    new THREE.MeshStandardMaterial({
      color: PALETTE.ironDark,
      roughness: 0.54,
      metalness: 0.78,
      envMapIntensity: 1.2,
    })
  );

  const waxCrimson = reg(
    new THREE.MeshPhysicalMaterial({
      color: PALETTE.waxCrimson,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
    })
  );

  const goggleGlass = reg(
    new THREE.MeshPhysicalMaterial({
      color: PALETTE.goggleGlass,
      roughness: 0.05,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      envMapIntensity: 2.2,
    })
  );

  const decreeBoard = reg(
    new THREE.MeshStandardMaterial({
      map: decreeMap,
      roughnessMap: oakTex.roughnessMap,
      bumpMap: oakTex.bumpMap,
      roughness: 0.76,
      metalness: 0.04,
      bumpScale: 0.028,
    })
  );

  const parchmentScroll = reg(
    new THREE.MeshStandardMaterial({
      map: parchmentMap,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );

  const contactShadow = reg(
    new THREE.MeshBasicMaterial({
      map: contactMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    })
  );

  return {
    istrianStone,
    wetCobble,
    waterlineStone,
    terracottaWall,
    ochreWall,
    agedPlaster,
    roofTile,
    shutterWood,
    tarredHull,
    weatheredOak,
    waxedLeather,
    mantleCloth,
    beakLeather,
    agedBrass,
    ironDark,
    waxCrimson,
    goggleGlass,
    decreeBoard,
    parchmentScroll,
    contactShadow,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
