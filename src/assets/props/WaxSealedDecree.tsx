import React from "react";
import { MaterialBundle } from "../materials/pbrMaterials";
import { BrassLantern } from "./BrassLantern";

export interface WaxSealedDecreeProps {
  materials: MaterialBundle;
  position: [number, number, number];
  rotationY?: number;
  timeSec: number;
  dawnProgress?: number;
}

/**
 * Hero storytelling prop for Scene 6A ("XL · QUARANTA GIORNI" Venetian Harbor Quarantine Decree).
 * Bottom-centered (y = 0): heavy oak harbour post, beveled wooden placard board,
 * gently fluttering unrolled parchment scroll with 3D crimson wax seal & silk ribbons,
 * and dedicated overhead iron bracket brass lantern illuminating the carved inscription.
 */
export const WaxSealedDecree: React.FC<WaxSealedDecreeProps> = ({
  materials,
  position,
  rotationY = 0,
  timeSec,
  dawnProgress = 0,
}) => {
  const scrollFlutter = Math.sin(timeSec * 2.1) * 0.045 + Math.sin(timeSec * 4.3) * 0.018;
  const lanternSway = Math.sin(timeSec * 1.7 + 0.8) * 0.04;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Ground contact shadow */}
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadow}>
        <planeGeometry args={[1.45, 0.9]} />
      </mesh>

      {/* Stone anchor collar at base */}
      <mesh position={[0, 0.14, 0]} material={materials.istrianStone} castShadow receiveShadow>
        <boxGeometry args={[1.18, 0.28, 0.34]} />
      </mesh>

      {/* Twin weathered oak harbour posts */}
      <mesh position={[-0.44, 1.18, 0]} material={materials.weatheredOak} castShadow receiveShadow>
        <boxGeometry args={[0.11, 2.12, 0.11]} />
      </mesh>
      <mesh position={[0.44, 1.18, 0]} material={materials.weatheredOak} castShadow receiveShadow>
        <boxGeometry args={[0.11, 2.12, 0.11]} />
      </mesh>

      {/* Sloped weathered timber rain-hood canopy over the decree */}
      <mesh position={[0, 2.26, 0.06]} rotation={[0.24, 0, 0]} material={materials.tarredHull} castShadow>
        <boxGeometry args={[1.28, 0.07, 0.54]} />
      </mesh>

      {/* Main carved oak decree placard ("XL · QUARANTA GIORNI") */}
      <group position={[0, 1.72, 0.05]}>
        <mesh material={materials.tarredHull} castShadow receiveShadow>
          <boxGeometry args={[1.04, 0.56, 0.055]} />
        </mesh>
        {/* Front inscribed wooden sign face */}
        <mesh position={[0, 0, 0.03]} material={materials.decreeBoard}>
          <planeGeometry args={[0.98, 0.5]} />
        </mesh>
        {/* Iron mounting straps */}
        <mesh position={[-0.44, 0, 0.032]} material={materials.ironDark}>
          <boxGeometry args={[0.045, 0.54, 0.015]} />
        </mesh>
        <mesh position={[0.44, 0, 0.032]} material={materials.ironDark}>
          <boxGeometry args={[0.045, 0.54, 0.015]} />
        </mesh>
      </group>

      {/* Hanging unrolled Doge parchment decree + 3D beveled crimson wax seal */}
      <group position={[0.04, 1.38, 0.09]} rotation={[scrollFlutter, 0, 0]}>
        {/* Top wooden scroll roller */}
        <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.weatheredOak} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 0.52, 10]} />
        </mesh>
        {/* Parchment sheet */}
        <mesh position={[0, -0.26, 0.008]} material={materials.parchmentScroll} castShadow>
          <planeGeometry args={[0.44, 0.52]} />
        </mesh>
        {/* Bottom wooden roller weighting the parchment */}
        <mesh position={[0, -0.52, 0.01]} rotation={[0, 0, Math.PI / 2]} material={materials.weatheredOak}>
          <cylinderGeometry args={[0.018, 0.018, 0.48, 10]} />
        </mesh>

        {/* Sculpted glossy crimson Venetian wax seal + silk ribbon */}
        <group position={[0.11, -0.40, 0.022]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.waxCrimson} castShadow>
            <cylinderGeometry args={[0.046, 0.052, 0.018, 18]} />
          </mesh>
          <mesh position={[0, 0, 0.008]} material={materials.waxCrimson}>
            <torusGeometry args={[0.036, 0.008, 8, 18]} />
          </mesh>
          {/* Twin trailing crimson wax-seal ribbons */}
          <mesh position={[-0.018, -0.075, -0.004]} rotation={[0, 0, 0.14]} material={materials.waxCrimson}>
            <boxGeometry args={[0.016, 0.12, 0.004]} />
          </mesh>
          <mesh position={[0.018, -0.085, -0.004]} rotation={[0, 0, -0.18]} material={materials.waxCrimson}>
            <boxGeometry args={[0.016, 0.14, 0.004]} />
          </mesh>
        </group>
      </group>

      {/* Dedicated small iron bracket & glowing lantern illuminating the decree */}
      <mesh position={[0.56, 2.08, 0.24]} rotation={[Math.PI / 2, 0, 0]} material={materials.ironDark}>
        <cylinderGeometry args={[0.014, 0.016, 0.46, 8]} />
      </mesh>
      <group position={[0.56, 2.06, 0.44]} rotation={[0, 0, lanternSway]}>
        <BrassLantern
          materials={materials}
          timeSec={timeSec}
          seed={4.2}
          scale={0.95}
          hangFromTop
          emitLight
          lightIntensity={3.8}
          lightDistance={6.0}
          flameDim={dawnProgress * 0.6}
        />
      </group>
    </group>
  );
};
