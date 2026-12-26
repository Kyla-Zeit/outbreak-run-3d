# Outbreak Run 3D

**[▶ Play it live](https://kyla-zeit.github.io/outbreak-run-3d/)** — no install needed. Keyboard required; a mouse can also fire.

Outbreak Run 3D is a Three.js-powered 3D zombie survival game built with Angular 21 and TypeScript. You sprint down a three-lane road, dodge and shoot sprite zombies, grab pickups, and hold out through escalating boss waves.

## Features

- Real-time 3D scene rendered with Three.js, with image-sprite enemies and pickups
- Three-lane dodging, jumping, shooting, and a pulse-blast ability
- Enemy variety, including fast runners and damage-soaking brutes
- Ammo, medical, and energy pickups
- Particles, escalating waves, and boss pressure
- Pause, restart, and an in-game help panel

## Controls

| Input | Action |
| --- | --- |
| `A` / `D` or `←` / `→` | Switch lanes |
| `Space` | Jump |
| Hold left click or `F` | Fire |
| `Q` | Pulse blast |
| `P` | Pause |
| `R` | Restart |

## Run locally

This repository is a complete Angular project.

```bash
git clone https://github.com/Kyla-Zeit/outbreak-run-3d.git
cd outbreak-run-3d
npm install
npm start
```

Then open the local URL Angular prints, normally `http://localhost:4200`.

## Build

```bash
npm run build
```

The GitHub Pages deployment in `.github/workflows/deploy.yml` builds with the `/outbreak-run-3d/` base path and publishes `dist/outbreak-run-3d/browser`.

## Scope

A portfolio-scale, single-player browser game. It has no backend, accounts, multiplayer, or online leaderboard. The nested `outbreak-run-3d/` folder is an older source kit kept for reference — the playable app is the project at the repository root.

## Licence

No licence file is included, so no licence to reuse this code is granted.
