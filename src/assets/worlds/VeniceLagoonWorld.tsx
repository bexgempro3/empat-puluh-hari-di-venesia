import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { getBridgeSurfaceY, LANDMARKS, mulberry32, PALETTE, SCALE } from "../../data/design-tokens";
import { MaterialBundle } from "../materials/pbrMaterials";
import {
  createCanalWaterMaterial,
  createMistSheetMaterial,
  createSwayingClothMaterial,
  createVeniceSkyMaterial,
} from "../../components/three/shaders";
import { MedievalCogShip } from "../props/MedievalCogShip";
import { VenetianLanternPost } from "../props/VenetianLanternPost";
import { WaxSealedDecree } from "../props/WaxSealedDecree";

export interface VeniceLagoonWorldProps {
  materials: MaterialBundle;
  timeSec: number;
  dawnProgress: number; // 0 = foggy nocturnal Venice, 1 = radiant golden Adriatic dawn
  rainIntensity: number; // 0..1 nocturnal drizzle visibility
  fogColorHex: string;
  fogDensity: number;
}

interface PalazzoSpec {
  z: number;
  width: number;
  height: number;
  depth: number;
  wallKind: "terracotta" | "ochre" | "plaster";
  litWindowIdx: number;
  hasBanner: boolean;
  bannerColor: string;
}

const EAST_PALAZZI: PalazzoSpec[] = [
  { z: -0.8, width: 6.8, height: 9.8, depth: 5.5, wallKind: "terracotta", litWindowIdx: 1, hasBanner: true, bannerColor: "#8a2b24" },
  { z: 6.2, width: 7.0, height: 11.4, depth: 5.8, wallKind: "ochre", litWindowIdx: 0, hasBanner: false, bannerColor: "#b88a3b" },
  { z: 13.3, width: 7.2, height: 9.2, depth: 5.5, wallKind: "plaster", litWindowIdx: 2, hasBanner: true, bannerColor: "#8a2b24" },
  { z: 20.4, width: 7.0, height: 10.6, depth: 5.5, wallKind: "terracotta", litWindowIdx: -1, hasBanner: false, bannerColor: "#b88a3b" },
];

const WEST_PALAZZI: PalazzoSpec[] = [
  { z: -0.6, width: 7.0, height: 10.4, depth: 5.5, wallKind: "ochre", litWindowIdx: 0, hasBanner: true, bannerColor: "#b88a3b" },
  { z: 6.5, width: 7.2, height: 9.4, depth: 5.6, wallKind: "terracotta", litWindowIdx: 1, hasBanner: false, bannerColor: "#8a2b24" },
  { z: 13.7, width: 7.0, height: 11.8, depth: 5.8, wallKind: "plaster", litWindowIdx: -1, hasBanner: true, bannerColor: "#8a2b24" },
  { z: 20.8, width: 7.0, height: 9.8, depth: 5.5, wallKind: "ochre", litWindowIdx: 2, hasBanner: false, bannerColor: "#b88a3b" },
];

/**
 * Reusable single Venetian Gothic Palazzo facade facing the canal (grounded below quay surface).
 */
