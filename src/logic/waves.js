import { CONFIG } from '../config.js';

export const zombieHp = (distance) => 1 + distance / 600;

// A wave grows with the expected army and with distance. When it is bigger than
// what can be drawn, each zombie on screen stands for `weight` zombies.
export function planWave(expected, distance, freeSlots = CONFIG.wave.maxVisible) {
  const factor = Math.min(CONFIG.wave.maxFactor, CONFIG.wave.baseFactor + distance / 500);
  const total = Math.max(2, Math.round(expected * factor * 0.6));
  const visible = Math.max(0, Math.min(total, freeSlots, 120));
  const weight = visible ? Math.ceil(total / visible) : 0;
  return { visible, weight, hp: zombieHp(distance) * weight };
}

export function bossStats(expected, distance) {
  const hp = Math.max(40, Math.round(expected * (4 + distance / 500)));
  return { hp, damagePerSecond: Math.max(3, expected * 0.2) };
}
