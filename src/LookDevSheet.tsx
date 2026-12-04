import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { createVeniceMaterials } from "./assets/materials/pbrMaterials";
import { PlagueDoctor } from "./assets/characters/PlagueDoctor";
import { WaxSealedDecree } from "./assets/props/WaxSealedDecree";

const LookDevCamera: React.FC = () => {
  const { camera } = useThree();
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.set(0, 1.48, 5.1);
    cam.fov = 34;
    cam.lookAt(0, 1.15, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }, [camera]);
  return null;
};

const LookDevStage: React.FC = () => {
  const materials = useMemo(() => createVeniceMaterials(), []);
  useEffect(() => () => materials.dispose(), [materials]);

  return (
    <>
      <color attach="background" args={["#1b222a"]} />
      <LookDevCamera />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.0} position={[0, 6, 4]} rotation={[Math.PI / 3, 0, 0]} scale={[12, 6, 1]} color="#eef3f8" />
        <Lightformer form="rect" intensity={2.8} position={[6, 3, 4]} rotation={[0, -Math.PI / 3, 0]} scale={[5, 6, 1]} color="#ffd5a3" />
        <Lightformer form="ring" intensity={1.8} position={[-6, 2, -4]} rotation={[0, Math.PI / 4, 0]} scale={6} color="#8ab4db" />
      </Environment>

      <hemisphereLight args={["#95aec4", "#282420", 0.85]} />
      <directionalLight
        position={[5, 8, 6]}
        intensity={2.2}
        color="#ffdfb8"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-6, 4, -5]} intensity={1.4} color="#8cb7de" />

      {/* Ground cobblestone studio stage */}
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.wetCobble} receiveShadow>
        <planeGeometry args={[18, 12]} />
      </mesh>

      {/* Left: Front View — Plague Doctor Full Silhouette */}
      <PlagueDoctor
        materials={materials}
        position={[-1.95, 0, 0]}
        rotationY={0.12}
        timeSec={2.4}
        walkWeight={0}
        lanternRaise={0.15}
        lanternLightOn={false}
      />

      {/* Center: 3/4 Hero Pose with Raised Glowing Brass Lantern */}
      <PlagueDoctor
        materials={materials}
        position={[-0.2, 0, 0.35]}
        rotationY={-0.55}
        timeSec={2.4}
        walkWeight={0}
        lanternRaise={0.9}
        headYaw={0.14}
        lanternLightOn
        lanternIntensity={7.5}
      />

      {/* Right-Center: Magnified Mask & Goggles Inspection Bust (2.15x scale) */}
      <group position={[1.15, -1.95, 1.35]} scale={2.15}>
        <PlagueDoctor
          materials={materials}
          position={[0, 0, 0]}
          rotationY={-0.42}
          timeSec={2.4}
          walkWeight={0}
          lanternRaise={0.85}
          lanternLightOn={false}
        />
      </group>

      {/* Far Right: Hero Harbour Quarantine Decree Prop ("XL · QUARANTA GIORNI") */}
      <WaxSealedDecree
        materials={materials}
        position={[2.45, 0, -0.35]}
        rotationY={-0.25}
        timeSec={2.4}
      />

      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={1.1} intensity={0.38} radius={0.55} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </>
  );
};

/**
 * Phase 5 Step A Asset Look-Dev Sheet:
 * Neutral studio inspection of hero character silhouette, joint seams, beak mask,
 * glass goggle catchlights, materials, and "XL · QUARANTA GIORNI" decree prop.
 */
export const LookDevSheet: React.FC = () => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#1b222a" }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows="percentage"
        dpr={1}
        gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}
      >
        <LookDevStage />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
