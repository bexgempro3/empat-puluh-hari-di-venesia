import { Easing, interpolate } from "remotion";
import * as THREE from "three";
import { getBridgeSurfaceY, PALETTE, SCALE } from "../data/design-tokens";
import { getActiveShot, KEY_BEATS, ShotId } from "../data/cues";

export interface DoctorState {
  visible: boolean;
  position: [number, number, number];
  rotationY: number;
  distanceTraveled: number;
  walkWeight: number;
  lanternRaise: number;
  headYaw: number;
  headPitch: number;
  torsoTwist: number;
  lanternLightOn: boolean;
  lanternIntensity: number;
}

export interface FrameDirection {
  shotId: ShotId;
  timeSec: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  fov: number;
  dawnProgress: number;
  rainIntensity: number;
  fogColorHex: string;
  fogDensity: number;
  archWipeProgress: number; // 0 = off, >0..1 = dark stone pillar foreground wipe
  doctor: DoctorState;
}

function lerp3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  u: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u,
    a[2] + (b[2] - a[2]) * u,
  ];
}

function easeInOutCubic(t: number): number {
  return Easing.inOut(Easing.cubic)(THREE.MathUtils.clamp(t, 0, 1));
}

function easeOutCubic(t: number): number {
  return Easing.out(Easing.cubic)(THREE.MathUtils.clamp(t, 0, 1));
}

/**
 * Pure deterministic director choreography function: frame -> complete camera, actor, lighting, and atmosphere state.
 * Zero mutable state, 100% safe for parallel out-of-order Remotion frame rendering.
 */
