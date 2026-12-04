import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { loadFont as loadCormorant } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadJakarta } from "@remotion/google-fonts/PlusJakartaSans";
import { FILM_CONFIG } from "../../data/design-tokens";
import { KEY_BEATS, SUBTITLE_CUES } from "../../data/cues";
import { TOTAL_DURATION_FRAMES } from "../../data/timeline";

const { fontFamily: SERIF_FONT } = loadCormorant("normal", {
  weights: ["500", "600", "700"],
  subsets: ["latin"],
});

const { fontFamily: SANS_FONT } = loadJakarta("normal", {
  weights: ["400", "500", "600"],
  subsets: ["latin"],
});

export interface CinemaOverlayProps {
  archWipeProgress: number;
}

/**
 * Film-matched 2D theatrical overlay:
 * - Deterministic Google Fonts (@remotion/google-fonts, zero headless fallback risk)
 * - 2.39:1 widescreen letterbox bars (138px top & bottom)
 * - Cold open title card ("EMPAT PULUH HARI DI VENESIA")
 * - Concise, legible Indonesian subtitles in lower safe zone
 * - Organic foreground dark stone pillar wipe across cut 2B -> 3
 * - Peaceful closing title card & fade-to-black exhale
 */
export const CinemaOverlay: React.FC<CinemaOverlayProps> = ({ archWipeProgress }) => {
  const frame = useCurrentFrame();

  // Opening fade-from-black (frames 0..22)
  const introBlack = interpolate(frame, [0, 22], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Cold-open monumental title card (frames 16..108)
  const titleOpacity =
    interpolate(frame, [16, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [84, 108], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const titleTracking = interpolate(frame, [16, 108], [0.22, 0.30], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Closing credit card & gentle fade-to-black (frames 2732..2826)
  const outroOpacity =
    interpolate(frame, [KEY_BEATS.outroCardStart, KEY_BEATS.outroCardStart + 24], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) *
    interpolate(frame, [TOTAL_DURATION_FRAMES - 16, TOTAL_DURATION_FRAMES], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  const outroBlack = interpolate(frame, [TOTAL_DURATION_FRAMES - 26, TOTAL_DURATION_FRAMES], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });

  // Active Indonesian subtitle cue with 4-frame smooth cross-fade
  let activeSubText: string | null = null;
  let activeSubOpacity = 0;
  for (const cue of SUBTITLE_CUES) {
    if (frame >= cue.start && frame <= cue.end) {
      activeSubText = cue.text;
      const fadeIn = interpolate(frame, [cue.start, cue.start + 4], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      const fadeOut = interpolate(frame, [cue.end - 4, cue.end], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      activeSubOpacity = Math.min(fadeIn, fadeOut);
      break;
    }
  }

  // Organic dark foreground pillar wipe (frames 605..619)
  const wipeX = interpolate(archWipeProgress, [0, 1], [-125, 125]);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Organic Foreground Stone-Arch Wipe Transition (Cut 2B -> 3) */}
      {archWipeProgress > 0 && archWipeProgress < 1 && (
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${wipeX}%`,
            width: "125%",
            background:
              "linear-gradient(90deg, rgba(6,9,13,0) 0%, rgba(6,9,13,0.96) 14%, #06090d 50%, rgba(6,9,13,0.96) 86%, rgba(6,9,13,0) 100%)",
          }}
        />
      )}

      {/* Subtle Bottom Legibility Scrim Inside Active 2.39:1 Frame When Subtitles Are Shown */}
      {activeSubText && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: FILM_CONFIG.letterboxBarHeight,
            height: 155,
            background:
              "linear-gradient(to top, rgba(5,8,12,0.68) 0%, rgba(5,8,12,0.28) 55%, rgba(5,8,12,0) 100%)",
            opacity: activeSubOpacity,
          }}
        />
      )}

      {/* Cold Open Historical Title Card (Positioned cleanly in upper-left/center negative space) */}
      {titleOpacity > 0.005 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            paddingBottom: 60,
            opacity: titleOpacity,
          }}
        >
          <div
            style={{
              textAlign: "center",
              padding: "26px 56px",
              background:
                "radial-gradient(ellipse at center, rgba(8,12,18,0.52) 0%, rgba(8,12,18,0) 76%)",
            }}
          >
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 16,
                fontWeight: 500,
                letterSpacing: "0.34em",
                color: "#d9b073",
                textTransform: "uppercase",
                marginBottom: 14,
                textShadow: "0 2px 12px rgba(0,0,0,0.85)",
              }}
            >
              KISAH NYATA ABAD PERTENGAHAN · 1347
            </div>
            <div
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 68,
                fontWeight: 600,
                letterSpacing: `${titleTracking}em`,
                color: "#f2e6d0",
                lineHeight: 1.12,
                textShadow: "0 4px 28px rgba(0,0,0,0.9)",
              }}
            >
              EMPAT PULUH HARI
            </div>
            <div
              style={{
                width: 110,
                height: 1.5,
                background: "linear-gradient(90deg, transparent, #d9a75f, transparent)",
                margin: "14px auto",
              }}
            />
            <div
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 34,
                fontWeight: 500,
                letterSpacing: "0.36em",
                color: "#dfd0b6",
                textShadow: "0 2px 18px rgba(0,0,0,0.9)",
              }}
            >
              DI VENESIA
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Closing End Credit Card */}
      {outroOpacity > 0.005 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: outroOpacity,
          }}
        >
          <div
            style={{
              textAlign: "center",
              padding: "36px 96px",
              width: "100%",
              background:
                "linear-gradient(to bottom, rgba(7,10,15,0) 0%, rgba(7,10,15,0.68) 28%, rgba(7,10,15,0.68) 72%, rgba(7,10,15,0) 100%)",
            }}
          >
            <div
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 54,
                fontWeight: 600,
                letterSpacing: "0.24em",
                color: "#f5e7cf",
                textShadow: "0 4px 24px rgba(0,0,0,0.85)",
              }}
            >
              EMPAT PULUH HARI DI VENESIA
            </div>
            <div
              style={{
                width: 90,
                height: 1.5,
                background: "linear-gradient(90deg, transparent, #e2b26e, transparent)",
                margin: "16px auto",
              }}
            />
            <div
              style={{
                fontFamily: SANS_FONT,
                fontSize: 18,
                fontWeight: 400,
                letterSpacing: "0.18em",
                color: "#e2cfb0",
                textShadow: "0 2px 14px rgba(0,0,0,0.85)",
              }}
            >
              QUARANTA GIORNI · ASAL MULA KATA KARANTINA
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Theatrical 2.39:1 Widescreen Letterbox Matte Bars (138px top & bottom) */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: FILM_CONFIG.letterboxBarHeight,
          backgroundColor: "#040608",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: FILM_CONFIG.letterboxBarHeight,
          backgroundColor: "#040608",
        }}
      />

      {/* Clean Indonesian Subtitles Nested Gracefully Inside the Bottom Letterbox Safe Band */}
      {activeSubText && (
        <div
          style={{
            position: "absolute",
            left: 160,
            right: 160,
            bottom: 34,
            height: 76,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            opacity: activeSubOpacity,
          }}
        >
          <span
            style={{
              fontFamily: SANS_FONT,
              fontSize: 28,
              fontWeight: 500,
              lineHeight: 1.38,
              color: "#f3eadc",
              letterSpacing: "0.015em",
              textShadow: "0 2px 12px rgba(0,0,0,0.95)",
              maxWidth: 1380,
            }}
          >
            {activeSubText}
          </span>
        </div>
      )}

      {/* Opening Fade-From-Black & Closing Fade-To-Black */}
      {(introBlack > 0.002 || outroBlack > 0.002) && (
        <AbsoluteFill
          style={{
            backgroundColor: "#040608",
            opacity: Math.max(introBlack, outroBlack),
          }}
        />
      )}
    </AbsoluteFill>
  );
};
