import { CONFIG } from '../config.js';

const KEY = 'zombie-runner-save';
const DEFAULTS = { best: 0, coins: 0, damageLevel: 0, startLevel: 0, muted: false };

export function loadSave() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage can be blocked (private mode, some file:// setups); the game still runs.
  }
}

export const upgradeCost = (save, kind) =>
  kind === 'damage'
    ? CONFIG.upgrade.damageCost * (save.damageLevel + 1)
    : CONFIG.upgrade.startCost * (save.startLevel + 1);

export function buyUpgrade(save, kind) {
  const cost = upgradeCost(save, kind);
  if (save.coins < cost) return false;
  save.coins -= cost;
  if (kind === 'damage') save.damageLevel += 1;
  else save.startLevel += 1;
  writeSave(save);
  return true;
}

export const runOptions = (save) => ({
  damage: 1 + save.damageLevel * CONFIG.upgrade.damageStep,
  startArmy: 1 + save.startLevel * CONFIG.upgrade.startStep,
});