export function evaluateFrameDirection(frame: number, fps: number): FrameDirection {
  const timeSec = frame / fps;
  const { shot, localFrame, duration } = getActiveShot(frame);
  const rawU = duration > 1 ? localFrame / (duration - 1) : 0;
  const u = easeInOutCubic(rawU);

  // --- ACT-BY-ACT ATMOSPHERIC COLOR SCRIPT PROGRESSION ---
  // Nocturnal fog (0.0) -> subtle pre-dawn hint during Shot 6B-7 -> dramatic Adriatic dawn bloom at frame 2691!
  let dawnProgress = 0;
  if (frame >= 2280 && frame < KEY_BEATS.dawnBloomStart) {
    dawnProgress = interpolate(frame, [2280, KEY_BEATS.dawnBloomStart], [0, 0.08], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  } else if (frame >= KEY_BEATS.dawnBloomStart && frame < KEY_BEATS.karantinaClimaxFrame) {
    dawnProgress = interpolate(
      frame,
      [KEY_BEATS.dawnBloomStart, KEY_BEATS.musicalDropoutStart, KEY_BEATS.karantinaClimaxFrame],
      [0.08, 0.28, 0.34],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
    );
  } else if (frame >= KEY_BEATS.karantinaClimaxFrame) {
    // Dramatic sunrise bloom synchronized precisely with spoken word "karantina." (f = 2691)
    dawnProgress = interpolate(
      frame,
      [KEY_BEATS.karantinaClimaxFrame, KEY_BEATS.karantinaClimaxFrame + 34, 2826],
      [0.34, 0.94, 1.0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }
    );
  }

  // Nocturnal drizzle peaks during Venice silence & miasma (Acts 2), clears out before dawn
  const rainIntensity =
    interpolate(frame, [580, 650], [0.22, 0.95], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [1960, 2240], [1.0, 0.0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const fogColor = new THREE.Color(PALETTE.nightFog).lerp(
    new THREE.Color(PALETTE.dawnFog),
    dawnProgress
  );
  const fogColorHex = `#${fogColor.getHexString()}`;
  const fogDensity = THREE.MathUtils.lerp(0.023, 0.014, dawnProgress);

  // Foreground organic stone-pillar wipe across cut 2B -> 3 (frames 605..619)
  const archWipeProgress =
    frame >= 605 && frame <= 619
      ? interpolate(frame, [605, 619], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : 0;

  // Subtle deterministic organic camera breathing for hand-directed feel (never robotic static)
  const breathX = Math.sin(timeSec * 0.62) * 0.035;
  const breathY = Math.sin(timeSec * 0.95 + 1.1) * 0.024;

  // Default hidden/idle doctor state (overridden in Shots 4–8)
  let doctor: DoctorState = {
    visible: false,
    position: [5.8, SCALE.quayHeight, 12.0],
    rotationY: Math.PI,
    distanceTraveled: 0,
    walkWeight: 0,
    lanternRaise: 0,
    headYaw: 0,
    headPitch: 0,
    torsoTwist: 0,
    lanternLightOn: false,
    lanternIntensity: 6.5,
  };

  let cameraPos: [number, number, number] = [0, 2.5, 10];
  let cameraTarget: [number, number, number] = [0, 2.0, -10];
  let fov = 42;

  switch (shot.id) {
    case "shot-01-opening": {
      // Cold Open: low wide 24mm glide over dark misty water revealing glowing ship bow lantern
      fov = 48;
      cameraPos = lerp3([2.1, 1.35, -5.8], [3.6, 2.35, -8.6], u);
      cameraTarget = lerp3([1.2, 2.8, -13.0], [0.2, 3.2, -16.8], u);
      break;
    }

    case "shot-02a-arrival": {
      // Sweeping 26mm lagoon crane arc around moored medieval Cog Ship + distant Venetian Campanile
      fov = 44;
      const angle = THREE.MathUtils.lerp(0.62, -0.58, u);
      const radius = THREE.MathUtils.lerp(13.2, 14.6, u);
      cameraPos = [
        -0.6 + Math.sin(angle) * radius,
        THREE.MathUtils.lerp(3.6, 5.2, u) + breathY,
        -18.5 + Math.cos(angle) * radius,
      ];
      cameraTarget = lerp3([-0.4, 3.6, -18.2], [-1.0, 4.1, -18.8], u);
      break;
    }

    case "shot-02b-shore-mist": {
      // 40mm eye-line match looking past moored ship bow toward the foggy Venetian canal mouth
      fov = 33;
      cameraPos = lerp3([-5.0, 3.45, -14.8], [-2.9, 2.95, -11.4], u);
      cameraTarget = lerp3([0.4, 2.5, 2.5], [0.2, 2.3, 4.5], u);
      break;
    }

    case "shot-03-silence": {
      // 35mm slow somber tracking dolly gliding through the hushed, rain-slicked Venetian canal alley
      fov = 38;
      cameraPos = lerp3([-0.75, 2.15, 18.8], [0.65, 2.38, 9.6], u);
      cameraPos[0] += breathX * 1.4;
      cameraPos[1] += breathY;
      cameraTarget = lerp3([0.3, 2.8, 3.2], [-0.15, 2.55, 2.2], u);
      break;
    }

    case "shot-04-miasma-walk": {
      // HERO REVEAL: 50mm low quay dolly as Plague Doctor strides solemnly down wet cobblestone East Quay
      fov = 29;
      const walkU = THREE.MathUtils.clamp(rawU, 0, 1);
      const zStart = 18.8;
      const zEnd = 10.0;
      const docZ = THREE.MathUtils.lerp(zStart, zEnd, walkU);
      const dist = Math.abs(zStart - docZ);
      const walkWeight =
        interpolate(walkU, [0, 0.06], [0.7, 1.0], { extrapolateRight: "clamp" }) *
        interpolate(walkU, [0.92, 1.0], [1.0, 0.15], { extrapolateLeft: "clamp" });

      doctor = {
        visible: true,
        position: [5.95, SCALE.quayHeight, docZ],
        rotationY: Math.PI, // Walking north (-Z) directly toward Ponte di Pietra & camera!
        distanceTraveled: dist,
        walkWeight,
        lanternRaise: 0.12,
        headYaw: Math.sin(timeSec * 0.55) * 0.12,
        headPitch: 0.04,
        torsoTwist: Math.sin(timeSec * 0.55 - 0.35) * 0.05,
        lanternLightOn: true,
        lanternIntensity: 7.4,
      };

      cameraPos = lerp3([5.35, 1.88, 12.8], [5.45, 2.02, 5.4], easeOutCubic(rawU));
      cameraPos[0] += breathX * 0.7;
      cameraPos[1] += breathY * 0.6;
      cameraTarget = [5.9, SCALE.quayHeight + 1.38, docZ];
      break;
    }

    case "shot-05a-medico-reveal": {
      // 65mm heroic medium-low portrait atop Ponte di Pietra as doctor raises his glowing brass lantern!
      fov = 23;
      const bridgeX = 0.55;
      const bridgeY = getBridgeSurfaceY(bridgeX);
      const raiseU = interpolate(frame, [KEY_BEATS.lanternRaiseFrame, KEY_BEATS.lanternRaiseFrame + 72], [0.05, 0.88], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      });

      doctor = {
        visible: true,
        position: [bridgeX, bridgeY, SCALE.bridgeZ],
        rotationY: -0.42, // 3/4 hero angle facing camera & canal
        distanceTraveled: 0,
        walkWeight: 0,
        lanternRaise: raiseU,
        headYaw: interpolate(rawU, [0, 1], [-0.14, 0.08]),
        headPitch: interpolate(rawU, [0, 1], [0.05, -0.02]),
        torsoTwist: interpolate(rawU, [0, 1], [-0.06, 0.03]),
        lanternLightOn: true,
        lanternIntensity: 8.2,
      };

      cameraPos = lerp3([-2.15, bridgeY + 1.15, 7.85], [-1.38, bridgeY + 1.45, 6.55], u);
      cameraTarget = lerp3([bridgeX - 0.05, bridgeY + 1.32, SCALE.bridgeZ], [bridgeX - 0.08, bridgeY + 1.48, SCALE.bridgeZ + 0.08], u);
      break;
    }

    case "shot-05b-beak-closeup": {
      // INTIMATE 85mm TELEPHOTO HERO CLOSE-UP: Stitched leather beak, brass goggle catchlights, flickering flame!
      fov = 16.5;
      const bridgeX = 0.55;
      const bridgeY = getBridgeSurfaceY(bridgeX);

      // Gaze leads subtle reflective head turn scanning the foggy Venetian night
      const gazeYaw = interpolate(rawU, [0, 0.45, 1.0], [-0.12, 0.16, -0.04], {
        easing: Easing.inOut(Easing.sin),
      });
      const headPitch = interpolate(rawU, [0, 0.5, 1.0], [-0.02, 0.04, -0.05]);

      doctor = {
        visible: true,
        position: [bridgeX, bridgeY, SCALE.bridgeZ],
        rotationY: -0.34,
        distanceTraveled: 0,
        walkWeight: 0,
        lanternRaise: 0.90 + Math.sin(timeSec * 0.9) * 0.03,
        headYaw: gazeYaw,
        headPitch,
        torsoTwist: gazeYaw * 0.25,
        lanternLightOn: true,
        lanternIntensity: 9.0,
      };

      // Slow reverent telephoto arc framing beak, goggles, wide hat brim & raised brass lantern
      cameraPos = lerp3([-0.78, bridgeY + 1.56, 6.18], [0.22, bridgeY + 1.62, 6.38], u);
      cameraPos[1] += breathY * 0.35;
      cameraTarget = lerp3([bridgeX - 0.10, bridgeY + 1.54, SCALE.bridgeZ + 0.12], [bridgeX - 0.06, bridgeY + 1.56, SCALE.bridgeZ + 0.14], u);
      break;
    }

    case "shot-06a-decree-xl": {
      // TACTILE PROP INSERT (60mm): Harbour Decree "XL · QUARANTA GIORNI" & crimson wax-sealed scroll
      fov = 26;
      // Decree sits at [4.85, 0.85, -1.6] rotated -0.78 rad -> front normal points [-0.703, 0, +0.711]
      cameraPos = lerp3([3.42, 2.38, -0.02], [2.98, 2.30, -0.34], u);
      cameraTarget = lerp3([4.85, 2.38, -1.58], [4.82, 2.22, -1.56], u);
      break;
    }

    case "shot-06b-fleet-lagoon": {
      // SEAMLESS CRANE REVEAL: Pulling from quay lamp out across misty lagoon revealing 3 quarantined ships!
      fov = interpolate(u, [0, 1], [30, 44]);
      cameraPos = lerp3([2.98, 2.55, -0.45], [-2.8, 6.4, -5.5], u);
      cameraTarget = lerp3([3.2, 2.3, -4.5], [-1.2, 3.1, -24.0], u);
      break;
    }

    case "shot-07-dawn-climax": {
      // CLIMAX: Over-the-shoulder rising crane past Plague Doctor atop bridge -> Golden Adriatic Dawn on "karantina."!
      fov = interpolate(u, [0, 1], [36, 42]);
      const bridgeY = getBridgeSurfaceY(0); // 2.65m exact apex!
      const lowerLantern = interpolate(frame, [KEY_BEATS.dawnBloomStart, KEY_BEATS.karantinaClimaxFrame + 24], [0.35, 0.0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

      doctor = {
        visible: true,
        position: [-0.35, getBridgeSurfaceY(-0.35), SCALE.bridgeZ - 0.1],
        rotationY: Math.PI + 0.12, // Facing North (-Z) gazing out over the quarantined lagoon fleet!
        distanceTraveled: 0,
        walkWeight: 0,
        lanternRaise: lowerLantern,
        headYaw: interpolate(rawU, [0, 1], [-0.08, 0.06]),
        headPitch: interpolate(rawU, [0, 0.7, 1.0], [0.02, -0.02, -0.10]), // Lifts gaze to sunrise!
        torsoTwist: 0,
        lanternLightOn: true,
        lanternIntensity: THREE.MathUtils.lerp(7.0, 2.5, dawnProgress),
      };

      // Starts intimately over his right shoulder on the bridge, then rises & sweeps smoothly out over the lagoon
      cameraPos = lerp3([1.55, bridgeY + 1.45, 6.45], [2.45, bridgeY + 2.75, 2.15], u);
      cameraPos[1] += breathY * 0.5;
      cameraTarget = lerp3([-0.35, bridgeY + 1.25, -4.5], [-0.4, 3.3, -24.0], u);
      break;
    }

    case "shot-08-outro": {
      // BOOKEND EXHALE: Tranquil golden sunrise pull-back down the canal framing bridge, doctor silhouette & lagoon
      fov = 44;
      const bridgeY = getBridgeSurfaceY(-0.35);
      doctor = {
        visible: true,
        position: [-0.35, bridgeY, SCALE.bridgeZ - 0.1],
        rotationY: Math.PI + 0.1,
        distanceTraveled: 0,
        walkWeight: 0,
        lanternRaise: 0,
        headYaw: 0.05,
        headPitch: -0.09,
        torsoTwist: 0,
        lanternLightOn: true,
        lanternIntensity: 1.8,
      };

      cameraPos = lerp3([0.6, 4.7, 11.4], [0.0, 5.9, 16.8], easeOutCubic(rawU));
      cameraTarget = lerp3([-0.2, 3.6, -8.0], [0.0, 3.8, -16.0], easeOutCubic(rawU));
      break;
    }
  }

  return {
    shotId: shot.id,
    timeSec,
    cameraPos,
    cameraTarget,
    fov,
    dawnProgress,
    rainIntensity,
    fogColorHex,
    fogDensity,
    archWipeProgress,
    doctor,
  };
}
