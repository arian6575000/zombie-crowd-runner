// A ruined city at dusk: textured road, sidewalks, buildings, street lamps and
// wrecked cars. Everything is drawn in code and scrolls with the distance run.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config.js';

const LENGTH = 140;
const HALF = CONFIG.road.width / 2;

// Repeatable noise, so the city looks the same on every load.
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

const roadTexture = () =>
  canvasTexture(512, 512, (g) => {
    g.fillStyle = '#3d3f45';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = random() < 0.5 ? '#46484f' : '#34363b';
      g.fillRect(random() * 512, random() * 512, 3, 3);
    }
    g.strokeStyle = '#222327';
    g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      let x = random() * 512;
      let y = random() * 440;
      g.beginPath();
      g.moveTo(x, y);
      for (let j = 0; j < 6; j++) g.lineTo((x += random() * 30 - 15), (y += random() * 14));
      g.stroke();
    }
    g.fillStyle = '#d9b44a';
    g.fillRect(250, 40, 12, 220);
    g.fillStyle = '#c9ccd1';
    g.fillRect(14, 0, 10, 512);
    g.fillRect(488, 0, 10, 512);
  });

const windowTexture = () =>
  canvasTexture(128, 256, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 128, 256);
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 4; col++) {
        const roll = random();
        g.fillStyle = roll < 0.12 ? '#ffd27a' : roll < 0.2 ? '#0d0f14' : '#39404f';
        g.fillRect(10 + col * 30, 12 + row * 31, 18, 20);
      }
    }
  });

function carGeometry() {
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const wheel = (x, z) => new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10).rotateZ(Math.PI / 2).translate(x, 0.28, z);
  return {
    body: mergeGeometries([box(1.3, 0.45, 2.6, 0, 0.55, 0), box(1.15, 0.42, 1.3, 0, 0.98, 0.15)]),
    wheels: mergeGeometries([wheel(-0.65, 0.85), wheel(0.65, 0.85), wheel(-0.65, -0.85), wheel(0.65, -0.85)]),
  };
}

export function createEnvironment(scene) {
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(CONFIG.road.width, LENGTH),
    new THREE.MeshLambertMaterial({ map: roadTexture() }),
  );
  road.material.map.repeat.set(1, LENGTH / 10);
  road.rotation.x = -Math.PI / 2;
  road.position.z = -55;
  scene.add(road);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(90, LENGTH),
    new THREE.MeshLambertMaterial({ color: '#5b5650' }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.03, -55);
  scene.add(ground);

  const dummy = new THREE.Object3D();
  const groups = [];

  // `items` repeat every `span` metres, so scrolling never shows a seam.
  function scroller(geometry, material, items, span) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    mesh.frustumCulled = false;
    scene.add(mesh);
    items.forEach((item, i) => item.color && mesh.setColorAt(i, new THREE.Color(item.color)));
    groups.push({ mesh, items, span });
  }

  const sides = [-1, 1];
  const buildingColors = ['#8d7b6f', '#6f7787', '#8a6a5e', '#7b8578', '#9a8f80'];
  const buildings = sides.flatMap((side) =>
    Array.from({ length: 14 }, (_, i) => {
      const height = 4 + random() * 9;
      const width = 4 + random() * 2;
      return {
        x: side * (HALF + 2.2 + width / 2),
        y: height / 2,
        z: i * 9,
        scale: [width, height, 7],
        color: buildingColors[Math.floor(random() * buildingColors.length)],
      };
    }),
  );
  scroller(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: windowTexture() }), buildings, 126);

  const curbs = sides.flatMap((side) =>
    Array.from({ length: 24 }, (_, i) => ({ x: side * (HALF + 0.7), y: 0.07, z: i * 6, color: i % 2 ? '#9a9a96' : '#85857f' })),
  );
  scroller(new THREE.BoxGeometry(1.3, 0.16, 5.9), new THREE.MeshLambertMaterial(), curbs, 144);

  const lamps = sides.flatMap((side) =>
    Array.from({ length: 7 }, (_, i) => ({ x: side * (HALF + 0.9), y: 0, z: i * 20 + (side > 0 ? 10 : 0), ry: side > 0 ? Math.PI : 0 })),
  );
  const pole = mergeGeometries([
    new THREE.CylinderGeometry(0.06, 0.09, 3.6, 6).translate(0, 1.8, 0),
    new THREE.BoxGeometry(0.9, 0.08, 0.08).translate(0.42, 3.6, 0),
  ]);
  scroller(pole, new THREE.MeshLambertMaterial({ color: '#2c2f36' }), lamps, 140);
  const bulb = new THREE.SphereGeometry(0.16, 8, 6).translate(0.82, 3.5, 0);
  scroller(bulb, new THREE.MeshBasicMaterial({ color: '#ffd98a' }), lamps, 140);

  const carColors = ['#8c2f2a', '#2f5d8c', '#b8912f', '#5d6166', '#47704a'];
  const cars = Array.from({ length: 10 }, (_, i) => ({
    x: (i % 2 ? 1 : -1) * (HALF + 0.75),
    y: 0.1,
    z: i * 14 + random() * 5,
    ry: random() * 0.9 - 0.45,
    color: carColors[i % carColors.length],
  }));
  const { body, wheels } = carGeometry();
  scroller(body, new THREE.MeshLambertMaterial(), cars, 140);
  scroller(wheels, new THREE.MeshLambertMaterial({ color: '#15161a' }), cars.map(({ color, ...car }) => car), 140);

  return {
    update(distance) {
      // One texture tile covers 10 m of road.
      road.material.map.offset.y = (distance / 10) % 1;
      for (const { mesh, items, span } of groups) {
        items.forEach((item, i) => {
          const z = ((item.z + distance) % span) - (span - 15);
          dummy.position.set(item.x, item.y, z);
          dummy.rotation.set(0, item.ry ?? 0, 0);
          dummy.scale.set(...(item.scale ?? [1, 1, 1]));
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
