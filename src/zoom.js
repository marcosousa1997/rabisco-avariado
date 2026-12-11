import { h } from './ui.js';
import { renderDrawing, replayDrawing } from './draw.js';
import { play } from './sfx.js';

const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function zoomDrawing(drawing, label, srcEl) {
  const maxW = Math.min(window.innerWidth - 32, 440);
  const w = Math.floor(Math.min(maxW, (window.innerHeight - 190) / drawing.aspect));
  const canvas = h('canvas', { role: 'img', 'aria-label': label });
  const frame = h('div', { class: 'pad-frame zoom-frame', style: { width: w + 'px', height: Math.round(w * drawing.aspect) + 'px' } }, canvas);
  let stop = null;
  const close = () => { stop?.(); el.classList.add('out'); setTimeout(() => el.remove(), reduce() ? 0 : 200); };
  const replay = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onClick: () => { stop?.(); stop = replayDrawing(canvas, drawing, w); play('pop'); } }, 'Ver a desenhar');
  const inner = h('div', { class: 'zoom-in', onClick: (e) => e.stopPropagation() },
    h('span', { class: 'zoom-label' }, label), frame,
    h('div', { class: 'row' }, replay, h('button', { type: 'button', class: 'btn btn-sm', onClick: close }, 'Fechar')));
  const el = h('div', { class: 'zoom', role: 'dialog', 'aria-label': label, onClick: close }, inner);
  document.body.append(el);
  renderDrawing(canvas, drawing, w);
  if (srcEl && !reduce()) {
    const a = srcEl.getBoundingClientRect(), b = frame.getBoundingClientRect();
    // nunca esperar só por .finished: num separador escondido pode não resolver
    try {
      frame.animate([
        { transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})` },
        { transformOrigin: '0 0', transform: 'none' }
      ], { duration: 320, easing: 'cubic-bezier(.2, 1.2, .4, 1)' });
    } catch { /* sem animação */ }
  }
}
