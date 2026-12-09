// Pequenos auxiliares de interface. Texto do utilizador entra sempre como nó de texto (seguro).

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [p, val] of Object.entries(v)) { if (p.startsWith('--')) el.style.setProperty(p, val); else el.style[p] = val; } }
    else if (k === 'html') el.innerHTML = v; // só para SVG estático nosso
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const svg = (d, extra = '') =>
  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

export const ICON = {
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  expand: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  shrink: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
  pen: svg('<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13 7l4 4"/>'),
  eraser: svg('<path d="M8 20h12"/><path d="M3.5 14.5l9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L11 19H8z"/><path d="M8.5 9.5l6 6"/>'),
  undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  clock: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>'),
  up: svg('<path d="M6 15l6-6 6 6"/>'),
  down: svg('<path d="M6 9l6 6 6-6"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  share: svg('<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"/>'),
  hand: svg('<path d="M9 11V5a1.5 1.5 0 0 1 3 0v5M12 10V4a1.5 1.5 0 0 1 3 0v6M15 10V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3.6 14a1.5 1.5 0 0 1 2.5-1.7L9 15"/>', 'width="40" height="40"')
};

export function icon(name) {
  const s = document.createElement('span');
  s.className = 'ico';
  s.innerHTML = ICON[name];
  return s;
}

export const PENCIL_SVG = `<svg role="img" aria-label="Lápis a rabiscar" width="150" height="195" viewBox="0 0 200 260" fill="none" stroke-linejoin="round" stroke-linecap="round">
<path d="M100 216 C60 222 36 240 62 248 C96 258 120 232 92 230 C70 228 70 250 112 252 C150 254 170 238 186 226" stroke="#2B50D6" stroke-width="6"/>
<g stroke="#1E1B2E" stroke-width="5"><path d="M70 38H100V172H70Z" fill="#FFD447"/><path d="M100 38H130V172H100Z" fill="#F0B400"/><path d="M70 38V30H130V38" fill="#C9CDD6"/><path d="M70 30Q70 8 100 8Q130 8 130 30Z" fill="#FF6B5A"/><path d="M70 172H130L100 216Z" fill="#F6D3A8"/><path d="M100 172H130L100 216Z" fill="#E3B98A"/><path d="M89 200L111 200L100 216Z" fill="#1E1B2E"/></g>
<path d="M70 48H130M70 56H130" stroke="#1E1B2E" stroke-width="3"/><path d="M82 82V150" stroke="#fff" stroke-width="5" opacity=".7"/></svg>`;

const CODE_COLORS = ['#FFD447', '#FF8FA3', '#7FD8B9', '#9DB4FF'];
const CODE_ROT = [-4, 3, -2, 4];
export function codeTiles(code, animate) {
  return h('div', { class: 'code-tiles' + (animate ? ' anim' : ''), role: 'img', 'aria-label': 'Código ' + code.split('').join(' ') },
    code.split('').map((ch, i) => h('span', { class: 'code-tile', 'aria-hidden': 'true', style: { background: CODE_COLORS[i % 4], '--r': CODE_ROT[i % 4] + 'deg', '--i': i } }, ch)));
}

const CROWN = '<svg class="crown" aria-hidden="true" width="40" height="28" viewBox="0 0 40 28"><path d="M4 24L2 6l10 8L20 2l8 12 10-8-2 18Z" fill="#FFD447" stroke="#1E1B2E" stroke-width="3" stroke-linejoin="round"/></svg>';
// order: [{name, i, total}] já ordenado; colorOf(i) devolve a cor do jogador
export function podium(order, colorOf, who) {
  // empates partilham o lugar; se estão todos empatados não há pódio
  if (order.every((p) => p.total === order[0].total)) return null;
  const place = (p) => 1 + order.filter((q) => q.total > p.total).length;
  const slots = [[order[1], 2], [order[0], 1], [order[2], 3]].filter(([p]) => p).map(([p]) => [p, Math.min(3, place(p))]);
  return h('div', { class: 'podium' }, slots.map(([p, place]) =>
    h('div', { class: 'pod pod-' + place },
      place === 1 && h('span', { html: CROWN }),
      who ? avatar(who(p.i).face, who(p.i).bg, place === 1 ? 58 : 48) : h('span', { class: 'dot', style: { background: colorOf(p.i) } }, (p.name[0] || '?').toUpperCase()),
      h('b', { class: 'pod-name' }, p.name),
      h('div', { class: 'pod-step' }, place),
      h('small', null, p.total + (p.total === 1 ? ' ponto' : ' pontos')))));
}

export function confetti(root) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const cols = ['#FF6B5A', '#2B50D6', '#3CCB9B', '#FFD447', '#FF8FA3'];
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < 36; i++) {
    const it = h('i', { style: { left: Math.random() * 100 + '%', background: cols[i % cols.length], '--x': (Math.random() * 80 - 40) + 'px', '--rot': (Math.random() * 720 - 360) + 'deg', '--d': (2.4 + Math.random() * 1.6) + 's', '--w': Math.random() * 0.8 + 's' } });
    box.append(it);
  }
  root.append(box);
  setTimeout(() => box.remove(), 5000);
}

