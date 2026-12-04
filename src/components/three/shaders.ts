import * as THREE from "three";
import { PALETTE } from "../../data/design-tokens";

/**
 * 1. Enclosing GLSL Venetian Sky Dome (Night Fog -> Adriatic Golden Dawn).
 * Uniforms are allocated once and mutated deterministically via useLayoutEffect([frame]).
 */
export function createVeniceSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uDawn: { value: 0 },
      uNightZenith: { value: new THREE.Color(PALETTE.nightZenith) },
      uNightMid: { value: new THREE.Color(PALETTE.nightMidSky) },
      uNightHorizon: { value: new THREE.Color(PALETTE.nightHorizon) },
      uDawnZenith: { value: new THREE.Color(PALETTE.dawnZenith) },
      uDawnMid: { value: new THREE.Color(PALETTE.dawnMidSky) },
      uDawnHorizon: { value: new THREE.Color(PALETTE.dawnHorizon) },
      uSunCore: { value: new THREE.Color(PALETTE.dawnSunCore) },
      uSunDir: { value: new THREE.Vector3(0.24, 0.14, -0.96).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDawn;
      uniform vec3 uNightZenith;
      uniform vec3 uNightMid;
      uniform vec3 uNightHorizon;
      uniform vec3 uDawnZenith;
      uniform vec3 uDawnMid;
      uniform vec3 uDawnHorizon;
      uniform vec3 uSunCore;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        vec3 zenith = mix(uNightZenith, uDawnZenith, uDawn);
        vec3 mid = mix(uNightMid, uDawnMid, uDawn);
        vec3 horizon = mix(uNightHorizon, uDawnHorizon, uDawn);

        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.24, h));
        col = mix(col, zenith, smoothstep(0.18, 0.78, h));

        // Drifting layered Adriatic marine clouds
        vec2 cloudUv = dir.xz / (h + 0.18) * 1.15 + vec2(uTime * 0.012, -uTime * 0.008);
        float c1 = fbm(cloudUv);
        float c2 = fbm(cloudUv * 2.1 + vec2(-uTime * 0.015, 4.2));
        float cloudMask = smoothstep(0.42, 0.78, c1 * 0.65 + c2 * 0.35) * smoothstep(0.02, 0.22, h) * (1.0 - smoothstep(0.65, 0.95, h));

        float sunAlign = max(0.0, dot(dir, normalize(uSunDir)));
        vec3 cloudNight = vec3(0.16, 0.22, 0.28);
        vec3 cloudDawn = mix(vec3(0.44, 0.42, 0.48), vec3(1.15, 0.76, 0.46), pow(sunAlign, 2.5));
        vec3 cloudCol = mix(cloudNight, cloudDawn, uDawn);
        col = mix(col, cloudCol, cloudMask * mix(0.42, 0.62, uDawn));

        // Breaking Adriatic dawn sun halo & warm golden atmospheric scatter
        float sunGlow = pow(sunAlign, 5.0) * 0.55 + pow(sunAlign, 32.0) * 0.95;
        float sunDisc = smoothstep(0.9968, 0.9993, sunAlign) * 1.15;
        col += uSunCore * (sunGlow + sunDisc) * pow(uDawn, 1.3);

        // Pale cold nocturnal moon glow behind fog (fades out as dawn arrives)
        vec3 moonDir = normalize(vec3(-0.35, 0.36, -0.86));
        float moonAlign = max(0.0, dot(dir, moonDir));
        float moonHalo = pow(moonAlign, 18.0) * 0.28 + smoothstep(0.9975, 0.9993, moonAlign) * 0.75;
        col += vec3(0.65, 0.78, 0.92) * moonHalo * (1.0 - uDawn * 0.92);

        // Soft mist blend right at the horizon seam
        float mistBand = 1.0 - smoothstep(-0.04, 0.12, dir.y);
        vec3 mistCol = mix(vec3(0.11, 0.16, 0.21), vec3(0.74, 0.56, 0.43), uDawn);
        col = mix(col, mistCol, mistBand * 0.72);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 2. Animated GLSL Venetian Canal & Lagoon Water Shader.
 * Dark emerald-slate water reflecting sky, warm flickering quay/ship lanterns, and dawn gold.
 */
