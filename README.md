# Zombie Crowd Runner

A 3D crowd-runner zombie shooter built with Three.js. Start with one soldier, pick the
right gates to grow your army, and survive the waves and a boss every 500 m.

## Run

Needs Node.js 20.19+ or 22.12+. Internet is needed only for `npm install`.

```bash
npm install
npm run dev          # development server
npm test             # game logic tests
npm run build        # dist/         installable PWA (serve over HTTPS or localhost)
npm run build:single # dist-single/  one index.html, opens by double-click, fully offline
```

To try it on a phone on the same Wi-Fi: `npm run dev -- --host`.

## Controls

Drag left/right (touch or mouse), or use the arrow keys / A and D. `P` or `Esc` pauses.

## Testing on a phone

- Add `?fps` to the address to see the frame rate.
- Add `?stress` to fill the screen with the most soldiers and zombies it draws.

## Layout

| Folder | Contents |
| --- | --- |
| `src/config.js` | all balance values |
| `src/logic/` | gates, waves, simulation (no DOM or Three.js) |
| `src/render/` | Three.js scene and low-poly models |
| `src/ui/` | HUD, menus, styles |
| `src/audio/` | synthesised sounds played with Howler |
| `src/core/` | input and saved progress |
