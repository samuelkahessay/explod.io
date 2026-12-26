import {
  BLAST_RADIUS, COVER, HEIGHT, RELOAD, SIDES, WIDTH,
  type Blast, type DuelGame, type Rocket, type Side,
} from './DuelGame';

type Brush = CanvasRenderingContext2D;
const colors = ['#ff8242', '#43e6ff'];

function box(ctx: Brush, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx: Brush, x: number, y: number, r: number, color: string, width = 1, arc = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, (arc - 0.25) * Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function glow(ctx: Brush, x: number, y: number, r: number, color: string) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, color.slice(0, 7) + '00');
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function arena(ctx: Brush) {
  const floor = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  floor.addColorStop(0, '#15191f');
  floor.addColorStop(0.5, '#252a30');
  floor.addColorStop(1, '#161a20');
  box(ctx, 0, 0, WIDTH, HEIGHT, 0, floor);

  ctx.fillStyle = '#ffffff09';
  for (let x = 0; x <= WIDTH; x += 48) {
    ctx.fillRect(x, 0, 1, HEIGHT);
    for (let y = 30; y <= HEIGHT; y += 48) {
      ctx.fillRect(x - 2, y, 5, 1);
      ctx.fillRect(x, y - 2, 1, 5);
    }
  }
  for (let y = 30; y < HEIGHT; y += 48) ctx.fillRect(0, y, WIDTH, 1);
  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT / 2);
  ctx.fillStyle = '#c4d1de22';
  for (let y = -264; y < 258; y += 18) ctx.fillRect(-1, y, 2, 9);
  ring(ctx, 0, 0, 114, '#dce7ec20', 2);
  ring(ctx, 0, 0, 84, '#dce7ec0e', 15);
  for (let i = 0; i < 48; i++) {
    ctx.fillRect(-1, 104, 2, i % 6 ? 5 : 15);
    ctx.rotate(Math.PI / 24);
  }
  ctx.rotate(Math.PI / 4);
  box(ctx, -22, -22, 44, 44, 4, '#ffffff0c');
  box(ctx, -15, -15, 30, 30, 2, '#24282e');
  ctx.restore();

  for (const side of SIDES) {
    const color = colors[side];
    ctx.save();
    if (side) {
      ctx.translate(WIDTH, 0);
      ctx.scale(-1, 1);
    }
    glow(ctx, 0, 270, 325, color + '28');
    ring(ctx, 0, 270, 187, color + '48', 2);
    ring(ctx, 0, 270, 178, color + '0f', 11);
    for (const y of [0, HEIGHT - 9]) {
      box(ctx, 0, y, WIDTH / 2, 9, 0, '#06080c');
      for (let i = 14; i < WIDTH / 2; i += 52) box(ctx, i, y + 3, 38, 3, 1, '#495058');
      box(ctx, 49, y + 2, 104, 4, 2, color);
    }
    for (let y = 14; y < HEIGHT - 16; y += 32) {
      box(ctx, 0, y, 8, 29, 1, '#050709');
      box(ctx, 1, y + 1, 4, 26, 1, color + '94');
    }
    for (const y of [64, 476]) {
      ctx.save();
      ctx.translate(36, y);
      ctx.transform(1, 0, -0.5, 1, 0, 0);
      for (let x = 0; x < 84; x += 14) box(ctx, x, -5, 8, 10, 0, color + '50');
      ctx.restore();
    }
    ctx.restore();
  }

  for (const { x, y, w, h } of COVER) {
    const plate = ctx.createLinearGradient(x, y, x + w, y + h);
    plate.addColorStop(0, '#59616a');
    plate.addColorStop(1, '#323943');
    box(ctx, x - 4, y + 7, w + 8, h + 6, 10, '#05070a65');
    box(ctx, x, y, w, h + 6, 7, '#0b0f13');
    box(ctx, x, y, w, h, 6, '#79838b');
    box(ctx, x + 2, y + 3, w - 4, h - 5, 5, plate);
    box(ctx, x + 9, y + 9, w - 18, h - 18, 4, '#242b32');
    box(ctx, x + 10, y + 11, w - 20, h - 21, 3, plate);
    for (const tx of [x + 4, x + w - 7]) {
      for (const ty of [y + 5, y + h - 8]) box(ctx, tx, ty, 3, 3, 1, '#171b1e');
    }
    for (let i = -1; i < 2; i++) {
      box(ctx, x + w / 2 - 13, y + h / 2 + i * 6 - 1, 26, 3, 1, '#1d2127');
      box(ctx, x + w / 2 - 13, y + h / 2 + i * 6 + 2, 26, 1, 0, '#81858b');
    }
    for (const ty of [y - 1, y + h - 4]) {
      box(ctx, x + w / 2 - 16, ty, 32, 5, 1, '#090d12');
      box(ctx, x + w / 2 - 13, ty + 1, 26, 2, 1, '#bec6cd');
    }
  }
}

