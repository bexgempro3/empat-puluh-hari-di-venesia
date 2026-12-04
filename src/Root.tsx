import React from "react";
import { AbsoluteFill, Composition } from "remotion";
import { Film } from "./Film";
import { LookDevSheet } from "./LookDevSheet";
import { AudioMix } from "./audio/AudioMix";
import { FILM_CONFIG } from "./data/design-tokens";
import { FPS, TOTAL_DURATION_FRAMES } from "./data/timeline";

const FilmAudioOnly: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#000000" }}>
    <AudioMix />
  </AbsoluteFill>
);

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Film"
        component={Film}
        durationInFrames={TOTAL_DURATION_FRAMES}
        fps={FPS}
        width={FILM_CONFIG.width}
        height={FILM_CONFIG.height}
      />
      <Composition
        id="LookDev"
        component={LookDevSheet}
        durationInFrames={1}
        fps={FPS}
        width={FILM_CONFIG.width}
        height={FILM_CONFIG.height}
      />
      <Composition
        id="FilmAudio"
        component={FilmAudioOnly}
        durationInFrames={TOTAL_DURATION_FRAMES}
        fps={FPS}
        width={64}
        height={64}
      />
    </>
  );
};
