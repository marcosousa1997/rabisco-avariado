// Revelação teatral: páginas do livro em cadeia, marcas de "avaria" e carimbo final.
// Usado pelo modo à mesa e pelo online.
import { h, typewriter, BREAK_SVG, LINK_SVG, confetti } from '../ui.js';
import { renderDrawing, replayDrawing } from '../draw.js';
import { pairHit, pairKey } from '../engine.js';
import { play, buzz } from '../sfx.js';
import { moment } from '../moment.js';
import { zoomDrawing } from '../zoom.js';

const seen = new Set();
/** true só da primeira vez que esta chave aparece (as animações não se repetem quando o ecrã se redesenha). */
export function firstTime(key) { if (seen.has(key)) return false; seen.add(key); return true; }

/**
 * opts: { book, shown, name(i), judge, competitive, onPair(key, auto, hit) | null, catEl, animKey }
 * Devolve { list, cancels, fresh }.
 */
export function stagePages(o) {
  const { book, shown } = o;
  const pages = book.pages;
  const cancels = [];
  const fresh = firstTime(`${o.animKey}:${shown}`);
  const items = [];
  pages.slice(0, shown).forEach((pg, i) => {
    const latest = i === shown - 1 && i > 0;
    const anim = latest && fresh;
    if (i > 0) {
      const broke = pg.type === 'guess' && i >= 2 && !pairHit(book, i, o.judge).hit;
      items.push(h('li', { class: 'link' + (broke ? ' broke' : '') + (anim ? ' anim' : ''), 'aria-hidden': broke ? null : 'true', style: anim && broke ? { '--wait': Math.min(2.4, 0.4 + (pg.text || '').length * 0.055) + 's' } : null },
        broke ? [h('span', { html: BREAK_SVG }), h('span', { class: 'hand' }, 'avaria aqui!')] : h('span', { html: LINK_SVG })));
    }
    const who = o.name(pg.by) + (pg.auto ? ' (ausente)' : '');
    const label = pg.type === 'word' ? `${who} escolheu` : pg.type === 'draw' ? `${who} desenhou` : `${who} adivinhou`;
    const li = h('li', { class: `page page-${pg.type}` + (latest ? ' latest' : '') + (anim ? ' anim' : ''), style: { '--r': [-1.2, 0.9, -0.6, 1.1][i % 4] + 'deg' } },
      h('span', { class: 'page-label' }, label));
    if (pg.type === 'draw') {
      if (!pg.drawing.strokes.length) li.append(h('p', { class: 'empty' }, '(sem desenho)'));
      else {
        const canvas = h('canvas', { role: 'img', 'aria-label': `Desenho de ${o.name(pg.by)}` });
        const frame = h('div', { class: 'pad-frame reveal-frame' }, canvas);
        li.append(frame);
        frame.addEventListener('click', () => zoomDrawing(pg.drawing, label, frame));
        requestAnimationFrame(() => {
          const maxH = Math.min(320, (li.closest('.pages')?.clientHeight || 520) - 60);
          const w = Math.max(140, Math.min(li.clientWidth - 28, 330, maxH / pg.drawing.aspect)) || 280;
          frame.style.width = w + 'px'; frame.style.height = Math.round(w * pg.drawing.aspect) + 'px';
          if (anim) cancels.push(replayDrawing(canvas, pg.drawing, w));
          else renderDrawing(canvas, pg.drawing, w);
        });
      }
    } else {
      const t = h('p', { class: 'hand page-text' });
      li.append(pg.text ? t : h('p', { class: 'empty' }, '(sem palpite)'));
      if (pg.text) { if (anim && pg.type === 'guess') cancels.push(typewriter(t, pg.text)); else t.textContent = pg.text; }
      if (pg.type === 'word' && o.showHint && pg.hint) li.append(h('span', { class: 'page-cat' }, pg.hint));
      if (pg.type === 'word' && o.catEl) li.append(o.catEl);
      if (o.competitive && pg.type === 'guess' && i >= 2) {
        const { auto, hit } = pairHit(book, i, o.judge);
        const key = pairKey(book, i);
        li.append(o.onPair
          ? h('div', { class: 'seg seg-sm', role: 'radiogroup', 'aria-label': 'Este palpite conta como certo?' },
              h('button', { type: 'button', role: 'radio', 'aria-checked': String(hit), class: hit ? 'on' : '', onClick: () => { if (!hit) o.onPair(key, auto, hit); } }, 'Certo'),
              h('button', { type: 'button', role: 'radio', 'aria-checked': String(!hit), class: !hit ? 'on' : '', onClick: () => { if (hit) o.onPair(key, auto, hit); } }, 'Errado'))
          : h('p', { class: 'sumline' }, hit ? 'Contou como certo' : 'Não contou'));
      }
    }
    items.push(li);
  });
  if (fresh && shown > 1) play(pages[shown - 1].type === 'draw' ? 'flip' : 'pop');
  return { list: h('ol', { class: 'pages stage' }, items), cancels, fresh };
}

/** Carimbo final do livro. */
export function verdictStamp({ hit, overridden, from, to, animKey, root }) {
  const fresh = firstTime(`${animKey}:verdict`);
  const el = h('div', { class: 'vstamp ' + (hit ? 'hit' : 'miss') + (fresh ? ' anim' : '') },
    h('span', { class: 'vs-word hand' }, hit ? 'CERTO!' : 'AVARIOU!'),
    hit
      ? h('p', { class: 'vs-sub' }, overridden ? 'O grupo aceitou: chegou à palavra!' : 'A palavra chegou inteira ao fim.')
      : h('div', { class: 'vs-chain', 'aria-label': `De ${from} para ${to || 'nada'}` },
          h('em', { class: 'vc-from' }, from), h('span', { class: 'vc-arrow', html: BREAK_SVG, 'aria-hidden': 'true' }),
          h('em', { class: 'vc-to' + (to ? '' : ' none') }, to || 'nada')));
  if (fresh) {
    setTimeout(() => {
      moment({
        img: hit ? 'acertou' : 'avariou',
        title: hit ? 'ACERTOU!' : 'AVARIOU!',
        sub: hit ? `«${to}» chegou inteira ao fim.` : `Começou em «${from}» e acabou em «${to || 'nada'}».`,
        tone: hit ? 'hit' : 'miss', sound: hit ? 'hit' : 'miss', ms: hit ? 3200 : 3600
      }).then(() => {
        play('stamp'); buzz(40);
        const app = document.getElementById('app');
        app?.classList.add('shake'); setTimeout(() => app?.classList.remove('shake'), 450);
        if (hit && root) confetti(root);
      });
    }, 1300 + Math.min(1800, (to || '').length * 55)); // só depois de a última página cair e o palpite acabar de se escrever
  }
  return el;
}
