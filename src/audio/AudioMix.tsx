import React from "react";
import { Audio } from "@remotion/media";
import { interpolate, Sequence, staticFile } from "remotion";
import {
  NARRATION_AUDIO_SRC,
  NARRATION_START_FRAME,
  SPEECH_WINDOWS,
  SpeechWindow,
  TOTAL_DURATION_FRAMES,
} from "../data/timeline";
import { KEY_BEATS } from "../data/cues";

/**
 * Deterministic smooth speech-aware auto-ducking volume curve.
 * Uses 10-frame attack/release ramps around every active SPEECH_WINDOW so narration stays crystal clear.
 */
export function getDuckedVolume(
  frame: number,
  windows: SpeechWindow[],
  baseVolume: number,
  duckedVolume: number,
  rampFrames = 10
): number {
  let maxDuck = 0;
  for (const w of windows) {
    if (frame >= w.start - rampFrames && frame <= w.end + rampFrames) {
      const fadeDown = interpolate(frame, [w.start - rampFrames, w.start], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      const fadeUp = interpolate(frame, [w.end, w.end + rampFrames], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      maxDuck = Math.max(maxDuck, Math.min(fadeDown, fadeUp));
    }
  }
  return baseVolume - maxDuck * (baseVolume - duckedVolume);
}

/**
 * 4-Stem Cinema Audio Mix:
 *   Stem 1: Continuous Gemini 3.8 TTS Indonesian Narration (untouched WAV)
 *   Stem 2: Bespoke Medieval Diegetic Foley & Hero SFX (frame-locked to 3D beats)
 *   Stem 3: Organic Misty Editorial Transitions (J-cut offset ahead of cuts)
 *   Stem 4: Venetian Lagoon Ambience + Frame-Locked Chamber Score (auto-ducked + climax bloom)
 */
export const AudioMix: React.FC = () => {
  return (
    <>
      {/* STEM 1: CONTINUOUS UNTOUCHED NARRATION (Top Clarity Priority) */}
      {NARRATION_AUDIO_SRC && (
        <Sequence from={NARRATION_START_FRAME}>
          <Audio src={staticFile(NARRATION_AUDIO_SRC)} volume={0.96} />
        </Sequence>
      )}

      {/* STEM 4A: CONTINUOUS VENETIAN LAGOON AMBIENCE (Auto-ducked under narration) */}
      <Audio
        src={staticFile("audio/sfx/ambient-lagoon.wav")}
        volume={(f) => {
          const ducked = getDuckedVolume(f, SPEECH_WINDOWS, 0.25, 0.11, 10);
          const introFade = interpolate(f, [0, 28], [0, 1], { extrapolateRight: "clamp" });
          const outroFade = interpolate(f, [TOTAL_DURATION_FRAMES - 48, TOTAL_DURATION_FRAMES], [1, 0], {
            extrapolateLeft: "clamp",
          });
          return ducked * introFade * outroFade;
        }}
      />

      {/* STEM 4B: FRAME-LOCKED CHAMBER CELLO & MEDIEVAL LUTE SCORE (Auto-ducked + Dawn Bloom!) */}
      <Audio
        src={staticFile("audio/sfx/score-venice.wav")}
        volume={(f) => {
          // Allow the radiant D Major dawn resolution to bloom strongly after "karantina."!
          const climaxBoost = interpolate(
            f,
            [KEY_BEATS.karantinaClimaxFrame, KEY_BEATS.karantinaClimaxFrame + 24],
            [0.34, 0.50],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );
          const ducked = getDuckedVolume(f, SPEECH_WINDOWS, climaxBoost, 0.15, 11);
          const introFade = interpolate(f, [0, 24], [0, 1], { extrapolateRight: "clamp" });
          const outroFade = interpolate(f, [TOTAL_DURATION_FRAMES - 42, TOTAL_DURATION_FRAMES], [1, 0], {
            extrapolateLeft: "clamp",
          });
          return ducked * introFade * outroFade;
        }}
      />

      {/* STEM 2: BESPOKE MEDIEVAL FOLEY & DIEGETIC HERO SFX */}
      {/* Solemn Venetian bronze bell tolls: Cold Open, Silence of Venice, and Dawn Resolution */}
      <Sequence from={KEY_BEATS.openingBellFrame} durationInFrames={156}>
        <Audio src={staticFile("audio/sfx/bell-venice.wav")} volume={0.48} />
      </Sequence>
      <Sequence from={KEY_BEATS.silenceBellFrame} durationInFrames={156}>
        <Audio src={staticFile("audio/sfx/bell-venice.wav")} volume={0.34} />
      </Sequence>
      <Sequence from={KEY_BEATS.dawnBellFrame} durationInFrames={90}>
        <Audio src={staticFile("audio/sfx/bell-venice.wav")} volume={0.32} />
      </Sequence>

      {/* Medieval oak ship timbers groaning & wet sails in fog wind */}
      <Sequence from={120} durationInFrames={100}>
        <Audio src={staticFile("audio/sfx/ship-creak.wav")} volume={0.28} />
      </Sequence>
      <Sequence from={468} durationInFrames={100}>
        <Audio src={staticFile("audio/sfx/ship-creak.wav")} volume={0.25} />
      </Sequence>
      <Sequence from={2125} durationInFrames={100}>
        <Audio src={staticFile("audio/sfx/ship-creak.wav")} volume={0.24} />
      </Sequence>

      {/* Plague Doctor heavy leather boots + oak cane tapping wet Venetian cobblestones (Shot 4) */}
      <Sequence from={KEY_BEATS.doctorWalkStart} durationInFrames={348}>
        <Audio
          src={staticFile("audio/sfx/footsteps-cobble.wav")}
          volume={(localF) =>
            0.34 *
            interpolate(localF, [0, 18], [0, 1], { extrapolateRight: "clamp" }) *
            interpolate(localF, [310, 348], [1, 0], { extrapolateLeft: "clamp" })
          }
        />
      </Sequence>

      {/* Brass lantern hinge clink & oil flame flutter as doctor raises lantern (Shot 5A) */}
      <Sequence from={KEY_BEATS.lanternRaiseFrame} durationInFrames={62}>
        <Audio src={staticFile("audio/sfx/lantern-swing.wav")} volume={0.38} />
      </Sequence>

      {/* Crisp parchment decree flutter & wooden harbour-post knock (Shot 6A) */}
      <Sequence from={KEY_BEATS.decreeCutFrame} durationInFrames={44}>
        <Audio src={staticFile("audio/sfx/parchment-seal.wav")} volume={0.40} />
      </Sequence>

      {/* Radiant Adriatic sunrise sub-swell hitting precisely on frame 2691 ("karantina.") */}
      <Sequence from={KEY_BEATS.karantinaClimaxFrame - 13} durationInFrames={86}>
        <Audio src={staticFile("audio/sfx/dawn-swell.wav")} volume={0.46} />
      </Sequence>

      {/* STEM 3: ORGANIC MISTY EDITORIAL TRANSITIONS (J-Cut ahead of visual cuts) */}
      <Sequence from={KEY_BEATS.archWipeFrame - 14} durationInFrames={38}>
        <Audio src={staticFile("audio/sfx/transition-mist.wav")} volume={0.34} />
      </Sequence>
      <Sequence from={1026} durationInFrames={38}>
        <Audio src={staticFile("audio/sfx/transition-mist.wav")} volume={0.24} />
      </Sequence>
      <Sequence from={KEY_BEATS.fleetCraneStart - 10} durationInFrames={38}>
        <Audio src={staticFile("audio/sfx/transition-mist.wav")} volume={0.24} />
      </Sequence>
    </>
  );
};
