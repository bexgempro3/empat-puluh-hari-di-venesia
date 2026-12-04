import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "../../data/design-tokens";
import { MaterialBundle } from "../materials/pbrMaterials";
import { createSwayingClothMaterial } from "../../components/three/shaders";
import { BrassLantern } from "./BrassLantern";

export interface MedievalCogShipProps {
  materials: MaterialBundle;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  timeSec: number;
  dawnProgress: number;
  seed?: number;
  isHero?: boolean;
}

/**
 * 14th-century Venetian/Genoese merchant Cog ship (~14.5m long, y = 0 at waterline).
 * Features curved clinker hull, raised sterncastle & forecastle, central mast with crow's nest,
 * vertex-billowing tattered sail with red Venetian merchant cross, taut rigging, bow & stern lanterns,
 * and deterministic gentle lagoon swell motion.
 */
export const MedievalCogShip: React.FC<MedievalCogShipProps> = ({
  materials,
  position,
  rotationY = 0,
  scale = 1,
  timeSec,
  dawnProgress,
  seed = 1,
  isHero = true,
}) => {
  // Deterministic gentle sea swell rock
  const heaveY = Math.sin(timeSec * 0.92 + seed * 2.1) * 0.085;
  const pitchX = Math.sin(timeSec * 0.78 + seed * 1.3) * 0.022;
  const rollZ = Math.cos(timeSec * 0.66 + seed * 2.7) * 0.034;

  const { hullGeo, sailMat, pennantMat } = useMemo(() => {
    // Sculpted longitudinal side profile of a 14th-century medieval cog hull
    const shape = new THREE.Shape();
    shape.moveTo(-6.2, -0.75); // stern keel below waterline
    shape.lineTo(5.6, -0.75);  // bow keel
    shape.quadraticCurveTo(7.4, 0.35, 7.6, 2.35); // curved prow stempost
    shape.lineTo(4.6, 2.15);   // forecastle gunwale
    shape.quadraticCurveTo(0.2, 1.55, -4.5, 2.05); // graceful sheer curve midship
    shape.lineTo(-7.1, 2.75);  // high sterncastle rail
    shape.quadraticCurveTo(-7.25, 0.85, -6.2, -0.75);

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: 3.6,
      bevelEnabled: true,
      bevelThickness: 0.42,
      bevelSize: 0.28,
      bevelSegments: 3,
      curveSegments: 16,
    });
    extrude.center();
    // Rotate so bow points along +Z (facing camera / Venice!) and hull bottom sits below y=0
    extrude.rotateY(Math.PI / 2);
    extrude.translate(0, 1.0, 0);

    const sMat = createSwayingClothMaterial(PALETTE.sailCanvas, "#6e2922", 0.42);
    const pMat = createSwayingClothMaterial(PALETTE.quarantineOchre, "#5e221b", 0.22);

    return { hullGeo: extrude, sailMat: sMat, pennantMat: pMat };
  }, []);

  React.useEffect(() => {
    return () => {
      hullGeo.dispose();
      sailMat.dispose();
      pennantMat.dispose();
    };
  }, [hullGeo, sailMat, pennantMat]);

  useLayoutEffect(() => {
    sailMat.uniforms.uTime.value = timeSec + seed * 3.0;
    sailMat.uniforms.uDawn.value = dawnProgress;
    pennantMat.uniforms.uTime.value = timeSec * 1.4 + seed * 5.0;
    pennantMat.uniforms.uDawn.value = dawnProgress;
  }, [sailMat, pennantMat, timeSec, dawnProgress, seed]);

  return (
    <group position={[position[0], position[1] + heaveY, position[2]]} rotation={[pitchX, rotationY, rollZ]} scale={scale}>
      {/* Main clinker-planked tarred oak hull */}
      <mesh geometry={hullGeo} material={materials.tarredHull} castShadow={isHero} receiveShadow />

      {/* Horizontal heavy rubbing strakes / hull ribs on port & starboard */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 2.1, 1.12, 0]} material={materials.weatheredOak}>
            <boxGeometry args={[0.16, 0.18, 12.2]} />
          </mesh>
          <mesh position={[side * 2.02, 0.55, 0]} material={materials.weatheredOak}>
            <boxGeometry args={[0.14, 0.15, 11.4]} />
          </mesh>
        </group>
      ))}

      {/* Main timber deck planks */}
      <mesh position={[0, 1.82, 0.1]} material={materials.weatheredOak} receiveShadow>
        <boxGeometry args={[3.7, 0.14, 11.4]} />
      </mesh>

      {/* Raised Sterncastle (rear cabin + crenellated timber rail) */}
      <group position={[0, 2.55, -4.6]}>
        <mesh material={materials.tarredHull} castShadow={isHero} receiveShadow>
          <boxGeometry args={[3.8, 1.45, 3.8]} />
        </mesh>
        <mesh position={[0, 0.88, 0]} material={materials.weatheredOak}>
          <boxGeometry args={[4.0, 0.22, 4.0]} />
        </mesh>
        {/* Warm dimly glowing cabin stern window */}
        <mesh position={[0, 0.12, -1.92]}>
          <planeGeometry args={[1.35, 0.45]} />
          <meshStandardMaterial
            color="#f0a852"
            emissive={PALETTE.windowAmber}
            emissiveIntensity={1.2 * (1 - dawnProgress * 0.5)}
            toneMapped={false}
          />
        </mesh>
        {/* Sterncastle vertical timber stanchions */}
        {[-1.7, -0.85, 0, 0.85, 1.7].map((x, idx) => (
          <mesh key={idx} position={[x, 1.25, 1.85]} material={materials.weatheredOak}>
            <boxGeometry args={[0.16, 0.55, 0.16]} />
          </mesh>
        ))}
      </group>

      {/* Raised Forecastle (bow fighting platform + protruding bowsprit) */}
      <group position={[0, 2.38, 4.9]}>
        <mesh material={materials.tarredHull} castShadow={isHero}>
          <boxGeometry args={[3.1, 0.95, 2.9]} />
        </mesh>
        <mesh position={[0, 0.62, 0]} material={materials.weatheredOak}>
          <boxGeometry args={[3.3, 0.18, 3.1]} />
        </mesh>
        {/* Protruding oak bowsprit */}
        <mesh position={[0, 0.65, 2.65]} rotation={[Math.PI * 0.36, 0, 0]} material={materials.weatheredOak} castShadow={isHero}>
          <cylinderGeometry args={[0.08, 0.14, 4.4, 8]} />
        </mesh>
        {/* Hanging iron anchor chain */}
        <mesh position={[1.45, -0.75, 0.75]} rotation={[0.12, 0, -0.06]} material={materials.ironDark}>
          <cylinderGeometry args={[0.045, 0.045, 2.4, 6]} />
        </mesh>
      </group>

      {/* Tall central oak mast + crow's nest + yardarm */}
      <group position={[0, 1.8, 0.3]}>
        <mesh position={[0, 5.4, 0]} material={materials.weatheredOak} castShadow={isHero}>
          <cylinderGeometry args={[0.13, 0.24, 10.8, 10]} />
        </mesh>
        {/* Crow's nest lookout basket */}
        <mesh position={[0, 8.85, 0]} material={materials.tarredHull}>
          <cylinderGeometry args={[0.65, 0.48, 0.72, 10]} />
        </mesh>
        {/* Horizontal main yardarm */}
        <mesh position={[0, 7.6, 0.26]} rotation={[0, 0, Math.PI / 2]} material={materials.weatheredOak} castShadow={isHero}>
          <cylinderGeometry args={[0.09, 0.09, 7.6, 8]} />
        </mesh>

        {/* Billowing square medieval canvas sail */}
        <mesh position={[0, 4.75, 0.36]} material={sailMat}>
          <planeGeometry args={[6.9, 5.5, 14, 12]} />
        </mesh>

        {/* Quarantine masthead ochre pennant fluttering from top */}
        <mesh position={[1.15, 10.55, 0]} rotation={[0, 0, Math.PI * 0.5]} material={pennantMat}>
          <planeGeometry args={[0.55, 2.3, 4, 10]} />
        </mesh>

        {/* Shroud rigging cables (port & starboard + forestay & backstay) */}
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * 1.15, 4.5, -0.35]} rotation={[0.04, 0, side * 0.24]} material={materials.ironDark}>
              <cylinderGeometry args={[0.022, 0.022, 9.2, 5]} />
            </mesh>
            <mesh position={[side * 1.15, 4.5, 0.35]} rotation={[-0.04, 0, side * 0.24]} material={materials.ironDark}>
              <cylinderGeometry args={[0.022, 0.022, 9.2, 5]} />
            </mesh>
          </group>
        ))}
        {/* Forestay & backstay */}
        <mesh position={[0, 4.7, 3.1]} rotation={[0.52, 0, 0]} material={materials.ironDark}>
          <cylinderGeometry args={[0.024, 0.024, 10.2, 5]} />
        </mesh>
        <mesh position={[0, 4.9, -2.55]} rotation={[-0.44, 0, 0]} material={materials.ironDark}>
          <cylinderGeometry args={[0.024, 0.024, 10.1, 5]} />
        </mesh>
      </group>

      {/* Deck cargo barrels & crates */}
      {isHero && (
        <group position={[0, 1.9, 1.5]}>
          <mesh position={[-1.0, 0.36, -0.4]} material={materials.weatheredOak}>
            <cylinderGeometry args={[0.32, 0.28, 0.72, 10]} />
          </mesh>
          <mesh position={[-0.55, 0.36, -0.85]} material={materials.weatheredOak}>
            <cylinderGeometry args={[0.3, 0.27, 0.72, 10]} />
          </mesh>
          <mesh position={[0.95, 0.34, -0.3]} material={materials.tarredHull}>
            <boxGeometry args={[0.72, 0.68, 0.72]} />
          </mesh>
        </group>
      )}

      {/* Glowing Bow Lantern (crucial visual hook in Cold Open & Lagoon Shots!) */}
      <group position={[0, 3.32, 6.25]}>
        <mesh position={[0, -0.18, 0]} material={materials.ironDark}>
          <cylinderGeometry args={[0.035, 0.04, 0.45, 6]} />
        </mesh>
        <BrassLantern
          materials={materials}
          timeSec={timeSec}
          seed={seed + 1.2}
          scale={1.55}
          hangFromTop={false}
          emitLight={isHero}
          lightIntensity={8.5}
          lightDistance={15.0}
          flameDim={dawnProgress * 0.6}
        />
      </group>

      {/* Glowing Stern Poop-Deck Lantern */}
      <group position={[0, 3.75, -6.2]}>
        <BrassLantern
          materials={materials}
          timeSec={timeSec}
          seed={seed + 3.4}
          scale={1.45}
          hangFromTop={false}
          emitLight={false}
          flameDim={dawnProgress * 0.6}
        />
      </group>
    </group>
  );
};
