// Janela para escolher a cara: meninas, meninos, rabiscos, cor de fundo — ou desenhar a própria.
import { h, avatar, avatarSVG, PLAYER_COLORS, GIRL_FACES, BOY_FACES, FACE_BASE, DOODLE_COLORS, doodleSVG } from '../ui.js';
import { play } from '../sfx.js';

const SIZE = 84;

/** Simplifica os traços para caberem no limite do servidor (~880 caracteres). */
export function encodeDoodle(strokes) {
  const build = (min) => strokes.map((s) => {
    const kept = [];
    for (const [x, y] of s.pts) {
      const q = [Math.max(6, Math.min(78, Math.round(x))), Math.max(10, Math.min(78, Math.round(y)))];
      const l = kept[kept.length - 1];
      if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) >= min) kept.push(q);
    }
    const last = s.pts[s.pts.length - 1];
    if (kept.length > 1) { const q = [Math.round(last[0]), Math.round(last[1])]; const l = kept[kept.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) >= 1) kept.push([Math.max(6, Math.min(78, q[0])), Math.max(10, Math.min(78, q[1]))]); }
    return `${s.c}:${kept.map((q) => q.join(',')).join(';')}`;
  }).join('|');
  for (const min of [2.2, 3.2, 4.5, 6, 8, 11]) { const out = build(min); if (out.length <= 880) return out; }
  return build(11).slice(0, 880).replace(/\|[^|]*$/, '');
}

/**
 * cur: { face, ci, doodle }. onPick(face, ci) escolhe uma cara; onDoodle(str, ci) guarda o rabisco próprio.
 */
export function openAvatarPicker(cur, { onPick, onDoodle }) {
  let ci = cur.ci || 0;
  const veil = h('div', { class: 'sheet-veil' });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Escolher a tua cara' });
  const close = () => { veil.classList.add('out'); setTimeout(() => veil.remove(), 200); };
  veil.addEventListener('click', (e) => { if (e.target === veil) close(); });
  veil.append(sheet);
  document.body.append(veil);
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });

  const faceBtn = (f) => h('button', { type: 'button', class: 'pick' + (cur.face === f && !cur.doodle ? ' on' : ''), 'aria-label': 'Cara ' + f,
    onClick: () => { play('pop'); onPick(f, ci); close(); } }, avatar(f, PLAYER_COLORS[ci], 58));

  const showMain = () => {
    const colors = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Cor de fundo' }, PLAYER_COLORS.map((c, i) =>
      h('button', { type: 'button', class: 'sw' + (i === ci ? ' on' : ''), style: { background: c }, 'aria-label': 'Cor ' + (i + 1), 'aria-pressed': String(i === ci),
        onClick: () => { ci = i; showMain(); } })));
    const base = Array.from({ length: FACE_BASE }, (_, i) => i);
    sheet.replaceChildren(
      h('div', { class: 'sheet-head' }, h('b', { class: 'hand' }, 'Escolhe a tua cara'), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Fechar', onClick: close }, '✕')),
      h('button', { type: 'button', class: 'make-own', onClick: () => { play('pop'); showDraw(); } },
        h('span', { class: 'mo-ico', html: cur.doodle ? doodleSVG(cur.doodle, PLAYER_COLORS[ci], 46) : avatarSVG(0, PLAYER_COLORS[ci], 46).replace(/<circle[^>]*\/>/, '') }),
        h('span', null, h('b', null, 'Faz o teu com rabiscos'), h('small', null, cur.doodle ? 'Editar o teu desenho' : 'Desenha a tua própria cara'))),
      colors,
      h('div', { class: 'sheet-scroll' },
        h('p', { class: 'pick-title' }, 'Meninas'), h('div', { class: 'picks' }, GIRL_FACES.map(faceBtn)),
        h('p', { class: 'pick-title' }, 'Meninos'), h('div', { class: 'picks' }, BOY_FACES.map(faceBtn)),
        h('p', { class: 'pick-title' }, 'Rabiscos'), h('div', { class: 'picks' }, base.map(faceBtn))));
  };

  const showDraw = () => {
    const strokes = cur.doodle ? (cur.doodle.split('|').filter(Boolean).map((t) => { const [c, pts] = t.split(':'); return { c: Number(c) || 0, pts: pts.split(';').map((q) => q.split(',').map(Number)) }; })) : [];
    let col = 0, active = null;
    const W = Math.min(300, window.innerWidth - 56);
    const canvas = h('canvas', { class: 'doodle-cv', width: W * 2, height: W * 2, style: { width: W + 'px', height: W + 'px' }, 'aria-label': 'Desenha a tua cara' });
    const k = (W * 2) / SIZE;
    const ctx = canvas.getContext('2d');
    const paint = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.beginPath(); ctx.arc(42 * k, 44 * k, 34 * k, 0, Math.PI * 2); ctx.fillStyle = PLAYER_COLORS[ci]; ctx.fill(); ctx.clip();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 4.2 * k;
      for (const s of strokes) {
        ctx.strokeStyle = ctx.fillStyle = DOODLE_COLORS[s.c];
        if (s.pts.length === 1) { ctx.beginPath(); ctx.arc(s.pts[0][0] * k, s.pts[0][1] * k, 2.4 * k, 0, Math.PI * 2); ctx.fill(); continue; }
        ctx.beginPath(); s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k))); ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath(); ctx.arc(42 * k, 44 * k, 34 * k, 0, Math.PI * 2); ctx.strokeStyle = '#1E1B2E'; ctx.lineWidth = 5 * k; ctx.stroke();
    };
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE]; };
    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch { /* */ } active = { c: col, pts: [pos(e)] }; strokes.push(active); paint(); });
    canvas.addEventListener('pointermove', (e) => { if (!active) return; active.pts.push(pos(e)); paint(); });
    for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { active = null; paint(); });
    canvas.style.touchAction = 'none';
    const pens = DOODLE_COLORS.map((c, i) => h('button', { type: 'button', class: 'dpen' + (i === 0 ? ' on' : ''), style: { background: c }, 'aria-label': 'Cor do lápis ' + (i + 1),
      onClick: () => { col = i; pens.forEach((p, j) => p.classList.toggle('on', j === i)); } }));
    const save = h('button', { type: 'button', class: 'btn', onClick: () => { if (!strokes.length) { showMain(); return; } play('pop'); onDoodle(encodeDoodle(strokes), ci); close(); } }, 'Guardar a minha cara');
    sheet.replaceChildren(
      h('div', { class: 'sheet-head' }, h('button', { type: 'button', class: 'back', onClick: showMain }, '‹ Voltar'), h('b', { class: 'hand' }, 'Rabisca a tua cara'), h('span')),
      h('div', { class: 'doodle-wrap' }, canvas),
      h('div', { class: 'dpens', role: 'group', 'aria-label': 'Lápis' }, pens),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onClick: () => { strokes.pop(); paint(); } }, 'Desfazer'),
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onClick: () => { strokes.length = 0; paint(); } }, 'Limpar')),
      save);
    paint();
  };

  showMain();
}
