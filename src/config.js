// All balance values live here so the game can be tuned in one place.
export const CONFIG = {
  road: { width: 10 },
  run: { speed: 9, strafeSpeed: 14 },
  army: { max: 99999, maxVisible: 180, spacing: 0.24, maxRadius: 3.2 },
  gate: { every: 32, firstAt: 25, fireRange: 40, bumpRate: 1.4, mulLimit: 150 },
  wave: { every: 22, firstAt: 70, spawnZ: -65, maxVisible: 220, walkSpeed: 2, baseFactor: 1.2, maxFactor: 6 },
  fire: { range: 45, dps: 1.2 },
  boss: { every: 500, spawnZ: -55, speed: 3.5, stopZ: -2.5 },
  upgrade: { damageStep: 0.15, damageCost: 40, startStep: 2, startCost: 60 },
};
