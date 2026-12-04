import React from "react";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { PALETTE } from "../../data/design-tokens";

export interface LightingRigProps {
  dawnProgress: number; // 0 = foggy nocturnal Venice, 1 = radiant golden Adriatic dawn
  focusOrigin?: [number, number, number];
}

/**
 * Offline procedural HDR reflections (<Environment frames={1}> + <Lightformer>)
 * paired with a disciplined shadow-caster budget (1 shadow-casting directional Key Light +
 * 0-shadow hemisphere bounce & silhouette Rim Light) for crisp cinema contrast & fast SwiftShader renders.
 */
export const LightingRig: React.FC<LightingRigProps> = ({
  dawnProgress,
  focusOrigin = [0, 2, 0],
}) => {
  const keyColor = new THREE.Color(PALETTE.moonKeyCool).lerp(
    new THREE.Color(PALETTE.dawnSunKey),
    dawnProgress
  );
  const hemiSky = new THREE.Color("#294158").lerp(new THREE.Color("#9fb4c7"), dawnProgress);
  const hemiGround = new THREE.Color("#141a1e").lerp(new THREE.Color("#4e3e33"), dawnProgress);
  const rimColor = new THREE.Color("#7ca2c4").lerp(new THREE.Color("#ffd08a"), dawnProgress);

  // Motivated Key Light swings smoothly from cold nocturnal moon to low raking Adriatic sunrise
  const keyX = THREE.MathUtils.lerp(-14, 14, dawnProgress) + focusOrigin[0] * 0.25;
  const keyY = THREE.MathUtils.lerp(18, 9.5, dawnProgress);
  const keyZ = THREE.MathUtils.lerp(-12, -32, dawnProgress) + focusOrigin[2] * 0.25;
  const keyIntensity = THREE.MathUtils.lerp(1.15, 2.85, dawnProgress);
  const hemiIntensity = THREE.MathUtils.lerp(0.55, 1.05, dawnProgress);
  const rimIntensity = THREE.MathUtils.lerp(0.85, 1.65, dawnProgress);

  return (
    <>
      {/* Baked 1-frame offline procedural HDR cubemap (gives wet cobbles, glass goggles & brass real sheen!) */}
      <Environment resolution={256} frames={1}>
        {/* Overcast Adriatic sea sky vault */}
        <Lightformer
          form="rect"
          intensity={1.55}
          position={[0, 10, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[22, 22, 1]}
          color="#56728c"
        />
        {/* Warm Venetian lantern reflection strips along canal horizon */}
        <Lightformer
          form="rect"
          intensity={2.8}
          position={[9, 3, 2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[10, 4, 1]}
          color="#ffba66"
        />
        <Lightformer
          form="rect"
          intensity={2.1}
          position={[-9, 3, 4]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[10, 4, 1]}
          color="#e8a45c"
        />
        {/* Dawn horizon glow ring in the north (-Z) */}
        <Lightformer
          form="ring"
          intensity={2.4}
          position={[4, 4, -14]}
          rotation={[0, 0, 0]}
          scale={8}
          color="#ffd191"
        />
      </Environment>

      {/* Soft sky/canal water hemisphere fill (no washout, preserves chiaroscuro depth) */}
      <hemisphereLight args={[hemiSky, hemiGround, hemiIntensity]} />

      {/* Primary Shadow-Casting Key Light (1 tightly cropped 1024x1024 shadow frustum) */}
      <directionalLight
        position={[keyX, keyY, keyZ]}
        intensity={keyIntensity}
        color={keyColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={2}
        shadow-camera-far={65}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0005}
        shadow-normalBias={0.035}
      />

      {/* Dedicated silhouette-carving Rim Backlight (zero extra shadow cost) */}
      <directionalLight
        position={[-10, 7, -18]}
        intensity={rimIntensity}
        color={rimColor}
        castShadow={false}
      />
    </>
  );
};
