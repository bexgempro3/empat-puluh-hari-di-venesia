/**
 * Verified editorial shot boundaries, dawn progression, and Indonesian subtitle cues
 * locked directly to the measured speech pauses of `public/audio/narration/narration.wav`
 * (TOTAL_DURATION_FRAMES = 2826 @ 24fps = 117.75s).
 */

export type ShotId =
  | "shot-01-opening"
  | "shot-02a-arrival"
  | "shot-02b-shore-mist"
  | "shot-03-silence"
  | "shot-04-miasma-walk"
  | "shot-05a-medico-reveal"
  | "shot-05b-beak-closeup"
  | "shot-06a-decree-xl"
  | "shot-06b-fleet-lagoon"
  | "shot-07-dawn-climax"
  | "shot-08-outro";

export interface EditorialShot {
  id: ShotId;
  start: number;
  end: number;
  label: string;
}

export const SHOTS: EditorialShot[] = [
  { id: "shot-01-opening", start: 0, end: 84, label: "Cold Open — Fog & Lantern" },
  { id: "shot-02a-arrival", start: 84, end: 462, label: "Act 1 — Ghost Merchant Ship" },
  { id: "shot-02b-shore-mist", start: 462, end: 612, label: "Act 1 — Mist Reaching Venice" },
  { id: "shot-03-silence", start: 612, end: 1038, label: "Act 2 — Frozen Venetian Canal" },
  { id: "shot-04-miasma-walk", start: 1038, end: 1453, label: "Act 2 — Miasma & Doctor Stride" },
  { id: "shot-05a-medico-reveal", start: 1453, end: 1605, label: "Act 2 — Raising the Lantern" },
  { id: "shot-05b-beak-closeup", start: 1605, end: 1978, label: "Act 2 — Beak Mask & Goggles Close-Up" },
  { id: "shot-06a-decree-xl", start: 1978, end: 2100, label: "Act 3 — Harbour Decree XL" },
  { id: "shot-06b-fleet-lagoon", start: 2100, end: 2348, label: "Act 3 — Quarantined Fleet" },
  { id: "shot-07-dawn-climax", start: 2348, end: 2718, label: "Act 3 — Quaranta Giorni & Dawn" },
  { id: "shot-08-outro", start: 2718, end: 2826, label: "Outro — Morning Over Venice" },
];

export function getActiveShot(frame: number): { shot: EditorialShot; localFrame: number; duration: number } {
  for (const shot of SHOTS) {
    if (frame >= shot.start && frame < shot.end) {
      return { shot, localFrame: frame - shot.start, duration: shot.end - shot.start };
    }
  }
  const last = SHOTS[SHOTS.length - 1];
  return { shot: last, localFrame: Math.max(0, frame - last.start), duration: last.end - last.start };
}

/**
 * Key climax audio-visual lock frames (all verified from SPEECH_WINDOWS in timeline.ts).
 */
export const KEY_BEATS = {
  openingBellFrame: 12,
  titleInStart: 14,
  titleOutEnd: 112,
  archWipeFrame: 612,
  silenceBellFrame: 895,
  doctorWalkStart: 1050,
  lanternRaiseFrame: 1468,
  decreeCutFrame: 1978,
  fleetCraneStart: 2100,
  musicalDropoutStart: 2660,
  karantinaClimaxFrame: 2691, // Exact start of spoken word "karantina."
  dawnBloomStart: 2560, // First faint blush of sunrise before breaking wide at 2691
  dawnBellFrame: 2736,
  outroCardStart: 2730,
} as const;

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

/**
 * Concise, human-paced Indonesian subtitles synced tightly to SPEECH_WINDOWS.
 */
export const SUBTITLE_CUES: SubtitleCue[] = [
  { start: 84, end: 204, text: "Bayangkan bulan Oktober, tahun 1347." },
  { start: 226, end: 372, text: "Di pelabuhan Italia, kapal dagang pulang dari Laut Hitam dengan layar terkoyak—" },
  { start: 380, end: 458, text: "dan separuh awaknya tak lagi bernapas." },
  { start: 470, end: 604, text: "Tanpa meriam, tanpa pasukan musuh, Wabah Hitam resmi tiba di Eropa." },

  { start: 625, end: 782, text: "Dalam hitungan minggu, kota pelabuhan seperti Venesia yang biasanya riuh mendadak membeku." },
  { start: 798, end: 898, text: "Jendela kayu ditutup rapat… pasar rempah kosong melompong…" },
  { start: 908, end: 1024, text: "hanya gemericik kanal dan dentang lonceng duka yang menggema di lorong batu." },

  { start: 1052, end: 1142, text: "Orang abad pertengahan sama sekali belum mengenal bakteri atau mikroskop." },
  { start: 1150, end: 1230, text: "Di mata mereka, wabah menyebar lewat miasma—" },
  { start: 1238, end: 1334, text: "udara beracun yang melayang diam-diam di balik kabut malam," },
  { start: 1340, end: 1440, text: "menyelinap lewat setiap celah jendela dan napas manusia." },

  { start: 1468, end: 1598, text: "Dari ketakutan itulah lahir salah satu sosok paling menghantui dalam sejarah medis—" },
  { start: 1612, end: 1764, text: "tabib berjubah lilin gelap, tongkat kayu, dan topeng paruh panjang," },
  { start: 1768, end: 1970, text: "diisi bunga lavender, kamper, serta cuka rempah untuk menyaring udara busuk." },

  { start: 1988, end: 2095, text: "Namun penyelamat kota sebenarnya bukan ramuan wangi itu." },
  { start: 2110, end: 2242, text: "Venesia mengambil langkah drastis: setiap kapal yang datang dilarang merapat," },
  { start: 2252, end: 2336, text: "dan wajib menunggu di laguna—mula-mula 30 hari, lalu 40 hari penuh." },

  { start: 2362, end: 2500, text: "Dalam dialek Venesia kala itu, empat puluh hari disebut quaranta giorni." },
  { start: 2514, end: 2674, text: "Dari kesabaran di tengah kabut itulah lahir satu kata yang masih menyelamatkan kita—" },
  { start: 2688, end: 2722, text: "karantina." },
];
