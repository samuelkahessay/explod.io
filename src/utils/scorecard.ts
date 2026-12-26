import { arenas } from '@/config/loadout';
import type { Run } from './progress';

export function saveScorecard(run: Run) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const sky = ctx.createRadialGradient(1000, 210, 0, 1000, 210, 1150);
  sky.addColorStop(0, '#4a322d');
  sky.addColorStop(1, '#10151e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.strokeStyle = '#ffffff0c';
  for (let x = -1080; x < 1080; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 1080);
    ctx.lineTo(x + 1080, 0);
    ctx.stroke();
  }

  const ink = '#fff8eb';
  const orange = '#ff642e';
  const label = (text: string, y: number, font: string, color = ink) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, 82, y, 916);
  };
  label('EXPLOD.IO', 160, 'italic 900 106px Arial', orange);
  label(run.daily ? 'DAILY   /   ' + run.daily : 'SOLO   /   SURVIVAL', 240, 'bold 40px monospace');
  label(run.name, 422, 'bold 56px Arial');
  label(run.score.toLocaleString(), 644, 'italic 900 220px Arial');
  label(arenas[run.arena].name + '   /   Wave ' + run.wave + '   /   ' + run.kills + ' kills', 748, 'bold 46px Arial', orange);
  ctx.fillStyle = '#ffffff45';
  ctx.fillRect(82, 877, 916, 2);
  label('explodio.vercel.app', 976, 'bold 41px monospace');

  const link = document.createElement('a');
  link.download = 'explodio-' + (run.daily ?? 'solo') + '.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
  return true;
}
