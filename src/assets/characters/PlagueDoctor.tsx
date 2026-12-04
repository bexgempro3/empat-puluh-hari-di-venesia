import React, { useMemo } from "react";
import * as THREE from "three";
import { SCALE } from "../../data/design-tokens";
import { MaterialBundle } from "../materials/pbrMaterials";
import { BrassLantern } from "../props/BrassLantern";
import { PhysicianCane } from "../props/PhysicianCane";

export interface PlagueDoctorProps {
  materials: MaterialBundle;
  position?: [number, number, number];
  rotationY?: number;
  timeSec: number;
  distanceTraveled?: number;
  walkWeight?: number;
  lanternRaise?: number;
  headYaw?: number;
  headPitch?: number;
  torsoTwist?: number;
  lanternLightOn?: boolean;
  lanternIntensity?: number;
  dawnProgress?: number;
}

/**
 * Build a sculpted, outward-facing curved Venetian Plague Doctor beak mask (0.24m curved projection).
 * Fixed outward face winding + flared sculpted cheek plate + sharp anatomical hooked tip.
 */
function buildSculptedBeakGeometry(): THREE.BufferGeometry {
  const rings = 18;
  const radSegs = 20;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= rings; i++) {
    const u = i / rings; // 0 = face cheek bridge, 1 = curved hooked tip
    const z = 0.048 + u * 0.235;
    const centerY = 0.012 - Math.pow(u, 1.75) * 0.088;

    // Wide sculpted cheek bridge tapering cleanly into an iconic hooked beak
    const rx = 0.084 * Math.pow(1 - u, 0.88) + 0.008;
    const ry = 0.078 * Math.pow(1 - u, 0.94) + 0.009;

    for (let j = 0; j <= radSegs; j++) {
      const v = j / radSegs;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Pronounced dorsal beak ridge along top & sculpted flat underside
      const crest = sinT > 0 ? Math.pow(sinT, 3.2) * 0.016 * (1 - u * 0.35) : 0;
      const underFlatten = sinT < 0 ? 0.74 : 1.0;

      const x = cosT * rx;
      const y = centerY + sinT * ry * underFlatten + crest;

      positions.push(x, y, z);
      uvs.push(v, u);
    }
  }

  // Correct outward-facing CCW winding!
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = (i + 1) * (radSegs + 1) + j;
      const c = (i + 1) * (radSegs + 1) + (j + 1);
      const d = i * (radSegs + 1) + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // Solid hooked tip cap
  const tipIdx = positions.length / 3;
  positions.push(0, 0.012 - 0.095, 0.292);
  uvs.push(0.5, 1.0);
  const lastRingStart = rings * (radSegs + 1);
  for (let j = 0; j < radSegs; j++) {
    indices.push(lastRingStart + j, lastRingStart + j + 1, tipIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a fluted, softly pleated cylindrical fabric geometry (for draped shoulder cape & sweeping ankle robe)
 * so cloth has real sculptural folds instead of smooth geometric cones or flat rectangular planks!
 */
function buildPleatedGarmentGeometry(
  topR: number,
  bottomR: number,
  height: number,
  pleats: number,
  pleatDepth: number,
  topCurve = 0.08
): THREE.BufferGeometry {
  const segsY = 12;
  const segsR = 36;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY; // 0 = top, 1 = bottom hem
    const y = -v * height;
    // Slight organic bell flare curve
    const baseR = THREE.MathUtils.lerp(topR, bottomR, Math.pow(v, 0.82)) + Math.sin(v * Math.PI) * topCurve;

    for (let ir = 0; ir <= segsR; ir++) {
      const u = ir / segsR;
      const theta = u * Math.PI * 2;
      // Organic cloth folds deepen smoothly toward the hanging hem
      const fold =
        (Math.sin(theta * pleats) * 0.65 + Math.cos(theta * (pleats + 2) + 0.7) * 0.35) *
        pleatDepth *
        Math.pow(v, 1.15);
      // Slight natural shoulder width elongation along X
      const rx = (baseR + fold) * (1.08 - v * 0.04);
      const rz = (baseR + fold) * (0.94 + v * 0.04);

      const x = Math.cos(theta) * rx;
      const z = Math.sin(theta) * rz;

      positions.push(x, y, z);
      uvs.push(u * 2, 1 - v);
    }
  }

  for (let iy = 0; iy < segsY; iy++) {
    for (let ir = 0; ir < segsR; ir++) {
      const a = iy * (segsR + 1) + ir;
      const b = (iy + 1) * (segsR + 1) + ir;
      const c = (iy + 1) * (segsR + 1) + (ir + 1);
      const d = iy * (segsR + 1) + (ir + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildDoctorGeometries() {
  // Wide-brimmed Venetian physician hat with subtle organic swoop
  const hatPts = [
    new THREE.Vector2(0.0, 0.145),
    new THREE.Vector2(0.088, 0.145),
    new THREE.Vector2(0.118, 0.125),
    new THREE.Vector2(0.122, 0.022),
    new THREE.Vector2(0.132, 0.008),
    new THREE.Vector2(0.23, -0.008),
    new THREE.Vector2(0.305, -0.024),
    new THREE.Vector2(0.312, -0.032),
    new THREE.Vector2(0.295, -0.035),
    new THREE.Vector2(0.118, -0.004),
  ];
  const hatGeo = new THREE.LatheGeometry(hatPts, 32);

  // Broad sweeping pleated shoulder capelet draping naturally OVER the shoulder joints (zero exposed ball joints!)
  const mantleGeo = buildPleatedGarmentGeometry(0.115, 0.345, 0.36, 9, 0.018, 0.055);

  // Full-length pleated waxed-leather physician's coat skirt (sweeps gracefully from waist to ankles!)
  const robeSkirtGeo = buildPleatedGarmentGeometry(0.185, 0.34, 0.80, 11, 0.024, 0.015);

  // Tailored upper coat torso underneath mantle
  const torsoPts = [
    new THREE.Vector2(0.175, 0.0),
    new THREE.Vector2(0.158, 0.12),
    new THREE.Vector2(0.178, 0.28),
    new THREE.Vector2(0.215, 0.45),
    new THREE.Vector2(0.165, 0.52),
    new THREE.Vector2(0.095, 0.55),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 24);

  const beakGeo = buildSculptedBeakGeometry();

  return { hatGeo, mantleGeo, robeSkirtGeo, torsoGeo, beakGeo };
}

/**
 * Upgraded Feature-Film Articulated 14th-Century Plague Doctor ("Il Medico") Rig.
 * Metric locked: 1.78m stature, bottom-centered (y = 0 at boot soles), forward = +Z.
 * Features iconic weathered bone-ivory curved beak mask, gleaming brass glass goggles with catchlights,
 * draped fluted shoulder capelet, and sweeping pleated ankle cloak with deterministic follow-through.
 */
export const PlagueDoctor: React.FC<PlagueDoctorProps> = ({
  materials,
  position = [0, 0, 0],
  rotationY = 0,
  timeSec,
  distanceTraveled = 0,
  walkWeight = 0,
  lanternRaise = 0,
  headYaw = 0,
  headPitch = 0,
  torsoTwist = 0,
  lanternLightOn = true,
  lanternIntensity = 6.5,
  dawnProgress = 0,
}) => {
  const { hatGeo, mantleGeo, robeSkirtGeo, torsoGeo, beakGeo, catchlightMat, eyeRecessMat, darkLeatherMat } =
    useMemo(() => {
      const geos = buildDoctorGeometries();
      const clMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.45, 1.18, 0.78), // restrained warm specular catchlight bead
        toneMapped: false,
      });
      const recMat = new THREE.MeshStandardMaterial({
        color: "#050709",
        roughness: 0.95,
        metalness: 0.0,
      });
      const dLeather = new THREE.MeshStandardMaterial({
        color: "#221a15",
        roughness: 0.82,
        metalness: 0.04,
      });
      return { ...geos, catchlightMat: clMat, eyeRecessMat: recMat, darkLeatherMat: dLeather };
    }, []);

  React.useEffect(() => {
    return () => {
      hatGeo.dispose();
      mantleGeo.dispose();
      robeSkirtGeo.dispose();
      torsoGeo.dispose();
      beakGeo.dispose();
      catchlightMat.dispose();
      eyeRecessMat.dispose();
      darkLeatherMat.dispose();
    };
  }, [hatGeo, mantleGeo, robeSkirtGeo, torsoGeo, beakGeo, catchlightMat, eyeRecessMat, darkLeatherMat]);

  // Deterministic living motion
  const stridePhase = (distanceTraveled / SCALE.doctorStrideLength) * Math.PI * 2;
  const w = THREE.MathUtils.clamp(walkWeight, 0, 1);

  const legSwingL = Math.sin(stridePhase) * 0.36 * w;
  const legSwingR = Math.sin(stridePhase + Math.PI) * 0.36 * w;
  const kneeBendL = Math.max(0, -Math.cos(stridePhase)) * 0.38 * w;
  const kneeBendR = Math.max(0, -Math.cos(stridePhase + Math.PI)) * 0.38 * w;

  const hipBobY = Math.abs(Math.cos(stridePhase)) * 0.032 * w;
  const hipSwayX = Math.sin(stridePhase) * 0.022 * w;
  const hipYaw = Math.sin(stridePhase) * 0.055 * w;

  const breath = Math.sin(timeSec * 1.42) * 0.011;
  const shoulderBreath = Math.sin(timeSec * 1.42 - 0.5) * 0.015;

  // Secondary follow-through inertia on sweeping robe & cape
  const laggedPhase = stridePhase - 0.48;
  const robeSwayX = Math.sin(timeSec * 1.85) * 0.032 + w * 0.065;
  const robeSwayZ = Math.sin(laggedPhase) * 0.055 * w + Math.cos(timeSec * 1.4) * 0.018;

  // Right arm (Brass Oil Lantern carry -> lifted heroic inspection)
  const raise = THREE.MathUtils.clamp(lanternRaise, 0, 1);
  const rShoulderX = THREE.MathUtils.lerp(-0.20 + legSwingL * 0.5, -0.74, raise) + shoulderBreath;
  const rShoulderZ = THREE.MathUtils.lerp(-0.14, -0.18, raise);
  const rElbowX = THREE.MathUtils.lerp(-0.42, -0.78, raise);
  const lanternPendulumX = -(rShoulderX + rElbowX) + Math.sin(laggedPhase) * 0.12 * w + Math.sin(timeSec * 1.7) * 0.035;
  const lanternPendulumZ = -rShoulderZ + Math.cos(timeSec * 1.3) * 0.03;

  // Left arm (Oak Physician's Cane)
  const lShoulderX = -0.16 + legSwingR * 0.48 - shoulderBreath;
  const lShoulderZ = 0.14;
  const lElbowX = -0.32 - Math.max(0, Math.sin(stridePhase)) * 0.16 * w;
  const caneCounterX = -(lShoulderX + lElbowX) * 0.85 + 0.06;

  const spinePitch = 0.04 + w * 0.035 - breath * 0.45;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Grounded contact ambient-occlusion shadow directly beneath boots */}
      <mesh position={[0, 0.012, 0.04]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadow}>
        <planeGeometry args={[1.05, 1.05]} />
      </mesh>

      {/* PELVIS ROOT (y = 0.90m exact leg length -> boot soles touch y = 0.0) */}
      <group position={[hipSwayX, 0.90 + hipBobY, 0]} rotation={[0, hipYaw, 0]}>
        {/* Sweeping Full-Length Pleated Waxed-Leather Coat Skirt (zero flat planks!) */}
        <group position={[0, 0.06, 0]} rotation={[robeSwayX, 0, robeSwayZ]}>
          <mesh geometry={robeSkirtGeo} material={materials.waxedLeather} castShadow receiveShadow />
        </group>

        {/* --- TORSO GROUP --- */}
        <group position={[0, 0.05 + breath, 0]} rotation={[spinePitch, torsoTwist, 0]}>
          <mesh geometry={torsoGeo} material={materials.waxedLeather} castShadow receiveShadow />

          {/* Wide dark leather waist belt + antique brass buckle + leather herb satchel */}
          <mesh position={[0, 0.065, 0]} material={darkLeatherMat} castShadow>
            <cylinderGeometry args={[0.176, 0.184, 0.08, 22]} />
          </mesh>
          <mesh position={[0, 0.065, 0.182]} material={materials.agedBrass}>
            <boxGeometry args={[0.072, 0.062, 0.022]} />
          </mesh>
          <mesh position={[-0.19, -0.04, 0.07]} rotation={[0.08, 0.3, 0.14]} material={darkLeatherMat} castShadow>
            <boxGeometry args={[0.075, 0.135, 0.105]} />
          </mesh>
          <mesh position={[-0.21, 0.005, 0.08]} material={materials.agedBrass}>
            <sphereGeometry args={[0.012, 8, 8]} />
          </mesh>

          {/* BROAD DRAPED FLUTED SHOULDER MANTLE (Covers upper arms & shoulders seamlessly!) */}
          <group position={[0, 0.56, 0]} rotation={[robeSwayX * 0.4, 0, robeSwayZ * 0.4]}>
            <mesh geometry={mantleGeo} material={materials.mantleCloth} castShadow receiveShadow />
          </group>

          {/* High standing leather collar + twin antique brass cloak clasps */}
          <mesh position={[0, 0.54, 0.005]} material={materials.mantleCloth} castShadow>
            <cylinderGeometry args={[0.125, 0.148, 0.095, 20]} />
          </mesh>
          <mesh position={[0, 0.495, 0.165]} material={materials.agedBrass}>
            <boxGeometry args={[0.095, 0.024, 0.024]} />
          </mesh>
          <mesh position={[-0.046, 0.495, 0.172]} material={materials.agedBrass}>
            <sphereGeometry args={[0.016, 10, 10]} />
          </mesh>
          <mesh position={[0.046, 0.495, 0.172]} material={materials.agedBrass}>
            <sphereGeometry args={[0.016, 10, 10]} />
          </mesh>

          {/* --- NECK & HEAD GROUP (Iconic Bone-Ivory Beak Mask + Brass Goggles + Wide Hat) --- */}
          <group position={[0, 0.55, 0.01]} rotation={[headPitch, headYaw, 0]}>
            {/* Seamless dark hooded neck shroud */}
            <mesh position={[0, 0.045, 0]} material={materials.mantleCloth} castShadow>
              <cylinderGeometry args={[0.102, 0.132, 0.14, 18]} />
            </mesh>

            {/* Head center (world y ~ 1.63m) */}
            <group position={[0, 0.135, 0.01]}>
              {/* Dark cloth hooded cranium */}
              <mesh scale={[0.94, 1.06, 1.0]} material={materials.mantleCloth} castShadow receiveShadow>
                <sphereGeometry args={[0.12, 24, 18]} />
              </mesh>

              {/* Sculpted Venetian pale bone-ivory cheek faceplate anchoring mask smoothly into hood */}
              <mesh position={[0, -0.005, 0.068]} scale={[0.88, 0.92, 0.55]} material={materials.beakLeather} castShadow receiveShadow>
                <sphereGeometry args={[0.105, 20, 16]} />
              </mesh>

              {/* ICONIC SCULPTED CURVED VENETIAN BEAK MASK (Fixed outward normals!) */}
              <mesh geometry={beakGeo} material={materials.beakLeather} castShadow receiveShadow />

              {/* Subtle dark stitched center leather seam running along beak bridge */}
              <mesh position={[0, 0.024, 0.168]} rotation={[0.36, 0, 0]} material={darkLeatherMat}>
                <boxGeometry args={[0.008, 0.008, 0.195]} />
              </mesh>

              {/* Twin brass herb/ventilation eyelets along beak flanks */}
              {[-1, 1].map((side) => (
                <mesh
                  key={`vent-${side}`}
                  position={[side * 0.032, -0.026, 0.195]}
                  rotation={[0.2, side * 1.18, 0]}
                  material={materials.agedBrass}
                >
                  <torusGeometry args={[0.009, 0.0028, 6, 12]} />
                </mesh>
              ))}

              {/* RECESSED ROUND BRASS-RIMMED GLASS GOGGLES WITH CRISP CATCHLIGHTS */}
              {[-1, 1].map((side) => (
                <group
                  key={`goggle-${side}`}
                  position={[side * 0.048, 0.028, 0.108]}
                  rotation={[0.04, side * 0.28, 0]}
                >
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.ironDark} castShadow>
                    <cylinderGeometry args={[0.036, 0.038, 0.026, 22]} />
                  </mesh>
                  <mesh position={[0, 0, 0.006]} rotation={[Math.PI / 2, 0, 0]} material={eyeRecessMat}>
                    <cylinderGeometry args={[0.029, 0.029, 0.008, 20]} />
                  </mesh>
                  <mesh position={[0, 0, 0.011]} scale={[1, 1, 0.36]} material={materials.goggleGlass}>
                    <sphereGeometry args={[0.030, 20, 14]} />
                  </mesh>
                  <mesh position={[0, 0, 0.014]} material={materials.agedBrass}>
                    <torusGeometry args={[0.033, 0.0054, 10, 24]} />
                  </mesh>
                  {/* Warm optical lantern catchlights */}
                  <mesh position={[side * -0.005 + 0.009, 0.011, 0.022]} material={catchlightMat}>
                    <sphereGeometry args={[0.0046, 8, 8]} />
                  </mesh>
                  <mesh position={[side * -0.005 - 0.008, -0.009, 0.020]} material={catchlightMat}>
                    <sphereGeometry args={[0.0022, 6, 6]} />
                  </mesh>
                </group>
              ))}

              {/* Dark leather goggle strap wrapping around hood */}
              <mesh position={[0, 0.028, -0.004]} rotation={[Math.PI / 2, 0, 0]} material={darkLeatherMat}>
                <torusGeometry args={[0.118, 0.009, 8, 24]} />
              </mesh>

              {/* WIDE-BRIMMED VENETIAN PHYSICIAN HAT */}
              <group position={[0, 0.09, -0.006]} rotation={[-0.07, 0, 0.025]}>
                <mesh geometry={hatGeo} material={materials.waxedLeather} castShadow receiveShadow />
                <mesh position={[0, 0.026, 0]} material={darkLeatherMat}>
                  <cylinderGeometry args={[0.125, 0.127, 0.028, 24]} />
                </mesh>
                <mesh position={[0.088, 0.026, 0.091]} rotation={[0, Math.PI / 4, 0]} material={materials.agedBrass}>
                  <boxGeometry args={[0.026, 0.028, 0.012]} />
                </mesh>
              </group>
            </group>
          </group>

          {/* --- RIGHT ARM (Tucked cleanly beneath shoulder mantle, holding Brass Oil Lantern) --- */}
          <group position={[-0.22, 0.43, 0]} rotation={[rShoulderX, 0, rShoulderZ]}>
            <mesh position={[0, -0.16, 0]} material={materials.waxedLeather} castShadow>
              <capsuleGeometry args={[0.056, 0.21, 8, 12]} />
            </mesh>
            <group position={[0, -0.29, 0]} rotation={[rElbowX, 0, 0]}>
              <mesh position={[0, -0.13, 0]} material={materials.waxedLeather} castShadow>
                <capsuleGeometry args={[0.048, 0.19, 8, 12]} />
              </mesh>
              <mesh position={[0, -0.23, 0]} material={darkLeatherMat}>
                <cylinderGeometry args={[0.058, 0.046, 0.065, 12]} />
              </mesh>
              <mesh position={[0, -0.29, 0.01]} material={darkLeatherMat} castShadow>
                <sphereGeometry args={[0.042, 10, 10]} />
              </mesh>
              <group position={[0, -0.31, 0.02]} rotation={[lanternPendulumX, 0, lanternPendulumZ]}>
                <BrassLantern
                  materials={materials}
                  timeSec={timeSec}
                  seed={7.7}
                  scale={1.08}
                  hangFromTop
                  emitLight={lanternLightOn}
                  lightIntensity={lanternIntensity}
                  lightDistance={12.0}
                  flameDim={dawnProgress * 0.55}
                />
              </group>
            </group>
          </group>

          {/* --- LEFT ARM (Tucked cleanly beneath shoulder mantle, holding Oak Physician's Cane) --- */}
          <group position={[0.22, 0.43, 0]} rotation={[lShoulderX, 0, lShoulderZ]}>
            <mesh position={[0, -0.16, 0]} material={materials.waxedLeather} castShadow>
              <capsuleGeometry args={[0.056, 0.21, 8, 12]} />
            </mesh>
            <group position={[0, -0.29, 0]} rotation={[lElbowX, 0, 0]}>
              <mesh position={[0, -0.13, 0]} material={materials.waxedLeather} castShadow>
                <capsuleGeometry args={[0.048, 0.19, 8, 12]} />
              </mesh>
              <mesh position={[0, -0.23, 0]} material={darkLeatherMat}>
                <cylinderGeometry args={[0.058, 0.046, 0.065, 12]} />
              </mesh>
              <mesh position={[0, -0.29, 0.01]} material={darkLeatherMat} castShadow>
                <sphereGeometry args={[0.042, 10, 10]} />
              </mesh>
              <group position={[0.01, -0.29, 0.02]} rotation={[caneCounterX, 0, -0.08]}>
                <PhysicianCane materials={materials} holdFromGrip />
              </group>
            </group>
          </group>
        </group>

        {/* --- LEFT & RIGHT LEGS + LEATHER BOOTS (Subtly emerging from under sweeping pleated robe) --- */}
        <group position={[0.10, -0.02, 0]} rotation={[legSwingL, 0, 0]}>
          <mesh position={[0, -0.21, 0]} material={materials.mantleCloth}>
            <capsuleGeometry args={[0.062, 0.28, 8, 10]} />
          </mesh>
          <group position={[0, -0.43, 0]} rotation={[kneeBendL, 0, 0]}>
            <mesh position={[0, -0.20, 0]} material={darkLeatherMat}>
              <capsuleGeometry args={[0.052, 0.29, 8, 10]} />
            </mesh>
            <mesh position={[0, -0.41, 0.05]} material={darkLeatherMat} castShadow>
              <boxGeometry args={[0.105, 0.085, 0.24]} />
            </mesh>
          </group>
        </group>

        <group position={[-0.10, -0.02, 0]} rotation={[legSwingR, 0, 0]}>
          <mesh position={[0, -0.21, 0]} material={materials.mantleCloth}>
            <capsuleGeometry args={[0.062, 0.28, 8, 10]} />
          </mesh>
          <group position={[0, -0.43, 0]} rotation={[kneeBendR, 0, 0]}>
            <mesh position={[0, -0.20, 0]} material={darkLeatherMat}>
              <capsuleGeometry args={[0.052, 0.29, 8, 10]} />
            </mesh>
            <mesh position={[0, -0.41, 0.05]} material={darkLeatherMat} castShadow>
              <boxGeometry args={[0.105, 0.085, 0.24]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
};