export function fmtTime(sec) {
  const s = Math.max(0, sec);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export const PLAYER_COLORS = ['#FFD447', '#9DC4FF', '#F2A6A6', '#B7E4B0', '#D9C2F0', '#FFC999', '#A8E1E0', '#F5B8D6', '#CFE08A', '#C8C3F5', '#F0D5A8', '#B5D0E8'];

// ---------------- avatares rabiscados ----------------
// face: inteiro (variações de cabeça, cabelo, olhos e boca); bg: cor de fundo.
export const FACES = 16;
export function faceFromName(name) {
  let x = 7; for (const ch of String(name)) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return x % FACES;
}
export function avatarSVG(face, bg, size = 44) {
  const f = ((face % FACES) + FACES) % FACES;
  const shape = f % 3, hair = Math.floor(f / 3) % 4, eyes = Math.floor(f / 2) % 3, mouth = (f + hair) % 3;
  const ink = '#1E1B2E';
  const head = shape === 0 ? `<circle cx="42" cy="44" r="34" fill="${bg}" stroke="${ink}" stroke-width="5"/>`
    : shape === 1 ? `<rect x="9" y="11" width="66" height="66" rx="22" fill="${bg}" stroke="${ink}" stroke-width="5"/>`
    : `<path d="M14 46 C10 20 30 8 46 10 C66 12 78 28 74 50 C71 70 56 80 40 78 C22 76 16 62 14 46Z" fill="${bg}" stroke="${ink}" stroke-width="5"/>`;
  const hairs = [
    '',
    `<path d="M20 24 l6 -12 l6 10 l6 -12 l6 12 l6 -10 l6 12" fill="none" stroke="${ink}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`,
    `<path d="M16 34 Q22 8 52 12 Q70 16 70 30 Q52 20 34 30 Z" fill="${ink}"/>`,
    `<circle cx="42" cy="10" r="8" fill="${ink}"/><path d="M20 30 Q42 10 64 30" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`
  ][hair];
  const eye = [
    `<circle cx="31" cy="44" r="4.5" fill="${ink}"/><circle cx="53" cy="44" r="4.5" fill="${ink}"/>`,
    `<path d="M25 45 q6 -7 12 0 M47 45 q6 -7 12 0" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>`,
    `<rect x="22" y="37" width="17" height="13" rx="5" fill="#fff" stroke="${ink}" stroke-width="4"/><rect x="45" y="37" width="17" height="13" rx="5" fill="#fff" stroke="${ink}" stroke-width="4"/><path d="M39 43h6" stroke="${ink}" stroke-width="4"/><circle cx="31" cy="44" r="2.5" fill="${ink}"/><circle cx="53" cy="44" r="2.5" fill="${ink}"/>`
  ][eyes];
  const mth = [
    `<path d="M31 58 q11 11 22 0" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>`,
    `<ellipse cx="42" cy="61" rx="5" ry="6" fill="${ink}"/>`,
    `<path d="M32 60 q5 4 10 0 q5 -4 10 0" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>`
  ][mouth];
  return `<svg width="${size}" height="${size}" viewBox="0 0 84 84" aria-hidden="true">${head}${hairs}${eye}${mth}</svg>`;
}
export function avatar(face, bg, size = 44, extra = {}) {
  return h('span', { class: 'avatar', style: { width: size + 'px', height: size + 'px' }, html: avatarSVG(face, bg, size), ...extra });
}

// ---------------- relógio em anel ----------------
// Devolve { el, set(leftMs, totalMs) }. Nos últimos 10 s fica coral e pulsa.
export function timerRing(size = 58) {
  const r = 22, C = 2 * Math.PI * r;
  const el = h('span', { class: 'ring-timer', role: 'timer', style: { width: size + 'px', height: size + 'px' } });
  el.innerHTML = `<svg viewBox="0 0 54 54" width="${size}" height="${size}" aria-hidden="true"><circle cx="27" cy="27" r="${r}" fill="#fff" stroke="#1E1B2E" stroke-width="3"/><circle class="rt-arc" cx="27" cy="27" r="${r}" fill="none" stroke="#2B50D6" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0" transform="rotate(-90 27 27)"/></svg><b class="rt-num"></b>`;
  const arc = el.querySelector('.rt-arc'), num = el.querySelector('.rt-num');
  return {
    el,
    set(left, total) {
      const s = Math.max(0, Math.ceil(left / 1000));
      num.textContent = s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : s;
      num.classList.toggle('long', s >= 60);
      arc.setAttribute('stroke-dashoffset', String(C * (1 - Math.max(0, Math.min(1, left / total)))));
      el.classList.toggle('low', s <= 10);
      el.setAttribute('aria-label', `${s} segundos`);
      return s;
    }
  };
}

// Carimbo grande por cima do ecrã (ex.: «Pousa o lápis!»). Desaparece sozinho.
export function stampOverlay(root, text, cls = '') {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const el = h('div', { class: 'stamp-overlay ' + cls, 'aria-hidden': 'true' }, h('span', null, text));
  root.append(el);
  setTimeout(() => el.remove(), 1400);
}

// Escreve o texto letra a letra.
export function typewriter(el, text, ms = 55) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { el.textContent = text; return () => {}; }
  let i = 0; el.textContent = ''; el.classList.add('typing');
  const iv = setInterval(() => { i++; el.textContent = text.slice(0, i); if (i >= text.length) { clearInterval(iv); el.classList.remove('typing'); } }, ms);
  return () => { clearInterval(iv); el.textContent = text; el.classList.remove('typing'); };
}

// Conta de 0 até ao valor.
export function countUp(el, to, ms = 900, delay = 0) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !to) { el.textContent = to; return; }
  el.textContent = '0';
  setTimeout(() => {
    const t0 = performance.now();
    const f = (now) => { const k = Math.min(1, (now - t0) / ms); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }, delay);
}

// Zig-zag de "avaria" entre duas páginas da revelação.
export const BREAK_SVG = '<svg aria-hidden="true" width="74" height="30" viewBox="0 0 74 30"><path class="zz" d="M4 6 L16 26 L28 6 L40 26 L52 6 L64 22" fill="none" stroke="#FF6B5A" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/></svg>';
export const LINK_SVG = '<svg aria-hidden="true" width="20" height="22" viewBox="0 0 20 22"><path d="M10 0 V22" stroke="currentColor" stroke-width="3" stroke-dasharray="4 4"/></svg>';
