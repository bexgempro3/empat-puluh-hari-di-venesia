import React, { useMemo } from "react";
import { Effect, BlendFunction } from "postprocessing";
import * as THREE from "three";

const FILM_GRADE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uDawn;

float filmHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 col = inputColor.rgb;

  // 1. Lifted cinema film toe (prevents harsh dead #000000 shadows)
  float toe = mix(0.018, 0.026, uDawn);
  col = max(col, vec3(0.0)) * (1.0 - toe) + toe;

  // 2. Split-tone DI color grade:
  //    Cool deep lagoon teal-slate shadows -> Warm Venetian amber/gold highlights
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 shadowTint = mix(vec3(0.90, 0.97, 1.08), vec3(0.95, 0.96, 1.03), uDawn);
  vec3 highlightTint = mix(vec3(1.06, 0.99, 0.92), vec3(1.10, 1.02, 0.90), uDawn);
  float splitMask = smoothstep(0.08, 0.78, luma);
  col *= mix(shadowTint, highlightTint, splitMask);

  // Subtle S-curve contrast while preserving soft warm film shoulder
  vec3 sCurve = col * col * (3.0 - 2.0 * col);
  col = mix(col, sCurve, 0.14);

  // 3. Restrained theatrical vignette
  vec2 centered = uv - 0.5;
  float dist = length(centered * vec2(1.18, 0.92));
  float vig = 1.0 - smoothstep(0.38, 0.92, dist) * mix(0.42, 0.28, uDawn);
  col *= vig;

  // 4. Luminance-weighted fine 35mm organic grain (sits primarily in midtones)
  float grainWeight = 4.0 * luma * (1.0 - clamp(luma, 0.0, 1.0));
  float n = filmHash(uv * vec2(1920.0, 1080.0) + fract(uTime * 17.37)) - 0.5;
  col += n * 0.032 * grainWeight;

  outputColor = vec4(max(col, vec3(0.0)), inputColor.a);
}
`;

class VeniceFilmGradeEffectImpl extends Effect {
  constructor() {
    super("VeniceFilmGradeEffect", FILM_GRADE_FRAGMENT, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform<number>>([
        ["uTime", new THREE.Uniform(0)],
        ["uDawn", new THREE.Uniform(0)],
      ]),
    });
  }
}

export const VeniceFilmGrade: React.FC<{ timeSec: number; dawnProgress: number }> = ({
  timeSec,
  dawnProgress,
}) => {
  const effect = useMemo(() => new VeniceFilmGradeEffectImpl(), []);

  React.useLayoutEffect(() => {
    const uTime = effect.uniforms.get("uTime");
    const uDawn = effect.uniforms.get("uDawn");
    if (uTime) uTime.value = timeSec;
    if (uDawn) uDawn.value = dawnProgress;
  }, [effect, timeSec, dawnProgress]);

  React.useEffect(() => {
    return () => effect.dispose();
  }, [effect]);

  return <primitive object={effect} />;
};
