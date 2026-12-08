// Pequenos auxiliares de interface. Texto do utilizador entra sempre como nó de texto (seguro).

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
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

export const PENCIL_SVG = `<svg width="150" height="132" viewBox="0 0 170 150" aria-hidden="true" fill="none" stroke="#1E1B2E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
<path d="M14 120 C 40 96, 52 132, 78 112 S 120 96, 150 124" stroke="#2B50D6" stroke-width="4"/>
<g transform="rotate(-38 92 64)"><rect x="40" y="52" width="92" height="26" rx="4" fill="#FFD447"/><rect x="132" y="52" width="18" height="26" rx="3" fill="#F28C8C"/><line x1="128" y1="52" x2="128" y2="78"/><path d="M40 52 L22 65 L40 78 Z" fill="#F3D9B1"/><path d="M16 58 L10 54 M14 70 L7 72 M20 50 L18 43"/><circle cx="70" cy="62" r="2.5" fill="#1E1B2E"/><circle cx="86" cy="62" r="2.5" fill="#1E1B2E"/><path d="M72 71 Q 78 67 84 71"/></g></svg>`;

export function fmtTime(sec) {
  const s = Math.max(0, sec);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export const PLAYER_COLORS = ['#FFD447', '#9DC4FF', '#F2A6A6', '#B7E4B0', '#D9C2F0', '#FFC999', '#A8E1E0', '#F5B8D6', '#CFE08A', '#C8C3F5', '#F0D5A8', '#B5D0E8'];
