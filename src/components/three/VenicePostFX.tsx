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
  vec3 col = inputColor.rgb;

  if (uApplyGrade > 0.5) {
    // 1. Lifted cinema film toe (prevents crushed #000000 shadows)
    float toe = mix(0.018, 0.026, uDawn);
    col = max(col, vec3(0.0)) * (1.0 - toe) + toe;

    // 2. Split-tone DI color grade: cool lagoon slate shadows -> warm amber Venetian highlights
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    vec3 shadowTint = mix(vec3(0.90, 0.97, 1.08), vec3(0.95, 0.96, 1.03), uDawn);
    vec3 highlightTint = mix(vec3(1.07, 0.99, 0.91), vec3(1.10, 1.02, 0.90), uDawn);
    float splitMask = smoothstep(0.08, 0.78, luma);
    col *= mix(shadowTint, highlightTint, splitMask);

    // Gentle cinema S-curve contrast
    vec3 sCurve = col * col * (3.0 - 2.0 * col);
    col = mix(col, sCurve, 0.14);

    // 3. Theatrical restrained vignette
    vec2 centered = uv - 0.5;
    float dist = length(centered * vec2(1.18, 0.92));
    float vig = 1.0 - smoothstep(0.38, 0.92, dist) * mix(0.40, 0.25, uDawn);
    col *= vig;

    // 4. Luminance-weighted fine 35mm organic grain (primarily in midtones)
    float grainWeight = 4.0 * luma * (1.0 - clamp(luma, 0.0, 1.0));
    float n = filmHash(uv * vec2(1920.0, 1080.0) + fract(uTime * 17.37)) - 0.5;
    col += n * 0.028 * grainWeight;
  }

  outputColor = vec4(max(col, vec3(0.0)), 1.0);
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
 * Avoids the `@react-three/postprocessing` >= 3.0.5 async `useEffect` null-composer bug under
 * Remotion's deterministic `frameloop="never"` capture!
 */
export const VenicePostFX: React.FC<VenicePostFXProps> = ({
  frame,
  timeSec,
  dawnProgress,
  applyGrade = true,
  bloomIntensity = 0.45,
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
      luminanceThreshold: 1.08,
      intensity: bloomIntensity,
      radius: 0.62,
    });
    const gradeEffect = new VeniceFilmGradeEffectImpl(applyGrade);
    const toneMappingEffect = new ToneMappingEffect({
      mode: ToneMappingMode.ACES_FILMIC,
    });
    const effectPass = new EffectPass(camera, bloomEffect, gradeEffect, toneMappingEffect);

    composer.addPass(renderPass);
    composer.addPass(effectPass);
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
    // Render synchronously right after deterministic scene/camera layout updates!
    pipeline.composer.render(0);
  }, [pipeline, frame, timeSec, dawnProgress]);

  // Also take over R3F renderPriority=1 so R3F never overwrites our graded output with ungraded gl.render()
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
