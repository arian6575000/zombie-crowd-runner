// The whole simulation. It knows nothing about Three.js or the DOM, so it can be
// tested in Node. The army stays at z = 0 and the world moves towards it (+z).
import { CONFIG } from '../config.js';
import { applyGate, bestResult, isGoodGate, makeGatePair } from './gates.js';
import { planWave, bossStats } from './waves.js';

const HALF = CONFIG.road.width / 2;

export const crowdRadius = (count) =>
  Math.min(CONFIG.army.maxRadius, CONFIG.army.spacing * Math.sqrt(Math.min(count, CONFIG.army.maxVisible)));

export function createWorld({ startArmy = 1, damage = 1, rng = Math.random } = {}) {
  return {
    rng,
    damage,
    army: startArmy,
    expected: startArmy,
    x: 0,
    targetX: 0,
    distance: 0,
    kills: 0,
    coins: 0,
    weapon: 1,
    over: false,
    nextGateAt: CONFIG.gate.firstAt,
    nextWaveAt: CONFIG.wave.firstAt,
    nextBossAt: CONFIG.boss.every,
    gates: [], // { z, pair: [left, right], hits: [0, 0] }
    zombies: [], // { x, z, hp, weight, phase }
    boss: null,
    fireTarget: null, // { x, z } of what the army is shooting at
    events: [], // drained every frame by the renderer and audio
  };
}

export function score(world) {
  return Math.floor(world.distance) + world.kills;
}

function spawn(world) {
  if (world.boss) return;
  if (world.distance >= world.nextBossAt) {
    const stats = bossStats(world.expected, world.distance);
    world.boss = { x: 0, z: CONFIG.boss.spawnZ, maxHp: stats.hp, ...stats };
    world.nextBossAt += CONFIG.boss.every;
    world.events.push({ type: 'boss' });
    return;
  }
  if (world.distance >= world.nextGateAt) {
    const pair = makeGatePair(world.expected, world.rng);
    world.gates.push({ z: -55, pair, hits: [0, 0] });
    // Assume good (not perfect) play: most of the gain from the best gate.
    const best = bestResult(world.expected, pair);
    world.expected = Math.min(CONFIG.army.max, Math.max(1, Math.round(world.expected + (best - world.expected) * 0.8)));
    world.nextGateAt += CONFIG.gate.every;
  }
  if (world.distance >= world.nextWaveAt) {
    const used = world.zombies.length;
    const wave = planWave(world.expected, world.distance, CONFIG.wave.maxVisible - used);
    for (let i = 0; i < wave.visible; i++) {
      world.zombies.push({
        x: (world.rng() - 0.5) * (CONFIG.road.width - 1),
        z: CONFIG.wave.spawnZ - world.rng() * 10,
        hp: wave.hp,
        weight: wave.weight,
        phase: world.rng() * Math.PI * 2,
      });
    }
    world.nextWaveAt += CONFIG.wave.every;
  }
}

function loseSoldiers(world, n) {
  world.army = Math.max(0, world.army - n);
  if (world.army === 0 && !world.over) {
    world.over = true;
    world.events.push({ type: 'gameover' });
  }
}

