import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { createVeniceMaterials } from "./assets/materials/pbrMaterials";
import { PlagueDoctor } from "./assets/characters/PlagueDoctor";
import { WaxSealedDecree } from "./assets/props/WaxSealedDecree";
import { ProceduralEnvironment } from "./components/three/LightingRig";
import { VenicePostFX } from "./components/three/VenicePostFX";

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

const LookDevStage: React.FC<{ frame: number }> = ({ frame }) => {
  const materials = useMemo(() => createVeniceMaterials(), []);
  useEffect(() => () => materials.dispose(), [materials]);

  return (
    <>
      <color attach="background" args={["#1b222a"]} />
      <LookDevCamera />
      <ProceduralEnvironment studioMode />

      <hemisphereLight args={["#95aec4", "#282420", 0.92]} />
      <directionalLight
        position={[5, 8, 6]}
        intensity={2.3}
        color="#ffdfb8"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-6, 4, -5]} intensity={1.5} color="#8cb7de" />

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

      <VenicePostFX frame={frame} timeSec={2.4} dawnProgress={0} applyGrade={false} bloomIntensity={0.38} />
    </>
  );
};

/**
 * Phase 5 Step A Asset Look-Dev Sheet:
 * Neutral studio inspection of hero character silhouette, joint seams, beak mask,
 * glass goggle catchlights, materials, and "XL · QUARANTA GIORNI" decree prop.
 */
export const LookDevSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#1b222a" }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows="percentage"
        dpr={1}
        gl={{
          antialias: true,
          alpha: false,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
          toneMapping: THREE.NoToneMapping,
        }}
      >
        <LookDevStage frame={frame} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
