// Desenho: traços guardados com coordenadas normalizadas.
//   x vai de 0 a 1 (largura); y vai de 0 a `aspect` (altura = aspect × largura).
//   Larguras de traço também são frações da largura, por isso o desenho
//   fica igual em qualquer ecrã e pode ser reproduzido traço a traço.
//
// drawing = { aspect, strokes: [{ c: '#cor', w: 0.01, e: false, p: [[x, y], ...] }] }

export const COLORS = [
  ['#1E1B2E', 'Preto'], ['#6B6880', 'Cinzento'], ['#FFFFFF', 'Branco'], ['#D62828', 'Vermelho'],
  ['#D9480F', 'Laranja'], ['#E0A800', 'Amarelo'], ['#2F7A3E', 'Verde'], ['#2B50D6', 'Azul'],
  ['#7B3FBF', 'Roxo'], ['#C2185B', 'Rosa'], ['#8B5A2B', 'Castanho']
];

export const WIDTHS = { pen: [0.009, 0.022], eraser: [0.04, 0.09] };

const MAX_POINTS = 9000; // limite por desenho (mantém o tamanho guardado baixo)
const MIN_DIST = 0.0015; // ignora pontos quase iguais

export function pointCount(drawing) {
  return drawing.strokes.reduce((n, s) => n + s.p.length, 0);
}

function drawSegment(ctx, s, a, b, W) {
  ctx.globalCompositeOperation = s.e ? 'destination-out' : 'source-over';
  ctx.strokeStyle = s.e ? '#000' : s.c;
  ctx.lineWidth = s.w * W;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(a[0] * W, a[1] * W);
  ctx.lineTo(b[0] * W + (a === b ? 0.01 : 0), b[1] * W);
  ctx.stroke();
}

/** Desenha os primeiros `limit` pontos de todos os traços (Infinity = todos). */
export function paintStrokes(ctx, strokes, W, limit = Infinity) {
  let used = 0;
  for (const s of strokes) {
    if (used >= limit) break;
    const take = Math.min(s.p.length, limit - used);
    used += take;
    if (take === 1) { drawSegment(ctx, s, s.p[0], s.p[0], W); continue; }
    ctx.globalCompositeOperation = s.e ? 'destination-out' : 'source-over';
    ctx.strokeStyle = s.e ? '#000' : s.c;
    ctx.lineWidth = s.w * W;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s.p[0][0] * W, s.p[0][1] * W);
    for (let i = 1; i < take; i++) ctx.lineTo(s.p[i][0] * W, s.p[i][1] * W);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** Ajusta o canvas à largura CSS dada (com DPR) e devolve o contexto já em px CSS. */
export function sizeCanvas(canvas, cssW, cssH) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.max(1, Math.round(cssW * dpr));
  canvas.height = Math.max(1, Math.round(cssH * dpr));
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  return ctx;
}

/** Desenha um desenho completo num canvas (transparente; o fundo branco é CSS). */
export function renderDrawing(canvas, drawing, cssW, limit = Infinity) {
  const ctx = sizeCanvas(canvas, cssW, cssW * drawing.aspect);
  paintStrokes(ctx, drawing.strokes, cssW, limit);
}

/** Reprodução animada. Devolve uma função que a cancela. */
export function replayDrawing(canvas, drawing, cssW, { onDone } = {}) {
  const total = pointCount(drawing);
  let raf = 0;
  let cancelled = false;
  const t0 = performance.now();
  // Duração mínima de 1,6 s para se ver sempre a animação, mesmo em desenhos rápidos; máximo 4,5 s.
  const dur = Math.max(1600, Math.min(4500, 1200 + total * 6));
  const frame = (now) => {
    if (cancelled) return;
    const k = Math.min(1, (now - t0) / dur);
    renderDrawing(canvas, drawing, cssW, Math.ceil(total * k));
    if (k < 1) raf = requestAnimationFrame(frame);
    else onDone?.();
  };
  if (total === 0) { renderDrawing(canvas, drawing, cssW); onDone?.(); return () => {}; }
  raf = requestAnimationFrame(frame);
  return () => { cancelled = true; cancelAnimationFrame(raf); };
}

