import React, { useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "../../data/design-tokens";
import { MaterialBundle } from "../materials/pbrMaterials";
import { BrassLantern } from "./BrassLantern";

export interface VenetianLanternPostProps {
  materials: MaterialBundle;
  position: [number, number, number];
  rotationY?: number;
  timeSec: number;
  seed?: number;
  emitLight?: boolean;
  dawnProgress?: number;
}

/**
 * Bottom-centered (y = 0) Venetian wrought-iron quay streetlamp with Istrian stone plinth,
 * hanging brass oil lantern, and soft volumetric warm mist halo cone.
 */
export const VenetianLanternPost: React.FC<VenetianLanternPostProps> = ({
  materials,
  position,
  rotationY = 0,
  timeSec,
  seed = 1,
  emitLight = false,
  dawnProgress = 0,
}) => {
  const swayZ = Math.sin(timeSec * 1.45 + seed * 2.1) * 0.055;
  const swayX = Math.cos(timeSec * 1.12 + seed * 1.4) * 0.03;

  const coneMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(PALETTE.lanternWarm) },
        uOpacity: { value: 0.13 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float edgeSoft = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.7);
          float verticalFade = smoothstep(0.0, 0.78, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
          float alpha = edgeSoft * verticalFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
  }, []);

  React.useEffect(() => {
    return () => coneMat.dispose();
  }, [coneMat]);

  const flicker = 0.9 + 0.1 * Math.sin(timeSec * 6.8 + seed * 4.3);
  coneMat.uniforms.uOpacity.value = 0.14 * flicker * (1 - dawnProgress * 0.72);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Ground contact shadow decal */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadow}>
        <planeGeometry args={[1.05, 1.05]} />
      </mesh>

      {/* Carved octagonal Istrian stone plinth */}
      <mesh position={[0, 0.24, 0]} material={materials.istrianStone} castShadow receiveShadow>
        <cylinderGeometry args={[0.17, 0.23, 0.48, 8]} />
      </mesh>
      <mesh position={[0, 0.51, 0]} material={materials.istrianStone} castShadow>
        <cylinderGeometry args={[0.2, 0.17, 0.08, 8]} />
      </mesh>

      {/* Fluted wrought-iron vertical post */}
      <mesh position={[0, 1.72, 0]} material={materials.ironDark} castShadow>
        <cylinderGeometry args={[0.042, 0.06, 2.38, 10]} />
      </mesh>
      <mesh position={[0, 2.94, 0]} material={materials.agedBrass}>
        <sphereGeometry args={[0.062, 10, 10]} />
      </mesh>
      <mesh position={[0, 3.06, 0]} material={materials.ironDark}>
        <coneGeometry args={[0.036, 0.16, 8]} />
      </mesh>

      {/* Horizontal projecting bracket arm + diagonal scroll brace */}
      <mesh position={[0.32, 2.74, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.ironDark} castShadow>
        <cylinderGeometry args={[0.022, 0.026, 0.66, 8]} />
      </mesh>
      <mesh position={[0.2, 2.52, 0]} rotation={[0, 0, -Math.PI / 4]} material={materials.ironDark}>
        <cylinderGeometry args={[0.016, 0.016, 0.52, 8]} />
      </mesh>

      {/* Swinging brass oil lantern + volumetric mist cone */}
      <group position={[0.58, 2.71, 0]} rotation={[swayX, 0, swayZ]}>
        <BrassLantern
          materials={materials}
          timeSec={timeSec}
          seed={seed}
          scale={1.32}
          hangFromTop
          emitLight={emitLight}
          lightIntensity={7.2}
          lightDistance={13.5}
          flameDim={dawnProgress * 0.65}
        />
        <mesh position={[0, -1.22, 0]} material={coneMat}>
          <cylinderGeometry args={[0.16, 1.15, 2.1, 16, 1, true]} />
        </mesh>
      </group>
    </group>
  );
};
