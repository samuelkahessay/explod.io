# Explod.io

A fast-paced 3D first-person shooter built for the browser with explosive rocket launcher combat, destructible enemies with limb damage, and AI opponents that fight back.

[Play Now](https://explodio.vercel.app) | Built with Next.js + Three.js

## Play modes

- [Solo](https://explodio.vercel.app/game) starts with three enemies. Clear each wave and fight a boss every third wave. Pick up green crosses to heal. Direct hits, airborne kills, multi-kills and consecutive kills earn bonus points.
- [Daily challenge](https://explodio.vercel.app/game?mode=daily) uses the same arena, theme and enemy lineup for everyone. A new challenge starts at midnight UTC. Each run keeps its starting date.
- [Local duel](https://explodio.vercel.app/duel) puts two players on one device in a top-down arena. The first player to win three rounds wins the match. A double knockout scores no points.

In Local duel, use WASD and Space for Player 1, and the arrow keys and Enter for Player 2. On touchscreens, drag the left or right half to steer. Each player can turn off automatic fire and use the Fire button. Rockets aim at the other player when you fire and travel straight.

The **Armory** lets you set your name, arena, launcher finish and blast colors. Reach 5 career kills to unlock Crossfire and 15 to unlock Skyline. The armory lists the goals for each cosmetic. Choose **Leaderboard** to see the ten best solo or daily scores on this device. At the end of a run, share the result or save a PNG scorecard. Clearing site data resets these records, unlocks and settings.

## Solo and daily controls

Open **Controls & feedback** before starting or while paused to adjust sensitivity, button size, height and horizontal reach. Swap Jump and Aim, move Fire to the left, or change aim assist, sound and haptics. Haptics depend on browser support.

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

## Solo input reference

| Action | Keyboard and mouse | Touch |
|--------|--------------------|-------|
| Move | WASD or arrow keys | Floating stick on the movement side |
| Look | Mouse | Drag on the rest of the screen, or from the fire button |
| Shoot | Left Click | Hold the orange Fire button |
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
