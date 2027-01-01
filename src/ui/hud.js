import { gsap } from 'gsap';
import { upgradeCost } from '../core/storage.js';

const $ = (id) => document.getElementById(id);

export function createHud(handlers) {
  $('play').addEventListener('click', handlers.play);
  $('resume').addEventListener('click', handlers.resume);
  $('restart').addEventListener('click', handlers.play);
  $('home').addEventListener('click', handlers.menu);
  $('pause').addEventListener('click', handlers.pause);
  $('mute').addEventListener('click', handlers.mute);
  $('buy-damage').addEventListener('click', () => handlers.buy('damage'));
  $('buy-start').addEventListener('click', () => handlers.buy('start'));

  const text = (id, value) => {
    const el = $(id);
    if (el.textContent !== String(value)) el.textContent = value;
  };

  return {
    screen(name) {
      for (const id of ['menu', 'paused', 'gameover']) $(id).hidden = id !== name;
      $('hud').hidden = name === 'menu';
      $('army').hidden = name !== null;
      $('boss-bar').hidden = true;
    },
    menu(save) {
      text('best', save.best);
      text('coins-total', save.coins);
      for (const kind of ['damage', 'start']) {
        const cost = upgradeCost(save, kind);
        const level = kind === 'damage' ? save.damageLevel : save.startLevel;
        text(`level-${kind}`, level);
        text(`cost-${kind}`, cost);
        $(`buy-${kind}`).disabled = save.coins < cost;
      }
    },
    muted(value) {
      text('mute', value ? '🔇' : '🔊');
    },
    update(world, anchor) {
      text('distance', `${Math.floor(world.distance)} m`);
      text('coins', `🪙 ${world.coins}`);
      const army = $('army');
      text('army-count', world.army);
      army.style.transform = `translate(${anchor.x}px, ${anchor.y}px) translate(-50%, -100%)`;
      $('boss-bar').hidden = !world.boss;
      if (world.boss) $('boss-hp').style.width = `${Math.max(0, (world.boss.hp / world.boss.maxHp) * 100)}%`;
    },
    flash(good) {
      gsap.fromTo('#flash', { opacity: 0.35, backgroundColor: good ? '#2f80ed' : '#e5484d' }, { opacity: 0, duration: 0.4 });
      gsap.fromTo('#army span', { scale: 1.6 }, { scale: 1, duration: 0.35, ease: 'back.out(3)' });
    },
    result(world, points, best) {
      text('final-score', points);
      text('final-detail', `${Math.floor(world.distance)} m · ${world.kills} zombies · 🪙 ${world.coins}`);
      text('final-best', best);
    },
  };
}
