// Exporta um livro como imagem vertical (para WhatsApp, Instagram, etc.).
import { paintStrokes } from './draw.js';

const INK = '#1E1B2E';

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

export async function bookImage(book, players) {
  try { await Promise.all([document.fonts.load('64px "Gochi Hand"'), document.fonts.load('800 34px Nunito')]); } catch {}
  const W = 1080, PAD = 56, INNER = W - PAD * 2;
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = '64px "Gochi Hand"';

  // 1.ª passagem: alturas
  const blocks = book.pages.map((pg) => {
    const label = pg.type === 'word' ? `Palavra secreta de ${players[pg.by]}` : pg.type === 'draw' ? `${players[pg.by]} desenhou` : `${players[pg.by]} adivinhou`;
    if (pg.type === 'draw') {
      const dw = Math.min(INNER - 80, 700);
      return { pg, label, h: 56 + dw * pg.drawing.aspect + 36, dw };
    }
    const lines = wrap(measure, pg.text || '(sem palpite)', INNER - 80);
    return { pg, label, lines, h: 56 + 28 + lines.length * 76 + 36 };
  });
  const headH = 200, gap = 28, footH = 90;
  const H = headH + blocks.reduce((a, b) => a + b.h + gap, 0) + footH;

  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#FFFCF5'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = INK; ctx.textBaseline = 'alphabetic';
  ctx.font = '84px "Gochi Hand"'; ctx.fillText('Rabisco Avariado', PAD, 110);
  ctx.font = '800 34px Nunito'; ctx.fillStyle = '#5E5A6B'; ctx.fillText(`O livro de ${players[book.owner]}`, PAD, 164);

  let y = headH;
  for (const b of blocks) {
    ctx.fillStyle = b.pg.type === 'word' ? '#FFD447' : '#FFFFFF';
    ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(PAD, y, INNER, b.h, 28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4A4658'; ctx.font = '800 30px Nunito'; ctx.fillText(b.label, PAD + 40, y + 46);
    if (b.pg.type === 'draw') {
      const x0 = PAD + (INNER - b.dw) / 2, y0 = y + 66, h0 = b.dw * b.pg.drawing.aspect;
      ctx.fillStyle = '#fff'; ctx.fillRect(x0, y0, b.dw, h0);
      const layer = document.createElement('canvas'); layer.width = b.dw; layer.height = Math.ceil(h0);
      paintStrokes(layer.getContext('2d'), b.pg.drawing.strokes, b.dw);
      ctx.drawImage(layer, x0, y0);
      ctx.strokeStyle = '#E7E1D3'; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, b.dw, h0);
    } else {
      ctx.fillStyle = INK; ctx.font = '64px "Gochi Hand"';
      b.lines.forEach((ln, i) => ctx.fillText(ln, PAD + 40, y + 56 + 28 + 56 + i * 76 - 20));
    }
    y += b.h + gap;
  }
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

export async function shareBook(book, players) {
  const blob = await bookImage(book, players);
  const file = new File([blob], `rabisco-livro-${players[book.owner].replace(/[^\p{L}\p{N}]+/gu, '-')}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Rabisco Avariado' }); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}
