import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BlendFunction,
  BloomEffect,
  Effect,
  EffectComposer,
  EffectPass,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
} from "postprocessing";
import * as THREE from "three";

const FILM_GRADE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uDawn;
uniform float uApplyGrade;

float filmHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  // Clamp safely into [0, 1] post-tonemapped display space (eliminates any HDR S-curve wraparound!)
  vec3 col = clamp(inputColor.rgb, 0.0, 1.0);

  if (uApplyGrade > 0.5) {
    // 1. Lifted cinema film toe (warm charcoal-slate instead of dead digital black)
    float toe = mix(0.016, 0.024, uDawn);
    col = col * (1.0 - toe) + toe;

    // 2. Split-tone DI color grade: cool lagoon slate shadows -> warm amber Venetian highlights
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    vec3 shadowTint = mix(vec3(0.91, 0.97, 1.07), vec3(0.96, 0.96, 1.02), uDawn);
    vec3 highlightTint = mix(vec3(1.06, 0.99, 0.92), vec3(1.08, 1.01, 0.90), uDawn);
    float splitMask = smoothstep(0.08, 0.78, luma);
    col = clamp(col * mix(shadowTint, highlightTint, splitMask), 0.0, 1.0);

    // Gentle safe SDR cinema S-curve
    vec3 sCurve = col * col * (3.0 - 2.0 * col);
    col = mix(col, sCurve, 0.12);

    // 3. Restrained theatrical vignette
    vec2 centered = uv - 0.5;
    float dist = length(centered * vec2(1.18, 0.92));
    float vig = 1.0 - smoothstep(0.40, 0.94, dist) * mix(0.38, 0.24, uDawn);
    col *= vig;

    // 4. Luminance-weighted fine 35mm organic grain
    float grainWeight = 4.0 * luma * (1.0 - clamp(luma, 0.0, 1.0));
    float n = filmHash(uv * vec2(1920.0, 1080.0) + fract(uTime * 17.37)) - 0.5;
    col = clamp(col + n * 0.024 * grainWeight, 0.0, 1.0);
  }

  outputColor = vec4(col, 1.0);
}
`;

class VeniceFilmGradeEffectImpl extends Effect {
  constructor(applyGrade: boolean) {
    super("VeniceFilmGradeEffect", FILM_GRADE_FRAGMENT, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform<number>>([
        ["uTime", new THREE.Uniform(0)],
        ["uDawn", new THREE.Uniform(0)],
        ["uApplyGrade", new THREE.Uniform(applyGrade ? 1 : 0)],
      ]),
    });
  }
}

export interface VenicePostFXProps {
  frame: number;
  timeSec: number;
  dawnProgress: number;
  applyGrade?: boolean;
  bloomIntensity?: number;
}

/**
 * 100% Synchronous, Zero-Race Post-Processing Pipeline built directly on `postprocessing@6.39.6`.
 * Order: RenderPass -> BloomEffect (HDR) -> ToneMappingEffect (ACES Filmic) -> VeniceFilmGrade (SDR).
 */
export const VenicePostFX: React.FC<VenicePostFXProps> = ({
  frame,
  timeSec,
  dawnProgress,
  applyGrade = true,
  bloomIntensity = 0.42,
}) => {
  const { gl, scene, camera, size } = useThree();

  const pipeline = useMemo(() => {
    const composer = new EffectComposer(gl, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: 0,
    });
    const renderPass = new RenderPass(scene, camera);
    const bloomEffect = new BloomEffect({
      mipmapBlur: true,
      luminanceThreshold: 1.05,
      intensity: bloomIntensity,
      radius: 0.68,
    });
    const toneMappingEffect = new ToneMappingEffect({
      mode: ToneMappingMode.ACES_FILMIC,
    });
    const gradeEffect = new VeniceFilmGradeEffectImpl(applyGrade);

    // Separate HDR Bloom+ToneMap pass from SDR Film Grade so grade NEVER sees >1.0 HDR values!
    const hdrPass = new EffectPass(camera, bloomEffect, toneMappingEffect);
    const gradePass = new EffectPass(camera, gradeEffect);

    composer.addPass(renderPass);
    composer.addPass(hdrPass);
    composer.addPass(gradePass);
    composer.setSize(size.width, size.height, false);

    return { composer, gradeEffect, bloomEffect };
  }, [gl, scene, camera, applyGrade, bloomIntensity]);

  useLayoutEffect(() => {
    pipeline.composer.setSize(size.width, size.height, false);
  }, [pipeline, size.width, size.height]);

  useLayoutEffect(() => {
    const uTime = pipeline.gradeEffect.uniforms.get("uTime");
    const uDawn = pipeline.gradeEffect.uniforms.get("uDawn");
    if (uTime) uTime.value = timeSec;
    if (uDawn) uDawn.value = dawnProgress;
    pipeline.composer.render(0);
  }, [pipeline, frame, timeSec, dawnProgress]);

  useFrame(() => {
    pipeline.composer.render(0);
  }, 1);

  useEffect(() => {
    return () => {
      pipeline.composer.dispose();
    };
  }, [pipeline]);

  return null;
};
