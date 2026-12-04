import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { PALETTE } from "../../data/design-tokens";

export interface LightingRigProps {
  dawnProgress: number; // 0 = foggy nocturnal Venice, 1 = radiant golden Adriatic dawn
  focusOrigin?: [number, number, number];
  studioMode?: boolean;
}

/**
 * Synchronously bake an offline procedural HDR PMREM cubemap from Lightformer-style emissive panels
 * BEFORE frame 0 captures (zero async portal race conditions under Remotion's frameloop="never").
 */
export const ProceduralEnvironment: React.FC<{ studioMode?: boolean }> = ({ studioMode = false }) => {
  const { gl, scene } = useThree();

  const envRT = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(studioMode ? "#26303a" : "#121d28");

    const addPanel = (
      pos: [number, number, number],
      rot: [number, number, number],
      scale: [number, number, number],
      colorHex: string,
      intensity: number
    ) => {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex).multiplyScalar(intensity),
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.position.set(...pos);
      mesh.rotation.set(...rot);
      mesh.scale.set(...scale);
      envScene.add(mesh);
    };

    if (studioMode) {
      addPanel([0, 8, 2], [Math.PI / 2, 0, 0], [16, 12, 1], "#f2f5f8", 2.6);
      addPanel([8, 3, 5], [0, -Math.PI / 3, 0], [7, 8, 1], "#ffd9a8", 3.4);
      addPanel([-8, 3, -4], [0, Math.PI / 3, 0], [8, 7, 1], "#94bce0", 2.4);
      addPanel([0, -4, 0], [-Math.PI / 2, 0, 0], [16, 16, 1], "#30363c", 0.9);
    } else {
      // Venetian overcast sky vault + warm amber lantern strips + Adriatic horizon glow
      addPanel([0, 10, 0], [Math.PI / 2, 0, 0], [22, 22, 1], "#5d7a94", 2.0);
      addPanel([9, 3, 2], [0, -Math.PI / 2, 0], [12, 4.5, 1], "#ffbd6b", 3.2);
      addPanel([-9, 3, 4], [0, Math.PI / 2, 0], [12, 4.5, 1], "#eda65a", 2.4);
      addPanel([3, 3.5, -12], [0, 0, 0], [14, 5, 1], "#ffd296", 2.6);
      addPanel([0, -6, 0], [-Math.PI / 2, 0, 0], [20, 20, 1], "#172730", 0.8);
    }

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    envScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });
    return rt;
  }, [gl, studioMode]);

  useLayoutEffect(() => {
    const prevEnv = scene.environment;
    scene.environment = envRT.texture;
    return () => {
      scene.environment = prevEnv;
    };
  }, [scene, envRT]);

  useEffect(() => {
    return () => envRT.dispose();
  }, [envRT]);

  return null;
};

/**
 * Offline procedural HDR reflections paired with a disciplined shadow-caster budget
 * (1 shadow-casting directional Key Light + 0-shadow hemisphere bounce & silhouette Rim Light).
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

  const keyX = THREE.MathUtils.lerp(-14, 14, dawnProgress) + focusOrigin[0] * 0.25;
  const keyY = THREE.MathUtils.lerp(18, 9.5, dawnProgress);
  const keyZ = THREE.MathUtils.lerp(-12, -32, dawnProgress) + focusOrigin[2] * 0.25;
  const keyIntensity = THREE.MathUtils.lerp(1.25, 2.9, dawnProgress);
  const hemiIntensity = THREE.MathUtils.lerp(0.62, 1.1, dawnProgress);
  const rimIntensity = THREE.MathUtils.lerp(0.95, 1.75, dawnProgress);

  return (
    <>
      <ProceduralEnvironment studioMode={false} />

      <hemisphereLight args={[hemiSky, hemiGround, hemiIntensity]} />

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

      <directionalLight
        position={[-10, 7, -18]}
        intensity={rimIntensity}
        color={rimColor}
        castShadow={false}
      />
    </>
  );
};
