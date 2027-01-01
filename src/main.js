import './ui/style.css';
import { CONFIG } from './config.js';
import { createWorld, step, score } from './logic/world.js';
import { createScene } from './render/scene.js';
import { createHud } from './ui/hud.js';
import { createSound } from './audio/sound.js';
import { createInput } from './core/input.js';
import { loadSave, writeSave, buyUpgrade, runOptions } from './core/storage.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const view = createScene(canvas);
const sound = createSound();
let save = loadSave();
let state = 'menu'; // menu | running | paused | gameover
let world = createWorld();

const hud = createHud({
  play() {
    world = createWorld(runOptions(save));
    if (params.has('stress')) addStressLoad(world);
    view.reset();
    state = 'running';
    hud.screen(null);
  },
  pause,
  resume() {
    state = 'running';
    hud.screen(null);
  },
  menu: showMenu,
  mute() {
    save.muted = !save.muted;
    writeSave(save);
    sound.mute(save.muted);
    hud.muted(save.muted);
  },
  buy(kind) {
    if (buyUpgrade(save, kind)) sound.play('good');
    hud.menu(save);
  },
});

const input = createInput(canvas, () => (state === 'running' ? world : null), pause);

function pause() {
  if (state !== 'running') return;
  state = 'paused';
  hud.screen('paused');
}

function showMenu() {
  state = 'menu';
  world = createWorld(runOptions(save));
  view.reset();
  hud.menu(save);
  hud.screen('menu');
}

// ?stress keeps the screen full to check frame rate on a real phone.
function addStressLoad(target) {
  target.army = Math.max(target.army, CONFIG.army.maxVisible);
  target.expected = CONFIG.army.maxVisible;
  target.damage = 0.02;
  while (target.zombies.length < CONFIG.wave.maxVisible) {
    target.zombies.push({
      x: (Math.random() - 0.5) * 9,
      z: -15 - Math.random() * 50,
      hp: 1000,
      weight: 0,
      phase: target.zombies.length,
    });
  }
}

function handleEvents() {
  for (const event of world.events) {
    if (event.type === 'gate') {
      hud.flash(event.good);
      sound.play(event.good ? 'good' : 'bad');
    } else if (event.type === 'kill') {
      view.puff(event.x, event.z);
      sound.play('kill', 90);
    } else if (event.type === 'hit') {
      view.puff(event.x, event.z, 2);
      sound.play('hit', 120);
    } else if (event.type === 'boss') {
      sound.play('boss');
    } else if (event.type === 'bossdown') {
      view.puff(event.x, event.z, 60);
      sound.play('good');
    } else if (event.type === 'gameover') {
      finishRun();
    }
  }
  world.events.length = 0;
}

function finishRun() {
  state = 'gameover';
  const points = score(world);
  save.best = Math.max(save.best, points);
  save.coins += world.coins;
  writeSave(save);
  sound.play('over');
  hud.result(world, points, save.best);
  hud.screen('gameover');
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

let stats = null;
if (params.has('fps') || params.has('stress')) {
  import('stats.js').then(({ default: Stats }) => {
    stats = new Stats();
    stats.dom.style.cssText = 'position:fixed;left:0;bottom:0';
    document.body.appendChild(stats.dom);
  });
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  stats?.begin();

  const active = state === 'running';
  if (active) {
    input.update(dt);
    if (params.has('stress')) addStressLoad(world);
    step(world, dt);
    handleEvents();
    if (world.fireTarget) sound.play('shot', 110);
  }
  view.render(world, active ? dt : 0, active || state === 'menu' ? now / 1000 : 0);
  if (state !== 'menu') hud.update(world, view.armyAnchor(world));

  stats?.end();
  requestAnimationFrame(frame);
}

sound.mute(save.muted);
hud.muted(save.muted);
showMenu();
requestAnimationFrame(frame);