const VenetianPalazzo: React.FC<{
  spec: PalazzoSpec;
  side: "east" | "west";
  materials: MaterialBundle;
  bannerMat: THREE.ShaderMaterial;
  dawnProgress: number;
}> = ({ spec, side, materials, bannerMat, dawnProgress }) => {
  const isEast = side === "east";
  const faceX = isEast ? LANDMARKS.eastFacadeX : LANDMARKS.westFacadeX;
  const centerX = faceX + (isEast ? spec.depth * 0.5 : -spec.depth * 0.5);
  const frontDir = isEast ? -1 : 1; // direction toward canal center
  const wallMat =
    spec.wallKind === "terracotta"
      ? materials.terracottaWall
      : spec.wallKind === "ochre"
        ? materials.ochreWall
        : materials.agedPlaster;

  const baseY = SCALE.quayHeight;
  const windowZs = [-spec.width * 0.3, 0, spec.width * 0.3];

  return (
    <group position={[centerX, baseY, spec.z]}>
      {/* Main building masonry block extending 0.9m below quay level for zero floating undersides */}
      <mesh position={[0, spec.height * 0.5 - 0.45, 0]} material={wallMat} castShadow receiveShadow>
        <boxGeometry args={[spec.depth, spec.height + 0.9, spec.width - 0.14]} />
      </mesh>

      {/* Istrian limestone ground plinth + carved horizontal stringcourse cornices */}
      <mesh position={[frontDir * (spec.depth * 0.5 + 0.04), 0.75, 0]} material={materials.waterlineStone} receiveShadow>
        <boxGeometry args={[0.18, 1.8, spec.width - 0.06]} />
      </mesh>
      <mesh position={[frontDir * (spec.depth * 0.5 + 0.08), 3.7, 0]} material={materials.istrianStone}>
        <boxGeometry args={[0.24, 0.24, spec.width]} />
      </mesh>
      <mesh position={[frontDir * (spec.depth * 0.5 + 0.08), 7.0, 0]} material={materials.istrianStone}>
        <boxGeometry args={[0.24, 0.22, spec.width]} />
      </mesh>
      <mesh position={[frontDir * (spec.depth * 0.5 + 0.14), spec.height - 0.18, 0]} material={materials.istrianStone}>
        <boxGeometry args={[0.38, 0.28, spec.width + 0.12]} />
      </mesh>

      {/* Recessed Venetian arched doorway on ground floor */}
      <group position={[frontDir * (spec.depth * 0.5 + 0.04), 1.32, 0]}>
        <mesh material={materials.istrianStone}>
          <boxGeometry args={[0.24, 2.64, 1.72]} />
        </mesh>
        <mesh position={[frontDir * 0.05, -0.05, 0]} material={materials.tarredHull}>
          <boxGeometry args={[0.2, 2.35, 1.32]} />
        </mesh>
      </group>

      {/* Upper Venetian Gothic shuttered windows (2 stories) */}
      {[5.25, 8.2].map((wy, floorIdx) => {
        if (wy + 0.9 > spec.height) return null;
        return windowZs.map((wz, wIdx) => {
          const isLit = floorIdx === 0 && wIdx === spec.litWindowIdx;
          return (
            <group key={`${floorIdx}-${wIdx}`} position={[frontDir * (spec.depth * 0.5 + 0.05), wy, wz]}>
              {/* Carved Istrian stone window surround + sill */}
              <mesh material={materials.istrianStone}>
                <boxGeometry args={[0.18, 1.78, 1.16]} />
              </mesh>
              <mesh position={[frontDir * 0.1, -0.92, 0]} material={materials.istrianStone}>
                <boxGeometry args={[0.32, 0.14, 1.34]} />
              </mesh>
              {/* Recessed pane (dimly lit amber window or shuttered dark glass) */}
              <mesh position={[frontDir * 0.07, 0, 0]}>
                <boxGeometry args={[0.1, 1.48, 0.84]} />
                {isLit ? (
                  <meshStandardMaterial
                    color="#f2aa55"
                    emissive={PALETTE.windowAmber}
                    emissiveIntensity={1.15 * (1 - dawnProgress * 0.65)}
                    toneMapped={false}
                  />
                ) : (
                  <meshStandardMaterial color="#0d1318" roughness={0.22} metalness={0.18} />
                )}
              </mesh>
              {/* Closed / half-open weathered green Venetian wooden shutters */}
              {!isLit ? (
                <>
                  <mesh position={[frontDir * 0.13, 0, -0.23]} material={materials.shutterWood}>
                    <boxGeometry args={[0.07, 1.46, 0.41]} />
                  </mesh>
                  <mesh position={[frontDir * 0.13, 0, 0.23]} material={materials.shutterWood}>
                    <boxGeometry args={[0.07, 1.46, 0.41]} />
                  </mesh>
                </>
              ) : (
                <>
                  <mesh position={[frontDir * 0.16, 0, -0.58]} rotation={[0, frontDir * 0.45, 0]} material={materials.shutterWood}>
                    <boxGeometry args={[0.06, 1.46, 0.42]} />
                  </mesh>
                  <mesh position={[frontDir * 0.16, 0, 0.58]} rotation={[0, -frontDir * 0.45, 0]} material={materials.shutterWood}>
                    <boxGeometry args={[0.06, 1.46, 0.42]} />
                  </mesh>
                </>
              )}
            </group>
          );
        });
      })}

      {/* Hanging swaying Venetian cloth banner from second floor */}
      {spec.hasBanner && (
        <group position={[frontDir * (spec.depth * 0.5 + 0.45), 6.5, spec.width * 0.18]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.ironDark}>
            <cylinderGeometry args={[0.025, 0.025, 0.85, 6]} />
          </mesh>
          <mesh
            position={[0, -1.15, 0]}
            rotation={[0, isEast ? -Math.PI / 2 : Math.PI / 2, 0]}
            material={bannerMat}
          >
            <planeGeometry args={[0.78, 2.25, 6, 10]} />
          </mesh>
        </group>
      )}

      {/* Pitched Venetian red terracotta tile roof */}
      <mesh
        position={[0, spec.height + 0.85, 0]}
        rotation={[0, Math.PI / 4, 0]}
        material={materials.roofTile}
        castShadow
      >
        <coneGeometry args={[Math.max(spec.width, spec.depth) * 0.72, 1.85, 4]} />
      </mesh>

      {/* Iconic Venetian flared funnel chimney pot ("camino veneziano") */}
      <group position={[frontDir * (spec.depth * 0.2), spec.height + 1.15, spec.width * 0.24]}>
        <mesh position={[0, 0.55, 0]} material={materials.agedPlaster}>
          <cylinderGeometry args={[0.22, 0.28, 1.1, 8]} />
        </mesh>
        <mesh position={[0, 1.35, 0]} material={materials.terracottaWall}>
          <cylinderGeometry args={[0.48, 0.24, 0.55, 10]} />
        </mesh>
      </group>
    </group>
  );
};

