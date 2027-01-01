// Low-poly characters built from boxes, so the game needs no model files.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function box(w, h, d, x, y, z, color) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  geometry.translate(x, y, z);
  const c = new THREE.Color(color);
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export const soldierGeometry = () =>
  mergeGeometries([
    box(0.1, 0.22, 0.12, -0.08, 0.11, 0, '#1e3a8a'),
    box(0.1, 0.22, 0.12, 0.08, 0.11, 0, '#1e3a8a'),
    box(0.3, 0.3, 0.18, 0, 0.37, 0, '#2f80ed'),
    box(0.18, 0.17, 0.18, 0, 0.61, 0, '#f2c9a0'),
    box(0.22, 0.08, 0.22, 0, 0.72, 0, '#1b4f9c'),
    box(0.07, 0.07, 0.34, 0.14, 0.4, -0.2, '#222831'),
  ]);

export const zombieGeometry = () =>
  mergeGeometries([
    box(0.1, 0.24, 0.12, -0.09, 0.12, 0, '#4b3f35'),
    box(0.1, 0.24, 0.12, 0.09, 0.12, 0, '#4b3f35'),
    box(0.32, 0.34, 0.2, 0, 0.41, 0, '#7a4e63'),
    box(0.2, 0.19, 0.2, 0, 0.68, 0, '#7fbf5a'),
    box(0.08, 0.08, 0.32, -0.19, 0.48, 0.2, '#6aa84f'),
    box(0.08, 0.08, 0.32, 0.19, 0.48, 0.2, '#6aa84f'),
  ]);
