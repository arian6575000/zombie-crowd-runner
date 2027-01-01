// Touch / mouse drag and arrow keys (or A / D) move the army left and right.
export function createInput(element, getWorld, onPause) {
  let lastX = null;
  const keys = new Set();

  element.addEventListener('pointerdown', (e) => {
    lastX = e.clientX;
  });
  window.addEventListener('pointermove', (e) => {
    const world = getWorld();
    if (lastX === null || !world) return;
    const half = 5;
    const delta = ((e.clientX - lastX) / window.innerWidth) * 16;
    world.targetX = Math.max(-half, Math.min(half, world.targetX + delta));
    lastX = e.clientX;
  });
  const release = () => {
    lastX = null;
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') onPause();
    else keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    release();
  });

  return {
    update(dt) {
      const world = getWorld();
      if (!world) return;
      const dir =
        (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) -
        (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      if (dir) world.targetX = Math.max(-5, Math.min(5, world.x + dir * 14 * dt * 2));
    },
  };
}