/**
 * Grand arched Venetian Istrian stone canal bridge ("Ponte di Pietra") at Z = 4.0.
 * Walkway height strictly matches `getBridgeSurfaceY(x)` so the Plague Doctor never floats or clips.
 */
const PonteDiPietra: React.FC<{ materials: MaterialBundle }> = ({ materials }) => {
  const { archGeo, stepSegments } = useMemo(() => {
    const halfSpan = SCALE.bridgeSpan * 0.5; // 4.8m
    const shape = new THREE.Shape();
    shape.moveTo(-halfSpan - 0.3, -0.6);
    shape.lineTo(-halfSpan - 0.3, SCALE.quayHeight);

    // Upper curved road deck matching getBridgeSurfaceY(x)
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const x = -halfSpan + (i / steps) * SCALE.bridgeSpan;
      shape.lineTo(x, getBridgeSurfaceY(x));
    }
    shape.lineTo(halfSpan + 0.3, -0.6);
    shape.lineTo(3.95, -0.6);

    // Semicircular vaulted arch cutout over the canal water
    const archSteps = 22;
    for (let i = 0; i <= archSteps; i++) {
      const ang = (i / archSteps) * Math.PI;
      const ax = Math.cos(ang) * 3.95;
      const ay = Math.sin(ang) * 2.15;
      shape.lineTo(ax, ay);
    }
    shape.lineTo(-halfSpan - 0.3, -0.6);

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: SCALE.bridgeWidth,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    extrude.translate(0, 0, -SCALE.bridgeWidth * 0.5);

    // Precompute stepped parapet coping posts along both sides of the bridge
    const segs: { x: number; y: number; slope: number }[] = [];
    const nSeg = 14;
    for (let i = 0; i <= nSeg; i++) {
      const x = -halfSpan + (i / nSeg) * SCALE.bridgeSpan;
      const y = getBridgeSurfaceY(x);
      const yNext = getBridgeSurfaceY(x + 0.15);
      const slope = Math.atan2(yNext - y, 0.15);
      segs.push({ x, y, slope });
    }

    return { archGeo: extrude, stepSegments: segs };
  }, []);

  React.useEffect(() => {
    return () => archGeo.dispose();
  }, [archGeo]);

  return (
    <group position={[0, 0, SCALE.bridgeZ]}>
      {/* Main vaulted stone bridge arch */}
      <mesh geometry={archGeo} material={materials.istrianStone} castShadow receiveShadow />

      {/* Carved Istrian stone keystone ornaments on north & south faces */}
      {[-1, 1].map((side) => (
        <mesh
          key={`keystone-${side}`}
          position={[0, 2.38, side * (SCALE.bridgeWidth * 0.5 + 0.08)]}
          material={materials.istrianStone}
          castShadow
        >
          <boxGeometry args={[0.42, 0.52, 0.18]} />
        </mesh>
      ))}

      {/* Stepped stone parapets & carved balusters flanking both sides of the bridge walkway */}
      {[-1, 1].map((side) => {
        const pz = side * (SCALE.bridgeWidth * 0.5 - 0.14);
        return (
          <group key={`parapet-${side}`}>
            {stepSegments.map((seg, idx) => (
              <group key={idx} position={[seg.x, seg.y, pz]}>
                {/* Baluster post */}
                <mesh position={[0, 0.42, 0]} material={materials.istrianStone} castShadow receiveShadow>
                  <boxGeometry args={[0.18, 0.84, 0.24]} />
                </mesh>
                {/* Sloped top stone coping rail */}
                {idx < stepSegments.length - 1 && (
                  <mesh
                    position={[0.34, 0.88, 0]}
                    rotation={[0, 0, seg.slope]}
                    material={materials.istrianStone}
                    castShadow
                  >
                    <boxGeometry args={[0.78, 0.14, 0.32]} />
                  </mesh>
                )}
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
};

/**
 * Persistent 14th-century Venetian Lagoon & Canal World.
 * Shared across EVERY shot in the film so landmarks, geography, and lighting stay 100% continuous.
 */
export const VeniceLagoonWorld: React.FC<VeniceLagoonWorldProps> = ({
  materials,
  timeSec,
  dawnProgress,
  rainIntensity,
  fogColorHex,
  fogDensity,
}) => {
  const {
    skyMat,
    waterMat,
    bannerRedMat,
    bannerGoldMat,
    mistMats,
    bricoleClusters,
    rainSpecs,
    moteSpecs,
    cargoProps,
  } = useMemo(() => {
    const sMat = createVeniceSkyMaterial();
    const wMat = createCanalWaterMaterial();
    const bRed = createSwayingClothMaterial("#7c241e", "#c79a44", 0.14);
    const bGold = createSwayingClothMaterial("#9c7233", "#611f1a", 0.14);
    const mMats = Array.from({ length: 8 }, (_, i) => createMistSheetMaterial(i * 1.9 + 0.5));

    // Clustered Venetian lagoon wooden channel mooring pilings ("bricole")
    const bricoles = [
      { pos: [-5.6, -9.5] as const, lean: 0.05 },
      { pos: [5.8, -11.0] as const, lean: -0.06 },
      { pos: [-9.2, -22.0] as const, lean: 0.04 },
      { pos: [8.8, -24.5] as const, lean: -0.05 },
      { pos: [-22.0, -28.0] as const, lean: 0.07 },
      { pos: [21.0, -30.0] as const, lean: -0.04 },
    ];

    // Deterministic seeded nocturnal drizzle streaks (InstancedMesh)
    const rngRain = mulberry32(134701);
    const rSpecs = Array.from({ length: 240 }, () => ({
      x: (rngRain() - 0.5) * 26,
      y0: rngRain() * 14,
      z: -24 + rngRain() * 44,
      speed: 12 + rngRain() * 6,
      len: 0.45 + rngRain() * 0.45,
    }));

    // Deterministic floating golden Adriatic dawn mist motes (soft fine scale)
    const rngMote = mulberry32(144802);
    const moSpecs = Array.from({ length: 150 }, () => ({
      x: (rngMote() - 0.5) * 22,
      y0: 0.6 + rngMote() * 8.5,
      z: -22 + rngMote() * 36,
      phase: rngMote() * Math.PI * 2,
      scale: 0.014 + rngMote() * 0.024,
    }));

    // Grounded environmental storytelling barrels & spice crates along both quays
    const cargo = [
      { pos: [7.6, SCALE.quayHeight, 1.8] as const, kind: "barrel" as const, rot: 0.2 },
      { pos: [7.9, SCALE.quayHeight, 2.55] as const, kind: "barrel" as const, rot: 0.8 },
      { pos: [7.5, SCALE.quayHeight, 11.4] as const, kind: "crate" as const, rot: 0.15 },
      { pos: [7.7, SCALE.quayHeight + 0.68, 11.45] as const, kind: "crateSmall" as const, rot: -0.22 },
      { pos: [7.9, SCALE.quayHeight, 12.25] as const, kind: "barrel" as const, rot: 0.4 },
      { pos: [-7.5, SCALE.quayHeight, 0.9] as const, kind: "crate" as const, rot: -0.18 },
      { pos: [-7.7, SCALE.quayHeight, 1.75] as const, kind: "barrel" as const, rot: 0.9 },
      { pos: [-7.4, SCALE.quayHeight, 8.8] as const, kind: "barrel" as const, rot: 0.3 },
      { pos: [-7.9, SCALE.quayHeight, 9.55] as const, kind: "barrel" as const, rot: 1.1 },
      { pos: [-7.5, SCALE.quayHeight, 15.8] as const, kind: "crate" as const, rot: 0.25 },
    ];

    return {
      skyMat: sMat,
      waterMat: wMat,
      bannerRedMat: bRed,
      bannerGoldMat: bGold,
      mistMats: mMats,
      bricoleClusters: bricoles,
      rainSpecs: rSpecs,
      moteSpecs: moSpecs,
      cargoProps: cargo,
    };
  }, []);

  React.useEffect(() => {
    return () => {
      skyMat.dispose();
      waterMat.dispose();
      bannerRedMat.dispose();
      bannerGoldMat.dispose();
      mistMats.forEach((m) => m.dispose());
    };
  }, [skyMat, waterMat, bannerRedMat, bannerGoldMat, mistMats]);

  const rainRef = useRef<THREE.InstancedMesh>(null);
  const moteRef = useRef<THREE.InstancedMesh>(null);
  const scratchObj = useMemo(() => new THREE.Object3D(), []);

  // Deterministically update all shader uniforms & InstancedMesh matrices synchronously before render
  useLayoutEffect(() => {
    skyMat.uniforms.uTime.value = timeSec;
    skyMat.uniforms.uDawn.value = dawnProgress;

    waterMat.uniforms.uTime.value = timeSec;
    waterMat.uniforms.uDawn.value = dawnProgress;
    waterMat.uniforms.uFogColor.value.set(fogColorHex);
    waterMat.uniforms.uFogDensity.value = fogDensity;

    bannerRedMat.uniforms.uTime.value = timeSec;
    bannerRedMat.uniforms.uDawn.value = dawnProgress;
    bannerGoldMat.uniforms.uTime.value = timeSec + 1.4;
    bannerGoldMat.uniforms.uDawn.value = dawnProgress;

    mistMats.forEach((m, i) => {
      m.uniforms.uTime.value = timeSec;
      m.uniforms.uDawn.value = dawnProgress;
      m.uniforms.uOpacity.value = (i < 4 ? 0.24 : 0.17) * (1 - dawnProgress * 0.28);
    });

    if (rainRef.current) {
      for (let i = 0; i < rainSpecs.length; i++) {
        const r = rainSpecs[i];
        const y = ((r.y0 - timeSec * r.speed) % 14 + 14) % 14;
        scratchObj.position.set(r.x, y, r.z);
        scratchObj.rotation.set(0, 0, 0.08);
        scratchObj.scale.set(1, r.len * rainIntensity, 1);
        scratchObj.updateMatrix();
        rainRef.current.setMatrixAt(i, scratchObj.matrix);
      }
      rainRef.current.instanceMatrix.needsUpdate = true;
    }

    if (moteRef.current) {
      const moteScaleVis = THREE.MathUtils.smoothstep(dawnProgress, 0.15, 0.85);
      for (let i = 0; i < moteSpecs.length; i++) {
        const m = moteSpecs[i];
        const y = 0.6 + (((m.y0 + timeSec * 0.22) % 8.5) + 8.5) % 8.5;
        const x = m.x + Math.sin(timeSec * 0.65 + m.phase) * 0.35;
        const z = m.z + Math.cos(timeSec * 0.55 + m.phase) * 0.35;
        scratchObj.position.set(x, y, z);
        scratchObj.rotation.set(0, 0, 0);
        const s = m.scale * moteScaleVis * (0.75 + 0.25 * Math.sin(timeSec * 2.2 + m.phase));
        scratchObj.scale.set(s, s, s);
        scratchObj.updateMatrix();
        moteRef.current.setMatrixAt(i, scratchObj.matrix);
      }
      moteRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [
    skyMat,
    waterMat,
    bannerRedMat,
    bannerGoldMat,
    mistMats,
    timeSec,
    dawnProgress,
    rainIntensity,
    fogColorHex,
    fogDensity,
    rainSpecs,
    moteSpecs,
    scratchObj,
  ]);

  // Layered drifting mist sheet placements across canal mouth & around ships
  const mistPlacements: { pos: [number, number, number]; scale: [number, number, number]; rotY: number }[] = [
    { pos: [0, 1.5, -11.5], scale: [18, 4.5, 1], rotY: 0 },
    { pos: [-6.5, 1.8, -22.0], scale: [24, 5.5, 1], rotY: 0.18 },
    { pos: [7.5, 1.6, -26.5], scale: [26, 5.8, 1], rotY: -0.15 },
    { pos: [0, 1.2, -3.5], scale: [11, 3.2, 1], rotY: 0.05 },
    { pos: [0.5, 1.4, 8.5], scale: [10, 3.0, 1], rotY: -0.06 },
    { pos: [-1.0, 1.5, 16.0], scale: [11, 3.2, 1], rotY: 0.08 },
    { pos: [-14, 2.2, -40], scale: [32, 7.5, 1], rotY: 0.25 },
    { pos: [14, 2.2, -44], scale: [34, 7.5, 1], rotY: -0.22 },
  ];

  return (
    <group>
      {/* LAYER 1: Enclosing GLSL Venetian Sky Dome (Night Fog -> Golden Adriatic Dawn) */}
      <mesh material={skyMat}>
        <sphereGeometry args={[135, 32, 20]} />
      </mesh>

      {/* LAYER 2: Far Venetian Lagoon Skyline Silhouettes (Campanile + Domed Basilica) */}
      <group>
        {/* Distant Venetian Campanile Bell Tower */}
        <group position={[LANDMARKS.campanile[0], 0, LANDMARKS.campanile[2]]}>
          <mesh position={[0, 13.5, 0]} material={materials.terracottaWall}>
            <boxGeometry args={[4.4, 27.0, 4.4]} />
          </mesh>
          {/* Arched stone belfry with soft warm distant beacon */}
          <mesh position={[0, 29.2, 0]} material={materials.istrianStone}>
            <boxGeometry args={[4.6, 4.4, 4.6]} />
          </mesh>
          <mesh position={[0, 29.2, 2.35]}>
            <planeGeometry args={[2.1, 2.2]} />
            <meshBasicMaterial color={PALETTE.lanternWarm} toneMapped={false} />
          </mesh>
          {/* Iconic Venetian pyramidal spire */}
          <mesh position={[0, 36.2, 0]} rotation={[0, Math.PI / 4, 0]} material={materials.roofTile}>
            <coneGeometry args={[3.5, 9.6, 4]} />
          </mesh>
        </group>

        {/* Distant Domed Basilica Silhouette & Low Harbor Bastion (pushed slightly farther into atmospheric haze) */}
        <group position={[LANDMARKS.basilica[0] + 6, 0, LANDMARKS.basilica[2] - 12]}>
          <mesh position={[0, 4.6, 0]} material={materials.waterlineStone}>
            <boxGeometry args={[24.0, 9.2, 11.0]} />
          </mesh>
          <mesh position={[0, 9.5, 0]} material={materials.istrianStone}>
            <boxGeometry args={[24.6, 0.7, 11.6]} />
          </mesh>
          <mesh position={[0, 10.6, 0]} material={materials.waterlineStone}>
            <sphereGeometry args={[4.6, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          </mesh>
          <mesh position={[0, 15.6, 0]} material={materials.agedBrass}>
            <cylinderGeometry args={[0.16, 0.45, 2.2, 8]} />
          </mesh>
          <mesh position={[-7.6, 9.8, 0.5]} material={materials.waterlineStone}>
            <sphereGeometry args={[3.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          </mesh>
          <mesh position={[7.6, 9.8, 0.5]} material={materials.waterlineStone}>
            <sphereGeometry args={[3.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          </mesh>
        </group>
      </group>

      {/* LAYER 3: Animated GLSL Venetian Canal & Open Lagoon Water Plane */}
      <mesh position={[0, 0, -24]} rotation={[-Math.PI / 2, 0, 0]} material={waterMat}>
        <planeGeometry args={[220, 220, 48, 48]} />
      </mesh>

      {/* EAST & WEST STONE QUAYS ("Fondamenta") WITH WET COBBLESTONES & MOSS WATERLINE */}
      {[1, -1].map((side) => {
        const isEast = side === 1;
        const centerX = side * 6.9;
        const edgeX = side * SCALE.canalHalfWidth;
        return (
          <group key={`quay-${side}`}>
            {/* Solid mossy stone quay foundation extending deep underwater (y = -0.9 .. 0.82) */}
            <mesh position={[centerX, -0.04, 11.0]} material={materials.waterlineStone} receiveShadow>
              <boxGeometry args={[5.4, 1.72, 33.5]} />
            </mesh>
            {/* Wet cobblestone walkway top slab (y = 0.85m exact!) */}
            <mesh position={[centerX, SCALE.quayHeight - 0.03, 11.0]} material={materials.wetCobble} receiveShadow>
              <boxGeometry args={[5.35, 0.06, 33.4]} />
            </mesh>
            {/* Heavy overhanging Istrian limestone quay coping blocks along water edge */}
            <mesh position={[edgeX + side * 0.24, SCALE.quayHeight - 0.04, 11.0]} material={materials.istrianStone} receiveShadow>
              <boxGeometry args={[0.52, 0.16, 33.6]} />
            </mesh>
            {/* Stone mooring bollards along quay rim */}
            {[-4.2, -0.2, 8.2, 14.0, 20.0].map((bz, bIdx) => (
              <group key={bIdx} position={[edgeX + side * 0.34, SCALE.quayHeight, bz]}>
                <mesh position={[0, 0.22, 0]} material={materials.istrianStone} castShadow receiveShadow>
                  <cylinderGeometry args={[0.14, 0.18, 0.44, 10]} />
                </mesh>
                <mesh position={[0, 0.46, 0]} material={materials.istrianStone}>
                  <sphereGeometry args={[0.15, 10, 8]} />
                </mesh>
              </group>
            ))}
            {/* Grounded stone water-landing steps anchored solidly below waterline (y = -0.6..0.55) */}
            <group position={[edgeX - side * 0.16, 0, -2.8]}>
              <mesh position={[0, 0.02, 0]} material={materials.waterlineStone}>
                <boxGeometry args={[0.48, 1.08, 2.4]} />
              </mesh>
              <mesh position={[-side * 0.34, -0.18, 0]} material={materials.waterlineStone}>
                <boxGeometry args={[0.42, 0.96, 2.4]} />
              </mesh>
            </group>
            {/* Palazzi lining this quay */}
            {(isEast ? EAST_PALAZZI : WEST_PALAZZI).map((spec, idx) => (
              <VenetianPalazzo
                key={idx}
                spec={spec}
                side={isEast ? "east" : "west"}
                materials={materials}
                bannerMat={spec.bannerColor === "#8a2b24" ? bannerRedMat : bannerGoldMat}
                dawnProgress={dawnProgress}
              />
            ))}
          </group>
        );
      })}

      {/* Architectural Venetian Gothic Canal-Arch Palazzo closing the south alley (Z = +26.5) */}
      <group position={[0, 0, 26.5]}>
        {/* Left & Right stone water piers flanking a dark vaulted canal archway */}
        <mesh position={[-6.8, 4.6, 0]} material={materials.terracottaWall} receiveShadow>
          <boxGeometry args={[7.4, 9.8, 3.2]} />
        </mesh>
        <mesh position={[6.8, 4.6, 0]} material={materials.ochreWall} receiveShadow>
          <boxGeometry args={[7.4, 9.8, 3.2]} />
        </mesh>
        {/* Upper Venetian bridge-palazzo spanning over the dark canal arch opening */}
        <mesh position={[0, 6.8, 0]} material={materials.agedPlaster} receiveShadow>
          <boxGeometry args={[7.6, 5.4, 3.0]} />
        </mesh>
        {/* Deep dark interior canal tunnel backdrop behind arch */}
        <mesh position={[0, 2.1, 1.3]}>
          <boxGeometry args={[6.4, 4.6, 0.3]} />
          <meshBasicMaterial color="#070c11" />
        </mesh>
        {/* Carved Istrian stone arch lintel & cornice moldings */}
        <mesh position={[0, 4.15, -1.56]} material={materials.istrianStone}>
          <boxGeometry args={[18.8, 0.32, 0.34]} />
        </mesh>
        <mesh position={[0, 9.55, -1.56]} material={materials.istrianStone}>
          <boxGeometry args={[19.2, 0.36, 0.42]} />
        </mesh>
        {/* Grounded waterline plinths on left/right piers */}
        <mesh position={[-6.8, 0.9, -1.62]} material={materials.waterlineStone}>
          <boxGeometry args={[7.4, 2.2, 0.24]} />
        </mesh>
        <mesh position={[6.8, 0.9, -1.62]} material={materials.waterlineStone}>
          <boxGeometry args={[7.4, 2.2, 0.24]} />
        </mesh>
        {/* Upper Venetian arched windows with warm dimly lit amber glass & shutters */}
        {[-6.2, -1.4, 1.4, 6.2].map((wx, idx) => (
          <group key={idx} position={[wx, 6.65, -1.58]}>
            <mesh material={materials.istrianStone}>
              <boxGeometry args={[1.28, 1.92, 0.22]} />
            </mesh>
            <mesh position={[0, 0, -0.08]}>
              <boxGeometry args={[0.92, 1.56, 0.12]} />
              {idx === 1 || idx === 3 ? (
                <meshStandardMaterial
                  color="#e89c46"
                  emissive={PALETTE.windowAmber}
                  emissiveIntensity={1.0 * (1 - dawnProgress * 0.6)}
                  toneMapped={false}
                />
              ) : (
                <meshStandardMaterial color="#0d1318" roughness={0.25} />
              )}
            </mesh>
          </group>
        ))}
        {/* Pitched terracotta tile roofs breaking into the misty night sky */}
        <mesh position={[-5.2, 10.6, 0]} rotation={[0, Math.PI / 4, 0]} material={materials.roofTile}>
          <coneGeometry args={[5.8, 2.2, 4]} />
        </mesh>
        <mesh position={[5.2, 10.6, 0]} rotation={[0, Math.PI / 4, 0]} material={materials.roofTile}>
          <coneGeometry args={[5.8, 2.2, 4]} />
        </mesh>
      </group>

      {/* GRAND ARCHED STONE CANAL BRIDGE (Ponte di Pietra at Z = 4.0) */}
      <PonteDiPietra materials={materials} />

      {/* VENETIAN QUAY STREETLAMPS (Hero lamps emit motivated warm light) */}
      {LANDMARKS.quayLamps.map((lamp, idx) => (
        <VenetianLanternPost
          key={idx}
          materials={materials}
          position={[lamp.pos[0], lamp.pos[1], lamp.pos[2]]}
          rotationY={lamp.side === "east" ? Math.PI : 0}
          timeSec={timeSec}
          seed={idx * 1.7 + 0.5}
          emitLight={lamp.isHero}
          dawnProgress={dawnProgress}
        />
      ))}

      {/* HERO HARBOUR QUARANTINE DECREE ("XL · QUARANTA GIORNI") */}
      <WaxSealedDecree
        materials={materials}
        position={[LANDMARKS.decreePost[0], LANDMARKS.decreePost[1], LANDMARKS.decreePost[2]]}
        rotationY={-0.78}
        timeSec={timeSec}
        dawnProgress={dawnProgress}
      />

      {/* ENVIRONMENTAL STORYTELLING QUAY CARGO (Abandoned Spice Barrels & Crates) */}
      {cargoProps.map((item, idx) => (
        <group key={idx} position={[item.pos[0], item.pos[1], item.pos[2]]} rotation={[0, item.rot, 0]}>
          {item.kind === "barrel" ? (
            <>
              <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadow}>
                <planeGeometry args={[0.85, 0.85]} />
              </mesh>
              <mesh position={[0, 0.42, 0]} material={materials.weatheredOak} castShadow receiveShadow>
                <cylinderGeometry args={[0.29, 0.27, 0.84, 12]} />
              </mesh>
              <mesh position={[0, 0.22, 0]} material={materials.ironDark}>
                <torusGeometry args={[0.285, 0.014, 6, 14]} />
              </mesh>
              <mesh position={[0, 0.62, 0]} material={materials.ironDark}>
                <torusGeometry args={[0.285, 0.014, 6, 14]} />
              </mesh>
            </>
          ) : (
            <>
              <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadow}>
                <planeGeometry args={[1.05, 1.05]} />
              </mesh>
              <mesh
                position={[0, item.kind === "crateSmall" ? 0.24 : 0.34, 0]}
                material={materials.tarredHull}
                castShadow
                receiveShadow
              >
                <boxGeometry
                  args={item.kind === "crateSmall" ? [0.48, 0.48, 0.48] : [0.76, 0.68, 0.72]}
                />
              </mesh>
            </>
          )}
        </group>
      ))}

      {/* CLUSTERED VENETIAN WOODEN CHANNEL PILINGS ("Bricole") IN THE LAGOON */}
      {bricoleClusters.map((b, idx) => (
        <group key={`bricola-${idx}`} position={[b.pos[0], 0, b.pos[1]]}>
          {[
            [0, 0, 0],
            [0.32, -0.1, 0.24],
            [-0.28, -0.15, 0.22],
          ].map(([ox, oy, oz], pIdx) => (
            <mesh
              key={pIdx}
              position={[ox, 1.15 + oy, oz]}
              rotation={[b.lean * (pIdx - 1), 0, b.lean * (1 - pIdx * 0.5)]}
              material={materials.tarredHull}
              castShadow
            >
              <cylinderGeometry args={[0.13, 0.16, 3.6, 8]} />
            </mesh>
          ))}
          {/* Iron band binding the bricola cluster */}
          <mesh position={[0, 2.25, 0.14]} rotation={[Math.PI / 2, 0, 0]} material={materials.ironDark}>
            <torusGeometry args={[0.36, 0.032, 6, 12]} />
          </mesh>
        </group>
      ))}

      {/* QUARANTINED MEDIEVAL MERCHANT FLEET (1 Hero Cog + 2 Sister Cogs at Anchor) */}
      <MedievalCogShip
        materials={materials}
        position={[LANDMARKS.heroShip[0], LANDMARKS.heroShip[1], LANDMARKS.heroShip[2]]}
        rotationY={0.32}
        scale={1.0}
        timeSec={timeSec}
        dawnProgress={dawnProgress}
        seed={1.0}
        isHero
      />
      <MedievalCogShip
        materials={materials}
        position={[LANDMARKS.sisterShipLeft[0], LANDMARKS.sisterShipLeft[1], LANDMARKS.sisterShipLeft[2]]}
        rotationY={-0.38}
        scale={0.94}
        timeSec={timeSec}
        dawnProgress={dawnProgress}
        seed={2.7}
        isHero={false}
      />
      <MedievalCogShip
        materials={materials}
        position={[LANDMARKS.sisterShipRight[0], LANDMARKS.sisterShipRight[1], LANDMARKS.sisterShipRight[2]]}
        rotationY={0.48}
        scale={0.88}
        timeSec={timeSec}
        dawnProgress={dawnProgress}
        seed={4.3}
        isHero={false}
      />

      {/* LAYER 4: LIVING ATMOSPHERIC MOTION (Drifting Mist Sheets + Nocturnal Drizzle + Dawn Motes) */}
      {mistPlacements.map((mp, idx) => (
        <mesh
          key={`mist-${idx}`}
          position={mp.pos}
          rotation={[0, mp.rotY, 0]}
          scale={mp.scale}
          material={mistMats[idx]}
        >
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}

      {/* Nocturnal drizzle streaks */}
      <instancedMesh ref={rainRef} args={[undefined, undefined, rainSpecs.length]} visible={rainIntensity > 0.02}>
        <boxGeometry args={[0.012, 1.0, 0.012]} />
        <meshBasicMaterial
          color="#9cb6ca"
          transparent
          opacity={0.28 * rainIntensity}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Soft golden Adriatic dawn dust/mist motes */}
      <instancedMesh ref={moteRef} args={[undefined, undefined, moteSpecs.length]} visible={dawnProgress > 0.14}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial
          color="#ffd796"
          transparent
          opacity={0.48}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
};
