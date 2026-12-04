import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { createVeniceMaterials } from "./assets/materials/pbrMaterials";
import { PlagueDoctor } from "./assets/characters/PlagueDoctor";
import { VeniceLagoonWorld } from "./assets/worlds/VeniceLagoonWorld";
import { LightingRig } from "./components/three/LightingRig";
import { VeniceFilmGrade } from "./components/three/FilmGradeEffect";
import { CinemaOverlay } from "./components/overlay/CinemaOverlay";
import { AudioMix } from "./audio/AudioMix";
import { evaluateFrameDirection, FrameDirection } from "./scenes/choreography";

/**
 * Synchronous deterministic camera rig inside <ThreeCanvas>.
 * Updates camera position, lookAt target, and FOV in useLayoutEffect([frame]) BEFORE WebGL renders.
 */
const DeterministicCamera: React.FC<{ dir: FrameDirection }> = ({ dir }) => {
  const { camera } = useThree();
  const targetVec = useMemo(() => new THREE.Vector3(), []);

  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.set(dir.cameraPos[0], dir.cameraPos[1], dir.cameraPos[2]);
    targetVec.set(dir.cameraTarget[0], dir.cameraTarget[1], dir.cameraTarget[2]);
    if (Math.abs(cam.fov - dir.fov) > 0.01) {
      cam.fov = dir.fov;
      cam.updateProjectionMatrix();
    }
    cam.lookAt(targetVec);
    cam.updateMatrixWorld();
  }, [camera, dir, targetVec]);

  return null;
};

/**
 * Inner 3D film stage mounted ONCE inside the Single Master <ThreeCanvas>.
 */
const VeniceStage: React.FC<{ dir: FrameDirection }> = ({ dir }) => {
  const materials = useMemo(() => createVeniceMaterials(), []);

  useEffect(() => {
    return () => materials.dispose();
  }, [materials]);

  return (
    <>
      <color attach="background" args={[dir.fogColorHex]} />
      <fogExp2 attach="fog" args={[dir.fogColorHex, dir.fogDensity]} />

      <DeterministicCamera dir={dir} />
      <LightingRig dawnProgress={dir.dawnProgress} focusOrigin={dir.cameraTarget} />

      {/* Persistent Reusable 14th-Century Venetian Lagoon & Canal World */}
      <VeniceLagoonWorld
        materials={materials}
        timeSec={dir.timeSec}
        dawnProgress={dir.dawnProgress}
        rainIntensity={dir.rainIntensity}
        fogColorHex={dir.fogColorHex}
        fogDensity={dir.fogDensity}
      />

      {/* Articulated Hero Character (Il Medico / Plague Doctor) */}
      {dir.doctor.visible && (
        <PlagueDoctor
          materials={materials}
          position={dir.doctor.position}
          rotationY={dir.doctor.rotationY}
          timeSec={dir.timeSec}
          distanceTraveled={dir.doctor.distanceTraveled}
          walkWeight={dir.doctor.walkWeight}
          lanternRaise={dir.doctor.lanternRaise}
          headYaw={dir.doctor.headYaw}
          headPitch={dir.doctor.headPitch}
          torsoTwist={dir.doctor.torsoTwist}
          lanternLightOn={dir.doctor.lanternLightOn}
          lanternIntensity={dir.doctor.lanternIntensity}
          dawnProgress={dir.dawnProgress}
        />
      )}

      {/* Single Lightweight Cinema DI Post-Processing Pass (Zero Double Tone Mapping) */}
      <EffectComposer multisampling={0}>
        <Bloom
          mipmapBlur
          luminanceThreshold={1.08}
          intensity={0.44}
          radius={0.62}
        />
        <VeniceFilmGrade timeSec={dir.timeSec} dawnProgress={dir.dawnProgress} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </>
  );
};

/**
 * Master Film Composition: "Empat Puluh Hari di Venesia"
 * Single persistent <ThreeCanvas dpr={1}> + 2.39:1 Cinema Overlay + 4-Stem Audio Mix.
 */
export const Film: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const dir = evaluateFrameDirection(frame, fps);

  return (
    <AbsoluteFill style={{ backgroundColor: "#040608" }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows="percentage"
        dpr={1}
        camera={{ fov: 40, near: 0.12, far: 220, position: [0, 3, 10] }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.NoToneMapping,
        }}
      >
        <VeniceStage dir={dir} />
      </ThreeCanvas>

      <CinemaOverlay archWipeProgress={dir.archWipeProgress} />
      <AudioMix />
    </AbsoluteFill>
  );
};
