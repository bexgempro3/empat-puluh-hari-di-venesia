import React, { useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "../../data/design-tokens";
import { MaterialBundle } from "../materials/pbrMaterials";

export interface BrassLanternProps {
  materials: MaterialBundle;
  timeSec: number;
  seed?: number;
  scale?: number;
  hangFromTop?: boolean;
  emitLight?: boolean;
  lightIntensity?: number;
  lightDistance?: number;
  flameDim?: number; // 0 = bright normal flame, 1 = dim dawn flame
}

/**
 * Hero medieval Venetian brass oil lantern.
 * Total height ~0.34m at scale=1.
 * When hangFromTop=true, local origin (0,0,0) is at the top bail handle pivot so pendulum rotation is natural.
 * When hangFromTop=false, local origin (0,0,0) is at the flat bottom base.
 */
export const BrassLantern: React.FC<BrassLanternProps> = ({
  materials,
  timeSec,
  seed = 1.0,
  scale = 1,
  hangFromTop = true,
  emitLight = false,
  lightIntensity = 5.5,
  lightDistance = 9.5,
  flameDim = 0,
}) => {
  const flicker =
    0.88 +
    0.08 * Math.sin(timeSec * 7.4 + seed * 3.1) +
    0.04 * Math.sin(timeSec * 15.7 + seed * 1.7);
  const dimFactor = 1 - flameDim * 0.65;

  const { glassMat, flameMat, innerGlowMat } = useMemo(() => {
    const gMat = new THREE.MeshStandardMaterial({
      color: "#ffd99a",
      emissive: new THREE.Color(PALETTE.lanternWarm),
      emissiveIntensity: 1.05,
      transparent: true,
      opacity: 0.56,
      roughness: 0.16,
      metalness: 0.05,
      toneMapped: false,
    });
    const fMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.4, 1.75, 0.78), // HDR > 1.0 for warm selective bloom
      toneMapped: false,
    });
    const iMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.45, 0.85, 0.32),
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    return { glassMat: gMat, flameMat: fMat, innerGlowMat: iMat };
  }, []);

  React.useEffect(() => {
    return () => {
      glassMat.dispose();
      flameMat.dispose();
      innerGlowMat.dispose();
    };
  }, [glassMat, flameMat, innerGlowMat]);

  // Update emissive intensity deterministically without allocating materials
  glassMat.emissiveIntensity = 1.1 * flicker * dimFactor;
  innerGlowMat.opacity = 0.34 * flicker * dimFactor;

  const offsetY = hangFromTop ? -0.34 : 0;

  return (
    <group scale={scale}>
      <group position={[0, offsetY, 0]}>
        {/* Stepped octagonal brass base */}
        <mesh position={[0, 0.018, 0]} material={materials.agedBrass} castShadow>
          <cylinderGeometry args={[0.072, 0.084, 0.036, 8]} />
        </mesh>
        <mesh position={[0, 0.044, 0]} material={materials.ironDark}>
          <cylinderGeometry args={[0.06, 0.068, 0.018, 8]} />
        </mesh>

        {/* Glass housing pane (translucent glowing cylinder/octagon) */}
        <mesh position={[0, 0.132, 0]} material={glassMat}>
          <cylinderGeometry args={[0.066, 0.056, 0.16, 8]} />
        </mesh>

        {/* Inner wick holder & flickering teardrop flame */}
        <mesh position={[0, 0.066, 0]} material={materials.agedBrass}>
          <cylinderGeometry args={[0.016, 0.022, 0.028, 8]} />
        </mesh>
        <mesh
          position={[0, 0.118, 0]}
          scale={[1, 1.55 * (0.94 + 0.08 * flicker), 1]}
          material={flameMat}
        >
          <octahedronGeometry args={[0.017, 1]} />
        </mesh>
        {/* Warm optical flame core aura */}
        <mesh position={[0, 0.125, 0]} scale={[1, 1.15, 1]} material={innerGlowMat}>
          <sphereGeometry args={[0.045, 10, 10]} />
        </mesh>

        {/* Four corner brass struts framing the lantern glass */}
        {[0, 1, 2, 3].map((i) => {
          const ang = (i * Math.PI) / 2 + Math.PI / 4;
          const rx = Math.cos(ang) * 0.066;
          const rz = Math.sin(ang) * 0.066;
          return (
            <mesh
              key={i}
              position={[rx, 0.132, rz]}
              rotation={[0, -ang, 0]}
              material={materials.agedBrass}
              castShadow
            >
              <boxGeometry args={[0.011, 0.168, 0.011]} />
            </mesh>
          );
        })}

        {/* Upper brass collar + vented stepped chimney roof */}
        <mesh position={[0, 0.222, 0]} material={materials.agedBrass} castShadow>
          <cylinderGeometry args={[0.082, 0.072, 0.02, 8]} />
        </mesh>
        <mesh position={[0, 0.258, 0]} material={materials.agedBrass} castShadow>
          <coneGeometry args={[0.078, 0.06, 8]} />
        </mesh>
        <mesh position={[0, 0.295, 0]} material={materials.ironDark}>
          <cylinderGeometry args={[0.026, 0.032, 0.024, 8]} />
        </mesh>

        {/* Top brass hanging ring / bail */}
        <mesh position={[0, 0.324, 0]} material={materials.agedBrass}>
          <torusGeometry args={[0.026, 0.0055, 8, 16]} />
        </mesh>

        {emitLight && (
          <pointLight
            position={[0, 0.13, 0]}
            color={PALETTE.lanternWarm}
            intensity={lightIntensity * flicker * dimFactor}
            distance={lightDistance}
            decay={1.85}
            castShadow={false}
          />
        )}
      </group>
    </group>
  );
};