export function createCanalWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDawn: { value: 0 },
      uDeepCol: { value: new THREE.Color(PALETTE.waterDeep) },
      uShallowCol: { value: new THREE.Color(PALETTE.waterShallow) },
      uNightSkyCol: { value: new THREE.Color("#2a3d4e") },
      uDawnSkyCol: { value: new THREE.Color("#e8a464") },
      uLanternCol: { value: new THREE.Color(PALETTE.lanternWarm) },
      uFogColor: { value: new THREE.Color(PALETTE.nightFog) },
      uFogDensity: { value: 0.022 },
      uSunDir: { value: new THREE.Vector3(0.24, 0.16, -0.96).normalize() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float swell = sin(wp.x * 0.35 + uTime * 0.9) * cos(wp.z * 0.28 - uTime * 0.7) * 0.045;
        wp.y += swell;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDawn;
      uniform vec3 uDeepCol;
      uniform vec3 uShallowCol;
      uniform vec3 uNightSkyCol;
      uniform vec3 uDawnSkyCol;
      uniform vec3 uLanternCol;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;

      float waveHeight(vec2 p, float t) {
        float w = 0.0;
        w += sin(p.x * 0.92 + p.y * 0.41 + t * 1.15) * 0.028;
        w += sin(p.x * -0.68 + p.y * 1.12 - t * 0.92) * 0.024;
        w += sin(p.x * 2.15 - p.y * 1.72 + t * 1.65) * 0.012;
        w += cos(p.x * 3.70 + p.y * 2.95 - t * 2.05) * 0.008;
        w += sin(p.x * 5.80 - p.y * 4.40 + t * 2.40) * 0.004;
        return w;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float eps = 0.08;
        float h0 = waveHeight(p, uTime);
        float hx = waveHeight(p + vec2(eps, 0.0), uTime);
        float hz = waveHeight(p + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3(h0 - hx, eps * 1.65, h0 - hz));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);

        vec3 skyRefl = mix(uNightSkyCol, uDawnSkyCol, uDawn);
        vec3 base = mix(uDeepCol, uShallowCol, clamp(fresnel * 0.8 + 0.15, 0.0, 1.0));
        vec3 col = mix(base, skyRefl, clamp(fresnel * 0.72, 0.0, 0.85));

        // Motivated amber lantern shimmer pools along canal lamps & hero ship
        vec3 lampPositions[5];
        lampPositions[0] = vec3(4.2, 2.7, -3.2);
        lampPositions[1] = vec3(4.2, 2.7, 1.4);
        lampPositions[2] = vec3(-4.2, 2.7, 6.8);
        lampPositions[3] = vec3(4.2, 2.7, 9.5);
        lampPositions[4] = vec3(-0.6, 3.2, -13.5);

        float lampGlow = 0.0;
        for (int i = 0; i < 5; i++) {
          vec3 L = normalize(lampPositions[i] - vWorldPos);
          vec3 H = normalize(L + V);
          float dist = length(lampPositions[i].xz - vWorldPos.xz);
          float atten = 1.0 / (1.0 + dist * dist * 0.045);
          float spec = pow(max(dot(N, H), 0.0), 42.0) * 1.65 + pow(max(dot(N, H), 0.0), 8.0) * 0.25;
          lampGlow += spec * atten;
        }
        float flicker = 0.92 + 0.08 * sin(uTime * 6.3 + p.x * 0.4);
        col += uLanternCol * lampGlow * flicker * mix(1.0, 0.45, uDawn);

        // Golden Adriatic sunrise specular shimmer path across the open lagoon
        vec3 sunH = normalize(normalize(uSunDir) + V);
        float sunSpec = pow(max(dot(N, sunH), 0.0), 64.0) * 2.1 + pow(max(dot(N, sunH), 0.0), 12.0) * 0.32;
        col += vec3(1.15, 0.76, 0.42) * sunSpec * pow(uDawn, 1.2);

        // Subtle cool moonlight glints during Act 1-2
        vec3 moonDir = normalize(vec3(-0.35, 0.36, -0.86));
        vec3 moonH = normalize(moonDir + V);
        float moonSpec = pow(max(dot(N, moonH), 0.0), 48.0) * 0.35;
        col += vec3(0.55, 0.72, 0.88) * moonSpec * (1.0 - uDawn);

        // Match scene exponential fog seamlessly
        float distCam = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * distCam * distCam);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 3. Soft Drifting Sea Mist Billboard Sheet Shader (zero sharp quad edges).
 */