function fighter(ctx: Brush, game: DuelGame, side: Side, rotated: boolean) {
  const p = game.players[side];
  const enemy = game.players[1 - side];
  const ink = colors[side];
  const angle = Math.atan2(enemy.y - p.y, enemy.x - p.x);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (!p.health) {
    glow(ctx, 0, 0, 46, '#000000');
    ctx.rotate(Math.PI / 4);
    box(ctx, -16, -3, 32, 6, 1, ink);
    box(ctx, -3, -16, 6, 32, 1, ink);
    ctx.restore();
    return;
  }

  glow(ctx, 0, 0, 60, ink + '59');
  ring(ctx, 0, 0, 29, '#090b0f90', 4);
  ring(ctx, 0, 0, 29, ink, 2.5, 1 - p.cooldown / RELOAD);
  ctx.rotate(angle);
  const recoil = Math.max(0, (p.cooldown - RELOAD + 0.14) / 0.14);
  box(ctx, -23, -19, 45, 43, 10, '#040509a3');
  for (const y of [-19, 9]) {
    box(ctx, -21, y, 40, 11, 4, '#101419');
    for (let i = -17; i < 16; i += 6) box(ctx, i, y + 2, 4, 7, 1, '#65707b');
    box(ctx, -17, y + 3, 32, 5, 1, ink);
  }
  box(ctx, -21, -12, 37, 24, 6, '#0b1218');
  box(ctx, -18, -9, 32, 18, 4, ink);
  box(ctx, -21, -7, 3, 14, 1, '#ffffff');
  box(ctx, 4, -7, 31 - recoil * 6, 14, 2, '#0a0d11');
  box(ctx, 9, -4, 24 - recoil * 6, 8, 2, '#929da7');
  box(ctx, 22 - recoil * 6, -6, 9, 12, 1, ink);
  box(ctx, -13, -13, 26, 26, 9, '#0b0f14');
  box(ctx, -11, -11, 22, 22, 7, p.hit > 0.09 ? '#ffffff' : ink);
  box(ctx, -8, -10, 14, 2, 1, '#ffffff99');
  if (recoil > 0.5) glow(ctx, 34, 0, 24 * recoil, '#fffbdf');
  ctx.rotate(-angle - (rotated ? Math.PI / 2 : 0));
  ctx.fillStyle = '#0b1017';
  ctx.font = 'italic 900 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(side + 1), 0, 6);
  ctx.restore();
}

function rocket(ctx: Brush, shot: Rocket) {
  const ink = colors[shot.owner];
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(Math.atan2(shot.vy, shot.vx));
  const tail = Math.min(shot.age * 580, 92);
  const trail = ctx.createLinearGradient(-tail - 1, 0, 0, 0);
  trail.addColorStop(0, ink + '00');
  trail.addColorStop(1, ink);
  box(ctx, -tail, -4, tail, 8, 4, trail);
  glow(ctx, -5, 0, 27, ink);
  box(ctx, -19, -2, 18, 4, 2, '#ffeeac');
  box(ctx, -9, -6, 17, 12, 5, ink);
  box(ctx, -4, -4, 12, 8, 4, '#ffffff');
  box(ctx, -10, -8, 4, 16, 1, ink);
  ctx.restore();
}

function blast(ctx: Brush, b: Blast, rotated: boolean) {
  const t = Math.min(1, b.age / 0.46);
  const radius = BLAST_RADIUS * (1 - (1 - t) ** 3);
  const ink = colors[b.owner];
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.globalAlpha = 1 - t;
  glow(ctx, 0, 0, radius + 10, '#ff8b31');
  ring(ctx, 0, 0, radius, ink, 2 + 6 * (1 - t));
  ring(ctx, 0, 0, radius * 0.72, '#ffe6a7', 3);
  glow(ctx, 0, 0, 58 * (1 - t) + 1, '#ffffff');
  for (let i = 0; i < 18; i++) {
    const angle = i * 2.4;
    const d = radius * (0.45 + (i % 5) / 6);
    ctx.rotate(angle);
    box(ctx, d, -1, 4 + 12 * (1 - t), 3, 1, i % 2 ? ink : '#fffadc');
    ctx.rotate(-angle);
  }
  if (b.damage) {
    if (rotated) ctx.rotate(-Math.PI / 2);
    ctx.globalAlpha = Math.min(1, (0.65 - b.age) * 6);
    ctx.font = 'italic 900 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#030305';
    ctx.shadowBlur = 5;
    ctx.fillText(`−${b.damage}`, 0, -24 - b.age * 60);
  }
  ctx.restore();
}

export function drawDuel(canvas: HTMLCanvasElement, game: DuelGame) {
  const ctx = canvas.getContext('2d');
  const floor = document.createElement('canvas');
  const background = floor.getContext('2d');
  if (!ctx || !background) throw new Error('Rocket Duel requires Canvas 2D');
  floor.width = WIDTH * 2;
  floor.height = HEIGHT * 2;
  background.scale(2, 2);
  arena(background);

  let lastPhase: DuelGame['phase'] | undefined;
  return () => {
    const rotated = canvas.clientHeight > canvas.clientWidth;
    const ratio = Math.min(window.devicePixelRatio, 2);
    const w = Math.round(canvas.clientWidth * ratio);
    const h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    } else if (game.phase === lastPhase && (game.phase.kind === 'ready' || game.phase.kind === 'paused')) {
      return rotated;
    }
    lastPhase = game.phase;
    if (rotated) ctx.setTransform(0, h / WIDTH, -w / HEIGHT, 0, w, 0);
    else ctx.setTransform(w / WIDTH, 0, 0, h / HEIGHT, 0, 0);
    ctx.drawImage(floor, 0, 0, WIDTH, HEIGHT);
    for (const side of SIDES) fighter(ctx, game, side, rotated);
    for (const shot of game.rockets) rocket(ctx, shot);
    for (const b of game.blasts) blast(ctx, b, rotated);
    return rotated;
  };
}
