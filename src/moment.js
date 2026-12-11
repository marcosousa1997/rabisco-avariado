import { h } from './ui.js';
import { artImg } from './art.js';
import { play, buzz } from './sfx.js';

const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Momento em ecrã inteiro. o = { img, title, sub, tone: 'hit'|'miss'|'time', ms, sound }.
 * Fecha sozinho ao fim de o.ms ou com um toque. Devolve uma Promise que resolve ao fechar.
 */
export function moment(o) {
  return new Promise((resolve) => {
    const card = h('div', { class: 'mo-card mo-' + o.tone },
      artImg(o.img, 'mo-art'),
      h('div', { class: 'mo-title hand' }, o.title),
      o.sub && h('div', { class: 'mo-sub' }, o.sub));
    const el = h('div', { class: 'moment', role: 'status', 'aria-live': 'assertive' }, card);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      el.classList.add('out');
      setTimeout(() => { el.remove(); resolve(); }, reduce() ? 0 : 220);
    };
    el.addEventListener('click', close);
    document.body.append(el);
    if (o.sound) play(o.sound);
    buzz(o.tone === 'miss' ? [60, 40, 60] : 40);
    setTimeout(close, o.ms ?? 3200);
  });
}
