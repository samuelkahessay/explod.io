# Explod.io

A fast-paced 3D first-person shooter built for the browser with explosive rocket launcher combat, destructible enemies with limb damage, and AI opponents that fight back.

[Play Now](https://explodio.vercel.app) | Built with Next.js + Three.js

## Features

- **Rocket Launcher Combat** — Fire explosive rockets with blast radius damage and inverse-square falloff physics
- **Limb Damage System** — Enemies take localized damage with limb severance, blood effects, and gibs
- **Enemy AI** — Ranged enemies that spot you by line of sight, close in, and shoot back
- **Bullet Time** — Time slows to a crawl while you stay still
- **Rocket Jumping** — Use explosion knockback to launch yourself across the arena
- **ADS (Aim Down Sights)** — Right-click for precision aiming with zoom
- **Touch Controls** — Play on a phone or tablet with two thumbs, upright or sideways
- **Christmas Mode** — Toggle a holiday theme with elves, gingerbread men, nutcrackers, and a snowy arena
- **Performance Overlay** — Built-in FPS counter and performance diagnostics

## Controls

| Action | Keyboard and mouse | Touch |
|--------|--------------------|-------|
| Move | WASD or arrow keys | Stick under the left thumb |
| Look | Mouse | Drag on the rest of the screen, or from the fire button |
| Shoot | Left Click | Hold the red button |
| Aim Down Sights | Right Click | Scope button, on and off |
| Jump | Space | Arrow button |
| Pause | Esc | Button at the top right |

## Getting Started

You need Node.js 22.15 or newer.

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Run the tests
npm test
```

Open [http://localhost:3000](http://localhost:3000) to play.

## Tech Stack

- **Framework:** Next.js 16 (App Router)
- **3D Engine:** Three.js
- **Language:** TypeScript
- **Styling:** Tailwind CSS

## Project Structure

```
src/
├── app/              # Next.js pages and layout
├── components/       # React components (GameCanvas, HUD, TouchControls, PerfOverlay)
├── config/           # Game configuration and theme settings
├── game/
│   ├── core/         # Game loop, scene manager, input handling
│   ├── entities/     # Player, enemies, projectiles, explosions
│   ├── systems/      # AI, damage, blood, gibs, screen shake
│   ├── particles/    # Debris, dust, smoke, snow
│   ├── weapons/      # Rocket launcher
│   ├── world/        # Arena and lighting
│   ├── types/        # TypeScript type definitions
│   └── utils/        # Collision detection, spatial hashing
└── utils/            # General utilities
```

## License

[MIT](LICENSE)
