import React from "react";
import { MaterialBundle } from "../materials/pbrMaterials";

export interface PhysicianCaneProps {
  materials: MaterialBundle;
  /** When holdFromGrip=true, origin (0,0,0) is at the physician's hand grip (~0.94m from tip) */
  holdFromGrip?: boolean;
}

/**
 * Medieval oak physician's cane (1.22m long) used to examine patients without touch.
 * Features iron tip ferrule, turned oak shaft, brass collar, and antique brass hourglass finial.
 */
export const PhysicianCane: React.FC<PhysicianCaneProps> = ({
  materials,
  holdFromGrip = true,
}) => {
  const offsetY = holdFromGrip ? -0.94 : 0;

  return (
    <group position={[0, offsetY, 0]}>
      {/* Iron tip ferrule resting at y=0 */}
      <mesh position={[0, 0.045, 0]} material={materials.ironDark} castShadow>
        <cylinderGeometry args={[0.011, 0.0085, 0.09, 10]} />
      </mesh>
      {/* Main turned weathered oak shaft */}
      <mesh position={[0, 0.60, 0]} material={materials.weatheredOak} castShadow>
        <cylinderGeometry args={[0.015, 0.011, 1.02, 12]} />
      </mesh>
      {/* Leather hand-grip wrap */}
      <mesh position={[0, 0.96, 0]} material={materials.waxedLeather}>
        <cylinderGeometry args={[0.0175, 0.0165, 0.16, 12]} />
      </mesh>
      {/* Lower & upper decorative brass rings */}
      <mesh position={[0, 0.875, 0]} material={materials.agedBrass}>
        <torusGeometry args={[0.017, 0.004, 8, 14]} />
      </mesh>
      <mesh position={[0, 1.05, 0]} material={materials.agedBrass}>
        <cylinderGeometry args={[0.022, 0.018, 0.036, 12]} />
      </mesh>
      {/* Sculpted brass finial (pommel + hourglass crown) */}
      <mesh position={[0, 1.11, 0]} material={materials.agedBrass} castShadow>
        <sphereGeometry args={[0.03, 14, 12]} />
      </mesh>
      <mesh position={[0, 1.155, 0]} material={materials.agedBrass}>
        <cylinderGeometry args={[0.018, 0.012, 0.045, 10]} />
      </mesh>
      <mesh position={[0, 1.195, 0]} material={materials.agedBrass}>
        <octahedronGeometry args={[0.022, 1]} />
      </mesh>
    </group>
  );
};
