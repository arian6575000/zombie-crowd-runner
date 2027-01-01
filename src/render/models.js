// Rounded, jointed characters built in code, so the game needs no model files.
// Every vertex knows which limb it belongs to; a small shader swings the limbs,
// which animates hundreds of instances at almost no CPU cost.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BODY = 0;
const LEG_L = 1;
const LEG_R = 2;
const ARM_L = 3;
const ARM_R = 4;
export const HIP = 0.46;
export const SHOULDER = 0.84;

function part(geometry, color, limb, x, y, z, rx = 0, rz = 0) {
  geometry.rotateX(rx);
  geometry.rotateZ(rz);
  geometry.translate(x, y, z);
  const c = new THREE.Color(color);
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(count).fill(limb), 1));
  return geometry;
}

const capsule = (r, length) => new THREE.CapsuleGeometry(r, length, 1, 6);
const ball = (r) => new THREE.SphereGeometry(r, 7, 5);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

const legs = (trousers, boots) =>
  [
    [LEG_L, -0.09],
    [LEG_R, 0.09],
  ].flatMap(([limb, x]) => [
    part(capsule(0.065, 0.3), trousers, limb, x, 0.27, 0),
    part(box(0.12, 0.09, 0.19), boots, limb, x, 0.045, -0.025),
  ]);

// The soldier faces -z (away from the camera).
export function soldierGeometry() {
  const arm = (limb, x) => [
    part(capsule(0.05, 0.2), '#65863f', limb, x, 0.71, -0.06, 0.6),
    part(capsule(0.042, 0.18), '#65863f', limb, x * 0.65, 0.62, -0.22, Math.PI / 2),
    part(ball(0.048), '#e0ac84', limb, x * 0.45, 0.62, -0.34),
  ];
  return mergeGeometries([
    ...legs('#3c4a2e', '#1f1a16'),
    part(capsule(0.15, 0.2), '#6f8f45', BODY, 0, 0.66, 0),
    part(box(0.3, 0.07, 0.22), '#2b2418', BODY, 0, 0.5, 0),
    part(box(0.24, 0.27, 0.13), '#3f4d2b', BODY, 0, 0.68, 0.17),
    part(ball(0.115), '#e0ac84', BODY, 0, 1.01, 0),
    part(new THREE.SphereGeometry(0.135, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), '#557032', BODY, 0, 1.03, 0),
    ...arm(ARM_L, -0.19),
    ...arm(ARM_R, 0.19),
    part(box(0.06, 0.08, 0.34), '#1c1d20', ARM_R, 0.04, 0.63, -0.38),
    part(capsule(0.018, 0.2), '#2a2c30', ARM_R, 0.04, 0.65, -0.65, Math.PI / 2),
    part(box(0.04, 0.14, 0.07), '#1c1d20', ARM_R, 0.04, 0.55, -0.34),
  ]);
}

// The zombie faces +z (towards the army) with its arms stretched out.
export function zombieGeometry() {
  const arm = (limb, x, droop) => [
    part(capsule(0.048, 0.22), '#6b5a63', limb, x, 0.8 - droop, 0.13, Math.PI / 2),
    part(capsule(0.04, 0.2), '#8fae6b', limb, x, 0.78 - droop * 1.6, 0.37, Math.PI / 2),
    part(ball(0.052), '#7d9c5b', limb, x, 0.76 - droop * 2, 0.52),
  ];
  return mergeGeometries([
    ...legs('#3b3a45', '#26221f'),
    part(capsule(0.14, 0.22), '#6b5a63', BODY, 0, 0.66, 0.03, 0.22),
    part(box(0.16, 0.12, 0.03), '#6e1f1f', BODY, 0.04, 0.66, 0.18, 0.22),
    part(ball(0.13), '#93b56d', BODY, 0.03, 0.99, 0.13, 0, 0.2),
    part(ball(0.028), '#ffdf4d', BODY, -0.02, 1.02, 0.25),
    part(ball(0.028), '#ffdf4d', BODY, 0.08, 1.02, 0.25),
    part(box(0.09, 0.035, 0.03), '#3a0d0d', BODY, 0.03, 0.93, 0.255),
    ...arm(ARM_L, -0.19, 0),
    ...arm(ARM_R, 0.19, 0.05),
  ]);
}

// Material whose limbs swing according to `uniforms.time` and a per-instance phase.
export function walkMaterial({ pace, legSwing, armSwing, tint = '#ffffff' }) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, color: tint });
  const uniforms = { time: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = uniforms.time;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float limb;
        attribute float phase;
        uniform float time;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        if (limb > 0.5) {
          bool isLeg = limb < 2.5;
          float side = (limb == 1.0 || limb == 4.0) ? 1.0 : -1.0;
          float angle = sin(time * ${pace.toFixed(2)} + phase) * side *
            (isLeg ? ${legSwing.toFixed(2)} : ${armSwing.toFixed(2)});
          float pivot = isLeg ? ${HIP.toFixed(2)} : ${SHOULDER.toFixed(2)};
          float y = transformed.y - pivot;
          float z = transformed.z;
          transformed.y = pivot + y * cos(angle) - z * sin(angle);
          transformed.z = y * sin(angle) + z * cos(angle);
        }`,
      );
  };
  // Materials with different numbers must not share one compiled shader.
  material.customProgramCacheKey = () => `walk-${pace}-${legSwing}-${armSwing}`;
  return { material, uniforms };
}
