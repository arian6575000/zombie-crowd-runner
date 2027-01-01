import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { crowdRadius } from '../logic/world.js';
import { gateLabel, isGoodGate } from '../logic/gates.js';
import { soldierGeometry, zombieGeometry, walkMaterial } from './models.js';
import { createEnvironment } from './environment.js';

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
  scene.background = new THREE.Color('#c98a6b');
  scene.fog = new THREE.Fog('#c98a6b', 30, 72);
  scene.add(new THREE.HemisphereLight('#ffe6d0', '#4a4250', 1.9));
  const sun = new THREE.DirectionalLight('#ffd2a1', 2);
  sun.position.set(-6, 9, 5);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);

  const environment = createEnvironment(scene);

  const soldierLook = walkMaterial({ pace: 12, legSwing: 0.75, armSwing: 0.07 });
  const zombieLook = walkMaterial({ pace: 7, legSwing: 0.55, armSwing: 0.22 });
  const bossLook = walkMaterial({ pace: 4, legSwing: 0.45, armSwing: 0.3, tint: '#ff9c8c' });

  // `phase` offsets each character's step so the crowd does not march in unison.
  const withPhase = (geometry, count) => {
    const phase = Float32Array.from({ length: count }, (_, i) => i * 2.4);
    geometry.setAttribute('phase', new THREE.InstancedBufferAttribute(phase, 1));
    return geometry;
  };
  const soldiers = instanced(
    withPhase(soldierGeometry(), CONFIG.army.maxVisible),
    soldierLook.material,
    CONFIG.army.maxVisible,
    scene,
  );
  const zombies = instanced(
    withPhase(zombieGeometry(), CONFIG.wave.maxVisible),
    zombieLook.material,
    CONFIG.wave.maxVisible,
    scene,
  );
  const flashes = instanced(
    new THREE.SphereGeometry(0.09, 6, 4),
    new THREE.MeshBasicMaterial({ color: '#fff1a8' }),
    CONFIG.army.maxVisible,
    scene,
  );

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
    new THREE.MeshBasicMaterial({ color: '#a3261f' }),
    MAX_PUFFS,
    scene,
  );
  const bulletPool = Array.from({ length: MAX_BULLETS }, () => ({ life: 0 }));
  const puffPool = Array.from({ length: MAX_PUFFS }, () => ({ life: 0 }));
  let bulletIndex = 0;
  let puffIndex = 0;
  let bulletTimer = 0;

  const boss = instanced(withPhase(zombieGeometry(), 1), bossLook.material, 1, scene);
  boss.count = 1;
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
  function place(mesh, index, x, y, z, ry = 0, tilt = 0, scale = 1) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(tilt, ry, 0);
    dummy.scale.setScalar(scale);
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
    camera.position.set(0, 5.6 * far, 6.8 * far);
    camera.lookAt(0, 0.4, -6);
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
          y: 0.8,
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
      projected.set(world.x, 2, 0).project(camera);
      return {
        x: ((projected.x + 1) / 2) * window.innerWidth,
        y: ((1 - projected.y) / 2) * window.innerHeight,
      };
    },

    render(world, dt, time) {
      environment.update(world.distance);
      for (const look of [soldierLook, zombieLook, bossLook]) look.uniforms.time.value = time;

      let blobCount = 0;
      const visible = Math.min(world.army, CONFIG.army.maxVisible);
      const radius = crowdRadius(world.army);
      for (let i = 0; i < visible; i++) {
        const r = visible === 1 ? 0 : radius * Math.sqrt((i + 0.5) / visible);
        const x = world.x + r * Math.cos(i * GOLDEN);
        const z = r * Math.sin(i * GOLDEN);
        const step = Math.abs(Math.sin(time * 12 + i * 2.4));
        place(soldiers, i, x, step * 0.05, z, 0, -0.08, 1.15);
        place(blobs, blobCount++, x, 0.02, z);
      }
      // Muzzle flashes flicker across the crowd while it is shooting.
      let flashCount = 0;
      if (world.fireTarget) {
        for (let i = Math.floor(time * 30) % 5; i < visible; i += 5) {
          const r = visible === 1 ? 0 : radius * Math.sqrt((i + 0.5) / visible);
          place(flashes, flashCount++, world.x + r * Math.cos(i * GOLDEN) + 0.05, 0.74, r * Math.sin(i * GOLDEN) - 0.92);
        }
      }
      finish(flashes, flashCount);
      finish(soldiers, visible);

      const drawn = Math.min(world.zombies.length, CONFIG.wave.maxVisible);
      for (let i = 0; i < drawn; i++) {
        const zombie = world.zombies[i];
        const sway = Math.sin(time * 4 + zombie.phase) * 0.18;
        zombies.geometry.attributes.phase.array[i] = zombie.phase;
        const bob = Math.abs(Math.sin(time * 7 + zombie.phase)) * 0.05;
        place(zombies, i, zombie.x, bob, zombie.z, sway, 0.06, 1.2);
        place(blobs, blobCount++, zombie.x, 0.02, zombie.z);
      }
      zombies.geometry.attributes.phase.needsUpdate = true;
      finish(zombies, drawn);
      finish(blobs, blobCount);

      boss.visible = !!world.boss;
      if (world.boss) {
        place(boss, 0, world.boss.x, Math.abs(Math.sin(time * 4)) * 0.15, world.boss.z, 0, 0.05, 3.4);
        boss.instanceMatrix.needsUpdate = true;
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
        place(bullets, count++, b.x, 0.72, b.z, Math.atan2(b.vx, b.vz));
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
