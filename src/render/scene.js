import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { crowdRadius } from '../logic/world.js';
import { gateLabel, isGoodGate } from '../logic/gates.js';
import { soldierGeometry, zombieGeometry } from './models.js';

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const MAX_BULLETS = 120;
const MAX_PUFFS = 150;

function instanced(geometry, material, count, scene) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1b2233');
  scene.fog = new THREE.Fog('#1b2233', 40, 75);
  scene.add(new THREE.HemisphereLight('#dfe9ff', '#3a2f28', 2.2));
  const sun = new THREE.DirectionalLight('#fff2d6', 1.4);
  sun.position.set(4, 10, 6);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(CONFIG.road.width, 140),
    new THREE.MeshLambertMaterial({ color: '#4a4f5c' }),
  );
  road.rotation.x = -Math.PI / 2;
  road.position.z = -55;
  scene.add(road);

  // Dashes and side posts scroll to give a sense of speed.
  const stripes = instanced(
    new THREE.BoxGeometry(0.12, 0.02, 2),
    new THREE.MeshBasicMaterial({ color: '#c9ced8' }),
    30,
    scene,
  );
  const posts = instanced(
    new THREE.BoxGeometry(0.4, 1.2, 0.4),
    new THREE.MeshLambertMaterial({ color: '#8a5a3b' }),
    40,
    scene,
  );

  const characterMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  const soldiers = instanced(soldierGeometry(), characterMaterial, CONFIG.army.maxVisible, scene);
  const zombies = instanced(zombieGeometry(), characterMaterial, CONFIG.wave.maxVisible, scene);

  const blobGeometry = new THREE.CircleGeometry(0.24, 10).rotateX(-Math.PI / 2);
  const blobMaterial = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false });
  const blobs = instanced(blobGeometry, blobMaterial, CONFIG.army.maxVisible + CONFIG.wave.maxVisible, scene);

  const bullets = instanced(
    new THREE.BoxGeometry(0.05, 0.05, 0.7),
    new THREE.MeshBasicMaterial({ color: '#ffd84d' }),
    MAX_BULLETS,
    scene,
  );
  const puffs = instanced(
    new THREE.BoxGeometry(0.18, 0.18, 0.18),
    new THREE.MeshBasicMaterial({ color: '#b6ff6a' }),
    MAX_PUFFS,
    scene,
  );
  const bulletPool = Array.from({ length: MAX_BULLETS }, () => ({ life: 0 }));
  const puffPool = Array.from({ length: MAX_PUFFS }, () => ({ life: 0 }));
  let bulletIndex = 0;
  let puffIndex = 0;
  let bulletTimer = 0;

  const boss = new THREE.Mesh(zombieGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, color: '#ff9a9a' }));
  boss.scale.setScalar(4.5);
  boss.visible = false;
  scene.add(boss);

  // Gate panels are reused; each redraws its canvas only when the label changes.
  function makePanel() {
    const surface = document.createElement('canvas');
    surface.width = 256;
    surface.height = 128;
    const texture = new THREE.CanvasTexture(surface);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(CONFIG.road.width / 2 - 0.2, 2.2),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
    );
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, surface, texture, key: '' };
  }
  const panels = Array.from({ length: 6 }, makePanel);

  function paint(panel, gate) {
    const label = gateLabel(gate);
    const good = isGoodGate(gate);
    const key = `${label}${good}`;
    if (panel.key === key) return;
    panel.key = key;
    const g = panel.surface.getContext('2d');
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = good ? 'rgba(47,128,237,0.72)' : 'rgba(229,72,77,0.72)';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#fff';
    g.font = 'bold 76px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 128, 68);
    panel.texture.needsUpdate = true;
  }

  const dummy = new THREE.Object3D();
  function place(mesh, index, x, y, z, ry = 0, tilt = 0) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(tilt, ry, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  }
  function finish(mesh, count) {
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  }

  function resize() {
    const { innerWidth: w, innerHeight: h } = window;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Portrait screens need the camera further back to keep the road in view.
    const far = camera.aspect < 0.8 ? Math.min(1.7, 0.8 / camera.aspect) : 1;
    camera.position.set(0, 7.5 * far, 8.5 * far);
    camera.lookAt(0, 0, -7);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const projected = new THREE.Vector3();

  return {
    puff(x, z, amount = 4) {
      for (let i = 0; i < amount; i++) {
        Object.assign(puffPool[puffIndex++ % MAX_PUFFS], {
          x,
          y: 0.5,
          z,
          vx: (Math.random() - 0.5) * 5,
          vy: 2 + Math.random() * 3,
          vz: (Math.random() - 0.5) * 5,
          life: 0.4,
        });
      }
    },

    reset() {
      for (const item of [...bulletPool, ...puffPool]) item.life = 0;
    },

    // Screen position above the crowd, for the army counter.
    armyAnchor(world) {
      projected.set(world.x, 1.6, 0).project(camera);
      return {
        x: ((projected.x + 1) / 2) * window.innerWidth,
        y: ((1 - projected.y) / 2) * window.innerHeight,
      };
    },

    render(world, dt, time) {
      const scroll = world.distance % 4;
      for (let i = 0; i < 30; i++) place(stripes, i, 0, 0.01, 6 - i * 4 + scroll);
      finish(stripes, 30);
      const postScroll = world.distance % 6;
      for (let i = 0; i < 40; i++) {
        const side = i % 2 ? 1 : -1;
        place(posts, i, side * (CONFIG.road.width / 2 + 0.4), 0.6, 8 - Math.floor(i / 2) * 6 + postScroll);
      }
      finish(posts, 40);

      let blobCount = 0;
      const visible = Math.min(world.army, CONFIG.army.maxVisible);
      const radius = crowdRadius(world.army);
      for (let i = 0; i < visible; i++) {
        const r = visible === 1 ? 0 : radius * Math.sqrt((i + 0.5) / visible);
        const x = world.x + r * Math.cos(i * GOLDEN);
        const z = r * Math.sin(i * GOLDEN);
        place(soldiers, i, x, Math.abs(Math.sin(time * 11 + i)) * 0.09, z);
        place(blobs, blobCount++, x, 0.02, z);
      }
      finish(soldiers, visible);

      const drawn = Math.min(world.zombies.length, CONFIG.wave.maxVisible);
      for (let i = 0; i < drawn; i++) {
        const zombie = world.zombies[i];
        const bob = Math.abs(Math.sin(time * 7 + zombie.phase)) * 0.08;
        place(zombies, i, zombie.x, bob, zombie.z, 0, 0.18);
        place(blobs, blobCount++, zombie.x, 0.02, zombie.z);
      }
      finish(zombies, drawn);
      finish(blobs, blobCount);

      boss.visible = !!world.boss;
      if (world.boss) {
        boss.position.set(world.boss.x, Math.abs(Math.sin(time * 4)) * 0.2, world.boss.z);
      }

      let panel = 0;
      for (const gate of world.gates) {
        if (gate.used || panel + 2 > panels.length) continue;
        gate.pair.forEach((g, side) => {
          const p = panels[panel++];
          paint(p, g);
          p.mesh.visible = true;
          p.mesh.position.set(((side ? 1 : -1) * CONFIG.road.width) / 4, 1.2, gate.z);
        });
      }
      for (; panel < panels.length; panel++) panels[panel].mesh.visible = false;

      bulletTimer -= dt;
      if (world.fireTarget && bulletTimer <= 0) {
        bulletTimer = Math.max(0.02, 0.16 / Math.sqrt(world.army));
        const x = world.x + (Math.random() - 0.5) * radius;
        const dx = world.fireTarget.x - x;
        const dz = world.fireTarget.z;
        const length = Math.hypot(dx, dz) || 1;
        Object.assign(bulletPool[bulletIndex++ % MAX_BULLETS], {
          x,
          z: -0.3,
          vx: (dx / length) * 55,
          vz: (dz / length) * 55,
          life: length / 55,
        });
      }

      let count = 0;
      for (const b of bulletPool) {
        if (b.life <= 0) continue;
        b.life -= dt;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        place(bullets, count++, b.x, 0.45, b.z, Math.atan2(b.vx, b.vz));
      }
      finish(bullets, count);

      count = 0;
      for (const p of puffPool) {
        if (p.life <= 0) continue;
        p.life -= dt;
        p.vy -= 12 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        place(puffs, count++, p.x, Math.max(0.05, p.y), p.z);
      }
      finish(puffs, count);

      renderer.render(scene, camera);
    },
  };
}