/** Altura do desenho (relação altura/largura) que cabe bem neste telemóvel em modo ecrã completo. */
export function chooseAspect() {
  const w = Math.min(window.innerWidth, 480);
  const a = (window.innerHeight - 175) / w;
  return Math.round(Math.max(1.1, Math.min(1.75, a)) * 100) / 100;
}

/** Área de desenho com toque/caneta. */
export class DrawingPad {
  constructor(box, { drawing, onChange, adapt = false }) {
    this.box = box;
    this.adapt = adapt; // folha em branco: a proporção acompanha o espaço disponível
    this.drawing = drawing;
    this.onChange = onChange;
    this.color = COLORS[0][0];
    this.eraser = false;
    this.wide = false;
    this.cur = null;
    this.pointer = null;

    this.frame = document.createElement('div');
    this.frame.className = 'pad-frame';
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-label', 'Área de desenho');
    this.frame.appendChild(this.canvas);
    box.appendChild(this.frame);

    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => this.down(e));
    c.addEventListener('pointermove', (e) => this.move(e));
    c.addEventListener('pointerup', (e) => this.up(e));
    c.addEventListener('pointercancel', (e) => this.up(e));
    c.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(box);
    this.fit();
  }

  destroy() { this.ro.disconnect(); this.frame.remove(); }

  fit() {
    const bw = this.box.clientWidth;
    const bh = this.box.clientHeight;
    if (!bw || !bh) return;
    if (this.adapt && !this.drawing.strokes.length) this.drawing.aspect = Math.round(Math.max(0.9, Math.min(1.8, bh / bw)) * 100) / 100;
    const a = this.drawing.aspect;
    const w = Math.floor(Math.min(bw, bh / a));
    const h = Math.floor(w * a);
    this.cssW = w;
    this.frame.style.width = w + 'px';
    this.frame.style.height = h + 'px';
    this.ctx = sizeCanvas(this.canvas, w, h);
    paintStrokes(this.ctx, this.drawing.strokes, w);
  }

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = ((e.clientY - r.top) / r.height) * this.drawing.aspect;
    return [Math.round(Math.max(0, Math.min(1, x)) * 10000) / 10000, Math.round(Math.max(0, Math.min(this.drawing.aspect, y)) * 10000) / 10000];
  }

  down(e) {
    if (this.pointer !== null) return; // ignora um segundo dedo
    if (pointCount(this.drawing) >= MAX_POINTS) return;
    this.pointer = e.pointerId;
    try { this.canvas.setPointerCapture(e.pointerId); } catch {}
    const [lo, hi] = this.eraser ? WIDTHS.eraser : WIDTHS.pen;
    this.cur = { c: this.color, w: this.wide ? hi : lo, e: this.eraser, p: [this.pos(e)] };
    this.drawing.strokes.push(this.cur);
    drawSegment(this.ctx, this.cur, this.cur.p[0], this.cur.p[0], this.cssW);
    e.preventDefault();
  }

  move(e) {
    if (e.pointerId !== this.pointer || !this.cur) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) {
      if (pointCount(this.drawing) >= MAX_POINTS) break;
      const p = this.pos(ev);
      const last = this.cur.p[this.cur.p.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < MIN_DIST) continue;
      this.cur.p.push(p);
      drawSegment(this.ctx, this.cur, last, p, this.cssW);
    }
    e.preventDefault();
  }

  up(e) {
    if (e.pointerId !== this.pointer) return;
    this.pointer = null;
    this.cur = null;
    this.onChange?.(this.drawing);
  }

  setColor(c) { this.color = c; this.eraser = false; }
  setEraser(on) { this.eraser = on; }
  setWide(w) { this.wide = w; }

  undo() {
    if (!this.drawing.strokes.length) return false;
    this.drawing.strokes.pop();
    this.fit();
    this.onChange?.(this.drawing);
    return true;
  }

  clear() {
    this.drawing.strokes = [];
    this.fit();
    this.onChange?.(this.drawing);
  }
}
