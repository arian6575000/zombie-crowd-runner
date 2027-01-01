import test from 'node:test';
import assert from 'node:assert/strict';
import { applyGate, gateLabel, makeGatePair } from '../src/logic/gates.js';
import { planWave } from '../src/logic/waves.js';
import { createWorld, step } from '../src/logic/world.js';
import { CONFIG } from '../src/config.js';

// Repeatable random numbers.
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

test('gate maths rounds and stays within limits', () => {
  assert.equal(applyGate(5, { op: 'add', value: 10 }), 15);
  assert.equal(applyGate(50, { op: 'mul', value: 2 }), 100);
  assert.equal(applyGate(7, { op: 'div', value: 2 }), 4);
  assert.equal(applyGate(3, { op: 'add', value: -10 }), 0);
  assert.equal(applyGate(90000, { op: 'mul', value: 3 }), CONFIG.army.max);
});

test('gate labels', () => {
  assert.equal(gateLabel({ op: 'add', value: -4 }), '-4');
  assert.equal(gateLabel({ op: 'add', value: 3 }), '+3');
  assert.equal(gateLabel({ op: 'mul', value: 2 }), '×2');
  assert.equal(gateLabel({ op: 'div', value: 2 }), '÷2');
});

test('every gate pair offers a choice that does not shrink the army', () => {
  const rng = seeded(42);
  for (let i = 0; i < 3000; i++) {
    const army = 1 + (i % 700);
    const pair = makeGatePair(army, rng);
    assert.ok(pair.some((gate) => applyGate(army, gate) >= army));
  }
});

test('a wave never draws more zombies than there are free slots', () => {
  const wave = planWave(5000, 2000, 40);
  assert.ok(wave.visible <= 40);
  assert.ok(wave.weight > 1);
  assert.equal(planWave(100, 0, 0).visible, 0);
});

test('a player who picks good gates survives the first boss', () => {
  const world = createWorld({ rng: seeded(7) });
  let bosses = 0;
  for (let i = 0; i < 60 * 90 && !world.over; i++) {
    const gate = world.gates.find((g) => !g.used);
    if (gate) {
      const [left, right] = gate.pair.map((g) => applyGate(world.army, g));
      world.targetX = left >= right ? -3 : 3;
    }
    step(world, 1 / 60);
    bosses += world.events.filter((e) => e.type === 'bossdown').length;
    world.events.length = 0;
  }
  assert.ok(!world.over, `died at ${Math.round(world.distance)} m`);
  assert.ok(bosses >= 1);
});

test('the run ends when the army is wiped out', () => {
  const world = createWorld({ damage: 0 });
  for (let i = 0; i < 60 * 60 && !world.over; i++) step(world, 1 / 60);
  assert.equal(world.over, true);
  assert.equal(world.army, 0);
});
