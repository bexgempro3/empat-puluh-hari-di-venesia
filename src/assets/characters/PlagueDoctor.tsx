import React, { useMemo } from "react";
import * as THREE from "three";
import { PALETTE, SCALE } from "../../data/design-tokens";
import { MaterialBundle } from "../materials/pbrMaterials";
import { BrassLantern } from "../props/BrassLantern";
import { PhysicianCane } from "../props/PhysicianCane";

export interface PlagueDoctorProps {
  materials: MaterialBundle;
  position?: [number, number, number];
  rotationY?: number;
  timeSec: number;
  /** Exact cumulative walking distance in meters -> drives planted non-sliding walk cycle */
  distanceTraveled?: number;
  /** 0 = poised standing, 1 = active steady walk */
  walkWeight?: number;
  /** 0 = lantern carried low at side, 1 = raised near chest/mask for close-up illumination */
  lanternRaise?: number;
  /** Subtle gaze/head orientation offsets (radians) */
  headYaw?: number;
  headPitch?: number;
  torsoTwist?: number;
  lanternLightOn?: boolean;
  lanternIntensity?: number;
  dawnProgress?: number;
}

/**
 * Build a sculpted multi-ring curved Venetian Plague Doctor beak geometry.
 * Curves forward along +Z and gently downward with an organic dorsal ridge.
 */