export function createMistSheetMaterial(seedOffset: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDawn: { value: 0 },
      uSeed: { value: seedOffset },
      uOpacity: { value: 0.24 },
      uNightColor: { value: new THREE.Color("#566e80") },
      uDawnColor: { value: new THREE.Color("#e8b689") },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDawn;
      uniform float uSeed;
      uniform float uOpacity;
      uniform vec3 uNightColor;
      uniform vec3 uDawnColor;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 centered = vUv * 2.0 - 1.0;
        float radial = 1.0 - smoothstep(0.15, 0.98, length(centered * vec2(1.0, 1.25)));
        vec2 p = vUv * vec2(3.2, 1.8) + vec2(uTime * 0.055 + uSeed, uSeed * 0.37);
        float n = noise(p) * 0.65 + noise(p * 2.2 - vec2(uTime * 0.03, 0.0)) * 0.35;
        float alpha = radial * smoothstep(0.28, 0.82, n) * uOpacity;
        vec3 col = mix(uNightColor, uDawnColor, uDawn);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * 4. Vertex-Swaying Canvas Sail & Medieval Banner Shader (anchored at top uv.y = 1).
 */
export function createSwayingClothMaterial(
  baseHex: string,
  accentHex: string,
  swayAmp = 0.28
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDawn: { value: 0 },
      uSwayAmp: { value: swayAmp },
      uBaseColor: { value: new THREE.Color(baseHex) },
      uAccentColor: { value: new THREE.Color(accentHex) },
      uLightDir: { value: new THREE.Vector3(0.4, 0.5, 0.6).normalize() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSwayAmp;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float pin = 1.0 - uv.y; // anchored cleanly at top yardarm/pole (uv.y = 1)
        float billow = sin(uv.y * 3.14159) * uSwayAmp * 1.35;
        float ripple = sin(uv.x * 5.2 - uTime * 2.4 + uv.y * 2.2) * uSwayAmp * 0.38 * pin;
        pos.z += billow + ripple;
        pos.x += sin(uTime * 1.4 + uv.y * 2.5) * uSwayAmp * 0.14 * pin;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uDawn;
      uniform vec3 uBaseColor;
      uniform vec3 uAccentColor;
      uniform vec3 uLightDir;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPos;

      void main() {
        // Woven vertical sail seams + weathered linen grime + Venetian red cross
        float seam = smoothstep(0.015, 0.045, abs(fract(vUv.x * 6.0) - 0.5));
        float hSeam = smoothstep(0.012, 0.038, abs(fract(vUv.y * 4.0) - 0.5));
        float stripe = step(0.44, vUv.x) * step(vUv.x, 0.56) * step(0.26, vUv.y) * step(vUv.y, 0.76);
        float hBar = step(0.30, vUv.x) * step(vUv.x, 0.70) * step(0.49, vUv.y) * step(vUv.y, 0.59);
        float crossMark = clamp(stripe + hBar, 0.0, 1.0);
        float weave = sin(vUv.x * 90.0) * sin(vUv.y * 70.0) * 0.035;

        vec3 albedo = mix(uBaseColor * 0.76, uBaseColor, seam * 0.6 + hSeam * 0.4) + weave;
        albedo = mix(albedo, uAccentColor, crossMark * 0.62);
        // Salt staining & weathered edge darkening
        float edgeWear = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        albedo *= mix(0.58, 1.0, smoothstep(0.0, 0.36, vUv.y)) * mix(0.75, 1.0, edgeWear);

        vec3 N = normalize(vNormal);
        if (!gl_FrontFacing) N = -N;
        float ndl = max(dot(N, normalize(uLightDir)), 0.0);
        // Fake subsurface backlit warmth through linen cloth
        float backLit = pow(max(dot(-N, normalize(uLightDir)), 0.0), 2.0) * 0.42;

        vec3 amb = mix(vec3(0.14, 0.20, 0.26), vec3(0.42, 0.36, 0.32), uDawn);
        vec3 key = mix(vec3(0.48, 0.58, 0.70), vec3(1.18, 0.80, 0.48), uDawn);
        vec3 col = albedo * (amb + key * (ndl * 0.78 + backLit));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