function fire(world, dt) {
  world.fireTarget = null;
  let power = world.army * CONFIG.fire.dps * world.damage * world.weapon * dt;

  // Nearest zombies first; leftover damage carries to the next one.
  const inRange = world.zombies.filter((z) => z.z > -CONFIG.fire.range && z.z < 1);
  inRange.sort((a, b) => b.z - a.z);

  // A few shots also go into an 'add' gate. The rest keep firing at zombies,
  // so raising a gate never leaves the army undefended.
  const gate = world.gates.find((g) => g.z < -1 && g.z > -CONFIG.gate.fireRange);
  const side = world.x < 0 ? 0 : 1;
  if (gate && gate.pair[side].op === 'add') {
    gate.hits[side] += Math.min(12, Math.sqrt(world.army) * CONFIG.gate.bumpRate * world.weapon) * dt;
    while (gate.hits[side] >= 1) {
      gate.hits[side] -= 1;
      gate.pair[side].value += 1;
    }
    if (!inRange.length || gate.z > inRange[0].z) {
      world.fireTarget = { x: world.x < 0 ? -HALF / 2 : HALF / 2, z: gate.z };
    }
  }

  for (const zombie of inRange) {
    if (power <= 0) break;
    world.fireTarget ??= { x: zombie.x, z: zombie.z };
    const dealt = Math.min(power, zombie.hp);
    zombie.hp -= dealt;
    power -= dealt;
    if (zombie.hp <= 1e-9) {
      zombie.dead = true;
      world.kills += zombie.weight;
      world.coins += Math.max(1, Math.round(zombie.weight / 4));
      world.events.push({ type: 'kill', x: zombie.x, z: zombie.z });
    }
  }

  const boss = world.boss;
  if (boss && power > 0 && boss.z > -CONFIG.fire.range) {
    world.fireTarget ??= { x: boss.x, z: boss.z };
    boss.hp -= power;
    if (boss.hp <= 0) {
      world.kills += 25;
      world.coins += 50;
      world.weapon += 0.25; // weapon upgrade for this run
      world.events.push({ type: 'bossdown', x: boss.x, z: boss.z });
      world.boss = null;
      world.nextGateAt = world.distance + 10;
      world.nextWaveAt = world.distance + 40;
    }
  }
}

export function step(world, dt) {
  if (world.over) return;

  const radius = crowdRadius(world.army);
  const limit = Math.max(0.5, HALF - radius);
  const target = Math.max(-limit, Math.min(limit, world.targetX));
  const maxMove = CONFIG.run.strafeSpeed * dt;
  world.x += Math.max(-maxMove, Math.min(maxMove, target - world.x));

  const moved = CONFIG.run.speed * dt;
  world.distance += moved;
  spawn(world);

  for (const gate of world.gates) {
    gate.z += moved;
    if (!gate.used && gate.z >= 0) {
      gate.used = true;
      const chosen = gate.pair[world.x < 0 ? 0 : 1];
      const before = world.army;
      world.army = applyGate(before, chosen);
      world.events.push({ type: 'gate', good: isGoodGate(chosen), before, after: world.army });
      if (world.army === 0) loseSoldiers(world, 0);
    }
  }
  world.gates = world.gates.filter((g) => g.z < 6);

  for (const zombie of world.zombies) {
    zombie.z += (CONFIG.run.speed + CONFIG.wave.walkSpeed) * dt;
    // Close to the army, zombies turn towards it.
    if (zombie.z > -18 && zombie.z < 0) zombie.x += (world.x - zombie.x) * Math.min(1, dt * 1.5);
    if (!zombie.dead && zombie.z >= -radius && zombie.z <= radius + 0.5 && Math.abs(zombie.x - world.x) <= radius + 0.5) {
      zombie.dead = true;
      loseSoldiers(world, zombie.weight);
      world.events.push({ type: 'hit', x: zombie.x, z: zombie.z });
    }
  }

  if (world.boss) {
    const boss = world.boss;
    boss.z = Math.min(CONFIG.boss.stopZ - radius, boss.z + CONFIG.boss.speed * dt);
    boss.x += (world.x - boss.x) * Math.min(1, dt);
    if (boss.z >= CONFIG.boss.stopZ - radius - 0.01) {
      boss.bite = (boss.bite ?? 0) + boss.damagePerSecond * dt;
      const lost = Math.floor(boss.bite);
      if (lost) {
        boss.bite -= lost;
        loseSoldiers(world, lost);
        world.events.push({ type: 'hit', x: world.x, z: 0 });
      }
    }
  }

  if (!world.over) fire(world, dt);
  world.zombies = world.zombies.filter((z) => !z.dead && z.z < 5);
}