function buildSculptedBeakGeometry(): THREE.BufferGeometry {
  const rings = 14;
  const radSegs = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= rings; i++) {
    const u = i / rings; // 0 = face base, 1 = curved beak tip
    const z = 0.055 + u * 0.215;
    const centerY = 0.008 - Math.pow(u, 1.85) * 0.072;

    // Taper smoothly from wide contoured cheek bridge down to pointed hooked tip
    const rx = 0.078 * Math.pow(1 - u, 0.85) + 0.007;
    const ry = 0.068 * Math.pow(1 - u, 0.92) + 0.008;

    for (let j = 0; j <= radSegs; j++) {
      const v = j / radSegs;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Slight dorsal crest along top seam (sinT ~ 1) and slightly flatter chin underside
      const crest = sinT > 0 ? Math.pow(sinT, 4) * 0.011 * (1 - u * 0.5) : 0;
      const flatBottom = sinT < 0 ? 0.82 : 1.0;

      const x = cosT * rx;
      const y = centerY + sinT * ry * flatBottom + crest;

      positions.push(x, y, z);
      uvs.push(v, u);
    }
  }

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = (i + 1) * (radSegs + 1) + j;
      const c = (i + 1) * (radSegs + 1) + (j + 1);
      const d = i * (radSegs + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Tip cap
  const tipIdx = positions.length / 3;
  positions.push(0, 0.008 - 0.076, 0.278);
  uvs.push(0.5, 1.0);
  const lastRingStart = rings * (radSegs + 1);
  for (let j = 0; j < radSegs; j++) {
    indices.push(lastRingStart + j, tipIdx, lastRingStart + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build sculpted lathe geometries once for the Venetian physician's hat, mantle, and coat torso.
 */
function buildDoctorGeometries() {
  // Wide-brimmed Venetian leather hat
  const hatPts = [
    new THREE.Vector2(0.0, 0.145),
    new THREE.Vector2(0.085, 0.145),
    new THREE.Vector2(0.115, 0.125),
    new THREE.Vector2(0.118, 0.02),
    new THREE.Vector2(0.128, 0.008),
    new THREE.Vector2(0.22, -0.006),
    new THREE.Vector2(0.285, -0.018),
    new THREE.Vector2(0.292, -0.025),
    new THREE.Vector2(0.275, -0.028),
    new THREE.Vector2(0.115, -0.004),
  ];
  const hatGeo = new THREE.LatheGeometry(hatPts, 28);

  // Draped shoulder mantle / capelet curving organically over torso
  const mantlePts = [
    new THREE.Vector2(0.088, 0.54),
    new THREE.Vector2(0.135, 0.51),
    new THREE.Vector2(0.235, 0.44),
    new THREE.Vector2(0.278, 0.32),
    new THREE.Vector2(0.295, 0.22),
    new THREE.Vector2(0.275, 0.21),
    new THREE.Vector2(0.195, 0.34),
  ];
  const mantleGeo = new THREE.LatheGeometry(mantlePts, 24);

  // Tailored waist-cinched waxed leather upper coat torso
  const torsoPts = [
    new THREE.Vector2(0.175, 0.0),
    new THREE.Vector2(0.152, 0.10),
    new THREE.Vector2(0.168, 0.26),
    new THREE.Vector2(0.205, 0.44),
    new THREE.Vector2(0.165, 0.52),
    new THREE.Vector2(0.085, 0.54),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 20);

  const beakGeo = buildSculptedBeakGeometry();

  return { hatGeo, mantleGeo, torsoGeo, beakGeo };
}

/**
 * Articulated hierarchical 14th-century Plague Doctor ("Il Medico") rig.
 * Metric locked: 1.78m eye-to-crown stature, bottom-centered (y = 0 at boot soles), forward = +Z.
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
  const { hatGeo, mantleGeo, torsoGeo, beakGeo, catchlightMat, eyeRecessMat } = useMemo(() => {
    const geos = buildDoctorGeometries();
    const clMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.9, 1.45, 0.85), // warm lantern catchlight reflection bead!
      toneMapped: false,
    });
    const recMat = new THREE.MeshStandardMaterial({
      color: "#050709",
      roughness: 0.95,
      metalness: 0.0,
    });
    return { ...geos, catchlightMat: clMat, eyeRecessMat: recMat };
  }, []);

  React.useEffect(() => {
    return () => {
      hatGeo.dispose();
      mantleGeo.dispose();
      torsoGeo.dispose();
      beakGeo.dispose();
      catchlightMat.dispose();
      eyeRecessMat.dispose();
    };
  }, [hatGeo, mantleGeo, torsoGeo, beakGeo, catchlightMat, eyeRecessMat]);

  // --- DETERMINISTIC LIVING MOTION (100% pure function of timeSec & distanceTraveled) ---
  // 1. Distance-driven walk cycle (zero moonwalking!)
  const stridePhase = (distanceTraveled / SCALE.doctorStrideLength) * Math.PI * 2;
  const w = THREE.MathUtils.clamp(walkWeight, 0, 1);

  const legSwingL = Math.sin(stridePhase) * 0.42 * w;
  const legSwingR = Math.sin(stridePhase + Math.PI) * 0.42 * w;
  const kneeBendL = Math.max(0, -Math.cos(stridePhase)) * 0.46 * w;
  const kneeBendR = Math.max(0, -Math.cos(stridePhase + Math.PI)) * 0.46 * w;

  // Double-frequency vertical hip bob & gentle figure-8 lateral weight shift
  const hipBobY = Math.abs(Math.cos(stridePhase)) * 0.036 * w;
  const hipSwayX = Math.sin(stridePhase) * 0.024 * w;
  const hipYaw = Math.sin(stridePhase) * 0.06 * w;

  // 2. Subtle organic breathing cycle (always alive even when standing still!)
  const breath = Math.sin(timeSec * 1.42) * 0.012;
  const shoulderBreath = Math.sin(timeSec * 1.42 - 0.5) * 0.018;

  // 3. Secondary follow-through lag for waxed coat hem & swinging brass lantern
  const laggedPhase = stridePhase - 0.45;
  const windFlutter = Math.sin(timeSec * 2.1) * 0.045 + Math.sin(timeSec * 3.7) * 0.018;
  const coatBackLag = 0.08 + w * 0.12 + windFlutter;
  const coatLeftLag = Math.max(0.02, legSwingL * 0.55) + windFlutter * 0.45;
  const coatRightLag = Math.max(0.02, legSwingR * 0.55) - windFlutter * 0.35;

  // 4. Right arm (Brass Lantern carry -> cinematic raised inspection!)
  const raise = THREE.MathUtils.clamp(lanternRaise, 0, 1);
  const rShoulderX = THREE.MathUtils.lerp(-0.22 + legSwingL * 0.55, -0.78, raise) + shoulderBreath;
  const rShoulderZ = THREE.MathUtils.lerp(-0.1, -0.14, raise);
  const rElbowX = THREE.MathUtils.lerp(-0.42, -0.82, raise);
  // Pendulum swing of brass lantern counter-rotating arm pitch so it hangs vertically by gravity + inertia
  const lanternPendulumX = -(rShoulderX + rElbowX) + Math.sin(laggedPhase) * 0.14 * w + Math.sin(timeSec * 1.7) * 0.04;
  const lanternPendulumZ = -rShoulderZ + Math.cos(timeSec * 1.3) * 0.035;

  // 5. Left arm (Oak Physician's Cane tapping in sync with stride!)
  const lShoulderX = -0.18 + legSwingR * 0.52 - shoulderBreath;
  const lShoulderZ = 0.11;
  const lElbowX = -0.34 - Math.max(0, Math.sin(stridePhase)) * 0.18 * w;
  const caneCounterX = -(lShoulderX + lElbowX) * 0.85 + 0.06;

  // Subtle forward dramatic posture lean when walking
  const spinePitch = 0.045 + w * 0.04 - breath * 0.5;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Grounded contact ambient-occlusion shadow directly beneath boots */}
      <mesh position={[0, 0.012, 0.04]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadow}>
        <planeGeometry args={[0.92, 0.92]} />
      </mesh>

      {/* PELVIS ROOT (y = 0.90m exact leg length -> boot soles touch y = 0.0) */}
      <group position={[hipSwayX, 0.90 + hipBobY, 0]} rotation={[0, hipYaw, 0]}>
        {/* Lower pelvis / hip core */}
        <mesh position={[0, 0.02, 0]} material={materials.waxedLeather} castShadow>
          <cylinderGeometry args={[0.17, 0.18, 0.14, 16]} />
        </mesh>

        {/* MULTI-PANEL LAYERED WAXED LEATHER COAT SKIRT (secondary motion lag!) */}
        {/* Rear heavy coat tail */}
        <group position={[0, 0.04, -0.13]} rotation={[coatBackLag, 0, 0]}>
          <mesh position={[0, -0.39, -0.02]} material={materials.waxedLeather} castShadow receiveShadow>
            <cylinderGeometry args={[0.16, 0.28, 0.78, 12, 1, true, Math.PI * 0.55, Math.PI * 0.9]} />
          </mesh>
        </group>
        {/* Front-Left coat skirt panel */}
        <group position={[-0.08, 0.04, 0.08]} rotation={[-coatLeftLag, 0, 0.05]}>
          <mesh position={[-0.04, -0.37, 0.03]} material={materials.waxedLeather} castShadow>
            <boxGeometry args={[0.20, 0.74, 0.035]} />
          </mesh>
        </group>
        {/* Front-Right coat skirt panel */}
        <group position={[0.08, 0.04, 0.08]} rotation={[-coatRightLag, 0, -0.05]}>
          <mesh position={[0.04, -0.37, 0.03]} material={materials.waxedLeather} castShadow>
            <boxGeometry args={[0.20, 0.74, 0.035]} />
          </mesh>
        </group>

        {/* --- TORSO GROUP (breathing + upper twist) --- */}
        <group position={[0, 0.05 + breath, 0]} rotation={[spinePitch, torsoTwist, 0]}>
          {/* Tailored oiled leather coat torso */}
          <mesh geometry={torsoGeo} material={materials.waxedLeather} castShadow receiveShadow />

          {/* Wide medieval leather waist belt + antique brass buckle + herb pouch */}
          <mesh position={[0, 0.06, 0]} material={materials.beakLeather} castShadow>
            <cylinderGeometry args={[0.168, 0.172, 0.075, 20]} />
          </mesh>
          <mesh position={[0, 0.06, 0.172]} material={materials.agedBrass}>
            <boxGeometry args={[0.072, 0.062, 0.022]} />
          </mesh>
          {/* Hanging leather apothecary pouch on left hip */}
          <mesh position={[-0.175, -0.03, 0.06]} rotation={[0.08, 0.3, 0.12]} material={materials.beakLeather} castShadow>
            <boxGeometry args={[0.07, 0.13, 0.10]} />
          </mesh>
          <mesh position={[-0.195, 0.01, 0.07]} material={materials.agedBrass}>
            <sphereGeometry args={[0.012, 8, 8]} />
          </mesh>

          {/* Draped heavy shoulder mantle / capelet with brass throat clasps */}
          <mesh geometry={mantleGeo} material={materials.mantleCloth} castShadow receiveShadow />
          <mesh position={[0, 0.49, 0.14]} material={materials.agedBrass}>
            <boxGeometry args={[0.09, 0.026, 0.024]} />
          </mesh>
          <mesh position={[-0.042, 0.49, 0.148]} material={materials.agedBrass}>
            <sphereGeometry args={[0.016, 10, 10]} />
          </mesh>
          <mesh position={[0.042, 0.49, 0.148]} material={materials.agedBrass}>
            <sphereGeometry args={[0.016, 10, 10]} />
          </mesh>

          {/* --- NECK & HEAD GROUP (Beak Mask + Brass Glass Goggles + Wide Hat) --- */}
          <group position={[0, 0.54, 0.01]} rotation={[headPitch, headYaw, 0]}>
            {/* Seamless hooded cloth neck shroud (zero floating head gap!) */}
            <mesh position={[0, 0.04, 0]} material={materials.mantleCloth} castShadow>
              <cylinderGeometry args={[0.095, 0.125, 0.14, 16]} />
            </mesh>

            {/* Head center (y = 0.135 above neck -> world y ~ 1.62m) */}
            <group position={[0, 0.135, 0.01]}>
              {/* Dark hooded cranium */}
              <mesh scale={[0.92, 1.06, 0.98]} material={materials.mantleCloth} castShadow receiveShadow>
                <sphereGeometry args={[0.118, 22, 18]} />
              </mesh>

              {/* Sculpted curved stitched leather Plague Doctor BEAK MASK */}
              <mesh geometry={beakGeo} material={materials.beakLeather} castShadow receiveShadow />

              {/* Stitched dorsal ridge highlight strip running down the beak */}
              <mesh position={[0, 0.026, 0.155]} rotation={[0.31, 0, 0]} material={materials.weatheredOak}>
                <boxGeometry args={[0.012, 0.012, 0.175]} />
              </mesh>

              {/* Twin antique brass nostril/herb vent eyelets near beak tip */}
              {[-1, 1].map((side) => (
                <mesh
                  key={`vent-${side}`}
                  position={[side * 0.026, -0.028, 0.21]}
                  rotation={[0.2, side * 1.15, 0]}
                  material={materials.agedBrass}
                >
                  <torusGeometry args={[0.0085, 0.0028, 6, 12]} />
                </mesh>
              ))}

              {/* RECESSED ROUND BRASS-RIMMED GLASS GOGGLES WITH EXPRESSIVE CATCHLIGHTS */}
              {[-1, 1].map((side) => (
                <group
                  key={`goggle-${side}`}
                  position={[side * 0.046, 0.026, 0.104]}
                  rotation={[0.04, side * 0.28, 0]}
                >
                  {/* Outer machined dark leather housing bezel */}
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.ironDark} castShadow>
                    <cylinderGeometry args={[0.035, 0.037, 0.026, 20]} />
                  </mesh>
                  {/* Deep dark shadowed eye recess behind glass */}
                  <mesh position={[0, 0, 0.006]} rotation={[Math.PI / 2, 0, 0]} material={eyeRecessMat}>
                    <cylinderGeometry args={[0.028, 0.028, 0.008, 18]} />
                  </mesh>
                  {/* Curved glossy glass lens catching sky & lantern specular */}
                  <mesh position={[0, 0, 0.01]} scale={[1, 1, 0.36]} material={materials.goggleGlass}>
                    <sphereGeometry args={[0.029, 18, 14]} />
                  </mesh>
                  {/* Beveled antique brass goggle rim */}
                  <mesh position={[0, 0, 0.013]} material={materials.agedBrass}>
                    <torusGeometry args={[0.032, 0.0052, 10, 22]} />
                  </mesh>
                  {/* Crisp warm specular catchlight bead (gives unmistakable living gaze in close-ups!) */}
                  <mesh position={[side * -0.006 + 0.009, 0.011, 0.021]} material={catchlightMat}>
                    <sphereGeometry args={[0.0048, 8, 8]} />
                  </mesh>
                  <mesh position={[side * -0.006 - 0.008, -0.009, 0.019]} material={catchlightMat}>
                    <sphereGeometry args={[0.0022, 6, 6]} />
                  </mesh>
                </group>
              ))}

              {/* Leather strap wrapping goggle frame around hood */}
              <mesh position={[0, 0.026, -0.004]} rotation={[Math.PI / 2, 0, 0]} material={materials.beakLeather}>
                <torusGeometry args={[0.114, 0.009, 8, 24]} />
              </mesh>

              {/* WIDE-BRIMMED VENETIAN PHYSICIAN LEATHER HAT */}
              <group position={[0, 0.088, -0.005]} rotation={[-0.06, 0, 0.025]}>
                <mesh geometry={hatGeo} material={materials.waxedLeather} castShadow receiveShadow />
                {/* Woven leather hatband + small brass buckle */}
                <mesh position={[0, 0.026, 0]} material={materials.beakLeather}>
                  <cylinderGeometry args={[0.121, 0.123, 0.026, 24]} />
                </mesh>
                <mesh position={[0.085, 0.026, 0.088]} rotation={[0, Math.PI / 4, 0]} material={materials.agedBrass}>
                  <boxGeometry args={[0.026, 0.028, 0.012]} />
                </mesh>
              </group>
            </group>
          </group>

          {/* --- RIGHT ARM (Holds Swinging Brass Oil Lantern) --- */}
          <group position={[-0.225, 0.44, 0]} rotation={[rShoulderX, 0, rShoulderZ]}>
            <mesh position={[0, -0.02, 0]} material={materials.mantleCloth} castShadow>
              <sphereGeometry args={[0.072, 12, 10]} />
            </mesh>
            {/* Upper arm sleeve */}
            <mesh position={[0, -0.15, 0]} material={materials.waxedLeather} castShadow>
              <capsuleGeometry args={[0.056, 0.20, 8, 12]} />
            </mesh>
            {/* Forearm + flared leather cuff + gloved hand */}
            <group position={[0, -0.29, 0]} rotation={[rElbowX, 0, 0]}>
              <mesh position={[0, -0.13, 0]} material={materials.waxedLeather} castShadow>
                <capsuleGeometry args={[0.048, 0.19, 8, 12]} />
              </mesh>
              <mesh position={[0, -0.23, 0]} material={materials.beakLeather}>
                <cylinderGeometry args={[0.056, 0.046, 0.06, 12]} />
              </mesh>
              {/* Gloved hand */}
              <mesh position={[0, -0.29, 0.01]} material={materials.beakLeather} castShadow>
                <sphereGeometry args={[0.042, 10, 10]} />
              </mesh>
              {/* HANGING BRASS OIL LANTERN (gravity-aligned with pendulum inertia!) */}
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

          {/* --- LEFT ARM (Holds Oak Physician's Cane) --- */}
          <group position={[0.225, 0.44, 0]} rotation={[lShoulderX, 0, lShoulderZ]}>
            <mesh position={[0, -0.02, 0]} material={materials.mantleCloth} castShadow>
              <sphereGeometry args={[0.072, 12, 10]} />
            </mesh>
            <mesh position={[0, -0.15, 0]} material={materials.waxedLeather} castShadow>
              <capsuleGeometry args={[0.056, 0.20, 8, 12]} />
            </mesh>
            <group position={[0, -0.29, 0]} rotation={[lElbowX, 0, 0]}>
              <mesh position={[0, -0.13, 0]} material={materials.waxedLeather} castShadow>
                <capsuleGeometry args={[0.048, 0.19, 8, 12]} />
              </mesh>
              <mesh position={[0, -0.23, 0]} material={materials.beakLeather}>
                <cylinderGeometry args={[0.056, 0.046, 0.06, 12]} />
              </mesh>
              <mesh position={[0, -0.29, 0.01]} material={materials.beakLeather} castShadow>
                <sphereGeometry args={[0.042, 10, 10]} />
              </mesh>
              {/* OAK PHYSICIAN'S CANE */}
              <group position={[0.01, -0.29, 0.02]} rotation={[caneCounterX, 0, -0.08]}>
                <PhysicianCane materials={materials} holdFromGrip />
              </group>
            </group>
          </group>
        </group>

        {/* --- LEFT LEG (Hip -> Thigh -> Shin -> Leather Boot) --- */}
        <group position={[0.10, -0.02, 0]} rotation={[legSwingL, 0, 0]}>
          <mesh position={[0, -0.21, 0]} material={materials.mantleCloth} castShadow>
            <capsuleGeometry args={[0.068, 0.28, 8, 12]} />
          </mesh>
          <group position={[0, -0.43, 0]} rotation={[kneeBendL, 0, 0]}>
            <mesh position={[0, -0.20, 0]} material={materials.beakLeather} castShadow>
              <capsuleGeometry args={[0.054, 0.29, 8, 12]} />
            </mesh>
            {/* Heavy medieval leather boot resting cleanly at y = 0 */}
            <mesh position={[0, -0.41, 0.05]} material={materials.waxedLeather} castShadow>
              <boxGeometry args={[0.105, 0.085, 0.24]} />
            </mesh>
          </group>
        </group>

        {/* --- RIGHT LEG (Hip -> Thigh -> Shin -> Leather Boot) --- */}
        <group position={[-0.10, -0.02, 0]} rotation={[legSwingR, 0, 0]}>
          <mesh position={[0, -0.21, 0]} material={materials.mantleCloth} castShadow>
            <capsuleGeometry args={[0.068, 0.28, 8, 12]} />
          </mesh>
          <group position={[0, -0.43, 0]} rotation={[kneeBendR, 0, 0]}>
            <mesh position={[0, -0.20, 0]} material={materials.beakLeather} castShadow>
              <capsuleGeometry args={[0.054, 0.29, 8, 12]} />
            </mesh>
            <mesh position={[0, -0.41, 0.05]} material={materials.waxedLeather} castShadow>
              <boxGeometry args={[0.105, 0.085, 0.24]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
};
