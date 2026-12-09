// Transição "caderno de argolas".
// A folha é cortada em tiras horizontais encadeadas; cada tira roda um pouco em relação à anterior,
// o que dá uma folha curva (enrolada). A curva nasce em baixo, sobe e passa por cima das argolas.
// Para trás (botão "Voltar"), o movimento é o inverso: a folha anterior cai de cima e assenta.
const N = 22;            // número de tiras
const CURL = 0.42;       // comprimento da curva (fração da altura)
const DUR = 3000;       // ms

let backHint = 0;
document.addEventListener('click', (e) => {
  if (e.target.closest?.('.back, [data-back]')) backHint = Date.now();
}, true);
export const wantsBack = () => Date.now() - backHint < 1500;

const mk = (cls) => { const d = document.createElement('div'); d.className = cls; return d; };

function snap(src, W, H) {
  const c = src.cloneNode(true);
  const a = src.querySelectorAll('canvas'), b = c.querySelectorAll('canvas');
  a.forEach((cv, i) => { try { b[i].width = cv.width; b[i].height = cv.height; b[i].getContext('2d').drawImage(cv, 0, 0); } catch { /* */ } });
  c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  c.querySelectorAll('button, input, a').forEach((n) => { n.tabIndex = -1; });
  c.classList.add('flip-snap');
  c.style.width = W + 'px'; c.style.height = H + 'px';
  return c;
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function curl(root, src, srcTop, underEl, W, H) {
  const layer = mk('flip-layer');
  layer.setAttribute('aria-hidden', 'true');
  layer.dataset.src = src.classList.contains('pass') ? 'pass' : src.classList.contains('reveal') ? 'ink' : 'paper';
  if (underEl) { const under = mk('flip-under'); under.append(snap(underEl, W, H)); layer.append(under); }
  const shade = mk('flip-shade');
  layer.append(shade);

  const h = Math.ceil(H / N);
  const strips = [];
  let parent = layer;
  for (let i = 0; i < N; i++) {
    const s = mk('flip-strip');
    s.style.top = (i === 0 ? 0 : h) + 'px';
    s.style.height = (h + 1) + 'px';
    const front = mk('flip-face');
    const page = snap(src, W, H);
    page.style.transform = `translateY(${-i * h}px)`;
    const fdim = mk('flip-dim');
    front.append(page, fdim);
    const rear = mk('flip-face flip-rear');
    const rdim = mk('flip-dim');
    rear.append(rdim);
    if (i === N - 1) { front.classList.add('flip-edge'); rear.classList.add('flip-edge'); }
    s.append(front, rear);
    parent.append(s);
    parent = s;
    strips.push({ s, fdim, rdim, page });
  }
  root.append(layer);
  if (srcTop) strips.forEach((x) => { x.page.scrollTop = srcTop; });

  // A rotação acumulada ao longo da folha sobe de 0 a 180° dentro da curva; cada tira roda a diferença.
  const frame = (p) => {
    const f = 1 - p * (1 + CURL);           // onde começa a curva (0 = topo, 1 = base)
    const R = (y) => 180 * clamp01((y - f) / CURL);
    let acc = 0;
    for (let i = 0; i < N; i++) {
      const total = R((i + 1) / N);
      const x = strips[i];
      x.s.style.transform = `rotateX(${(total - acc).toFixed(2)}deg)`;
      acc = total;
      // sombreado de cilindro: mais escuro quando a folha está de lado para nós (gradiente dentro da tira, sem degraus)
      const a0 = Math.sin((R(i / N) * Math.PI) / 180), a1 = Math.sin((total * Math.PI) / 180);
      x.fdim.style.background = `linear-gradient(rgba(30,27,46,${(a0 * 0.38).toFixed(3)}), rgba(30,27,46,${(a1 * 0.38).toFixed(3)}))`;
      x.rdim.style.background = `linear-gradient(rgba(30,27,46,${(a1 * 0.42).toFixed(3)}), rgba(30,27,46,${(a0 * 0.42).toFixed(3)}))`;
    }
    // sombra que a curva projeta na página de baixo, logo abaixo da dobra
    shade.style.opacity = Math.min(1, Math.sin(p * Math.PI) * 1.6).toFixed(3);
    const edge = Math.max(0, f) * 100;
    shade.style.background = `linear-gradient(to bottom, rgba(30,27,46,${f > 0 ? 0 : 0.25}) 0%, rgba(30,27,46,0) ${Math.max(0, edge - 0.5)}%, rgba(30,27,46,.42) ${edge}%, rgba(30,27,46,.12) ${edge + 4}%, rgba(30,27,46,0) ${edge + 12}%)`;
  };

  return { frame, layer };
}

export function flipTo(root, swap, opts = {}) {
  const old = root.querySelector(':scope > main');
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // não mostrar a folha antiga depois de escolher a palavra (é secreta)
  if (!old || reduce || old.querySelector('.opts-col')) return swap();
  const back = !!opts.back;
  // a tira das argolas é de #app e mudaria de cor logo no início: mantém a cor da folha antiga até quase ao fim
  root.dataset.ringFrom = old.classList.contains('pass') ? 'blue' : old.classList.contains('reveal') ? 'ink' : 'paper';
  const ringFree = () => { delete root.dataset.ringFrom; };
  const W = root.clientWidth, H = root.clientHeight;
  const oldTop = old.scrollTop;
  const res = swap();
  const cur = root.querySelector(':scope > main');
  const src = back ? cur : old;
  if (!src) return res;
  const srcTop = back ? (cur.scrollTop || 0) : oldTop;

  const { frame, layer } = curl(root, src, srcTop, back ? old : null, W, H);

  let t0 = null;
  let raf = 0;
  const step = (now) => {
    if (t0 == null) t0 = now;
    const t = clamp01((now - t0) / DUR);
    const e = ease(t);
    const p = back ? 1 - e : e;
    frame(p);
    if (t > 0.92) ringFree();
    if (t < 1) raf = requestAnimationFrame(step);
    else { layer.remove(); ringFree(); }
  };
  if (typeof window.__flipP === 'number') { frame(window.__flipP); return res; } // só para testes visuais
  frame(back ? 1 : 0);
  raf = requestAnimationFrame(step);
  setTimeout(() => { cancelAnimationFrame(raf); layer.remove(); ringFree(); }, DUR + 600);
  return res;
}

/** Viragem controlada pelo dedo: a folha atual enrola-se à medida que se segura, a mostrar a seguinte por baixo. */
export function scrubCurl(root, nextEl) {
  const old = root.querySelector(':scope > main');
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!old || reduce) return null;
  const W = root.clientWidth, H = root.clientHeight;
  const { frame, layer } = curl(root, old, old.scrollTop || 0, nextEl, W, H);
  frame(0);
  root.dataset.ringFrom = old.classList.contains('pass') ? 'blue' : 'paper';
  const free = () => { delete root.dataset.ringFrom; };
  let cur = 0, raf = 0;
  const tween = (to, ms, done) => {
    cancelAnimationFrame(raf);
    const from = cur, t0 = performance.now();
    const st = (now) => {
      const t = clamp01((now - t0) / ms);
      cur = from + (to - from) * t; frame(cur);
      if (cur > 0.85) free();
      if (t < 1) raf = requestAnimationFrame(st); else done?.();
    };
    raf = requestAnimationFrame(st);
  };
  return {
    set(p) { cancelAnimationFrame(raf); cur = clamp01(p); frame(cur); if (cur > 0.85) free(); },
    /** larga sem completar: a folha volta a descer */
    cancel() { tween(0, 260 + 300 * cur, () => { layer.remove(); free(); }); },
    /** completa: depois de o ecrã real estar por baixo, termina a viragem e remove a camada */
    finish(ms = 350) { tween(1, ms, () => { layer.remove(); free(); }); },
    layer,
  };
}
