import { CONFIG } from '../config.js';

// A gate is { op: 'add' | 'mul' | 'div', value }. An 'add' value may be negative.
export function applyGate(count, gate) {
  let next = count;
  if (gate.op === 'add') next = count + gate.value;
  else if (gate.op === 'mul') next = count * gate.value;
  else if (gate.op === 'div') next = count / gate.value;
  return Math.min(CONFIG.army.max, Math.max(0, Math.round(next)));
}

export function gateLabel({ op, value }) {
  if (op === 'mul') return `×${value}`;
  if (op === 'div') return `÷${value}`;
  const v = Math.floor(value);
  return v >= 0 ? `+${v}` : `${v}`;
}

export const isGoodGate = (gate) =>
  gate.op === 'mul' || (gate.op === 'add' && Math.floor(gate.value) >= 0);

// `expected` is the army a player who chooses well should have by now.
// At least one gate of every pair never shrinks the army.
export function makeGatePair(expected, rng = Math.random) {
  const int = (min, max) => min + Math.floor(rng() * (max - min + 1));
  const size = Math.max(4, Math.round(expected * 0.3));

  const good =
    expected < CONFIG.gate.mulLimit && expected >= 4 && rng() < 0.35
      ? { op: 'mul', value: rng() < 0.75 ? 2 : 3 }
      : { op: 'add', value: int(Math.ceil(size * 0.5), size) };

  const roll = rng();
  let other;
  if (expected >= 10 && roll < 0.2) other = { op: 'div', value: 2 };
  else if (roll < 0.75) other = { op: 'add', value: -int(1, size) };
  else other = { op: 'add', value: int(1, Math.max(1, Math.floor(size / 2))) };

  return rng() < 0.5 ? [good, other] : [other, good];
}

export function bestResult(count, pair) {
  return Math.max(...pair.map((g) => applyGate(count, g)));
}
