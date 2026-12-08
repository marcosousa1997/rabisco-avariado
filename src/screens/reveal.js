import { S } from '../state.js';
import { h } from '../ui.js';
import { revealNext, nextBook, setVote, toggleJudge } from '../game.js';
import { renderDrawing, replayDrawing } from '../draw.js';
import { finalHit, pairHit, finalKey, pairKey, catKey } from '../engine.js';
import { catRow } from './catcheck.js';
import { shareBook } from '../share.js';
import { keepAwake } from '../wake.js';

export function reveal(root) {
  const g = S.game;
  keepAwake(true);
  const n = g.players.length;
  const bi = g.reveal.book;
  const book = g.round.books[bi];
  const shown = g.reveal.shown;
  const pages = book.pages;
  const all = shown >= pages.length;
  const owner = g.players[book.owner];
  const cancels = [];

  const label = (pg) => (pg.type === 'word' ? `Palavra secreta de ${g.players[pg.by]}` : pg.type === 'draw' ? `${g.players[pg.by]} desenhou` : `${g.players[pg.by]} adivinhou`);

  const list = h('ol', { class: 'pages' },
    pages.slice(0, shown).map((pg, i) => {
      const latest = i === shown - 1;
      const li = h('li', { class: 'page' + (pg.type === 'word' ? ' is-word' : '') + (latest && i > 0 ? ' latest' : '') }, h('span', { class: 'page-label' }, label(pg)));
      if (pg.type === 'draw') {
        if (!pg.drawing.strokes.length) li.append(h('p', { class: 'empty' }, '(sem desenho)'));
        else {
          const canvas = h('canvas', { role: 'img', 'aria-label': `Desenho de ${g.players[pg.by]}` });
          const frame = h('div', { class: 'pad-frame reveal-frame' }, canvas);
          li.append(frame);
          requestAnimationFrame(() => {
            const maxH = (li.closest('.pages')?.clientHeight || 520) - 70;
            const w = Math.max(140, Math.min(li.clientWidth - 28, 340, maxH / pg.drawing.aspect)) || 300;
            frame.style.width = w + 'px'; frame.style.height = Math.round(w * pg.drawing.aspect) + 'px';
            if (latest) cancels.push(replayDrawing(canvas, pg.drawing, w));
            else renderDrawing(canvas, pg.drawing, w);
          });
        }
      } else {
        li.append(pg.text ? h('p', { class: 'hand page-text' }, pg.text) : h('p', { class: 'empty' }, '(sem palpite)'));
        if (pg.type === 'word') li.append(catRow(book, g.judge, true, () => toggleJudge(catKey(book), true)) || '');
        // Competitivo: o grupo decide se este palpite contou como certo
        if (g.settings.scoring === 'competitivo' && pg.type === 'guess' && i >= 2) {
          const { auto, hit } = pairHit(book, i, g.judge);
          const key = pairKey(book, i);
          li.append(h('div', { class: 'seg seg-sm', role: 'radiogroup', 'aria-label': 'Este palpite conta como certo?' },
            h('button', { type: 'button', role: 'radio', 'aria-checked': String(hit), class: hit ? 'on' : '', onClick: () => { if (!hit) toggleJudge(key, auto); } }, 'Certo'),
            h('button', { type: 'button', role: 'radio', 'aria-checked': String(!hit), class: !hit ? 'on' : '', onClick: () => { if (hit) toggleJudge(key, auto); } }, 'Errado')));
        }
      }
      return li;
    })
  );

  let footer;
  if (!all) {
    footer = h('button', { class: 'btn', onClick: revealNext }, `Mostrar seguinte (${pages.length - shown})`);
  } else {
    const last = pages[pages.length - 1];
    const { auto: autoHit, hit } = finalHit(book, g.judge);
    const overridden = hit !== autoHit;
    const v = g.votes[book.owner] || { drawing: null, guess: null };
    const authors = (type) => [...new Set(pages.filter((p) => p.type === type && !(p.type === 'draw' && !p.drawing.strokes.length) && !(p.type === 'guess' && !p.text)).map((p) => p.by))];
    const voteRow = (title, kind, type) => {
      const a = authors(type);
      if (!a.length) return null;
      return h('div', { class: 'vote' }, h('span', { class: 'label' }, title),
        h('div', { class: 'chips' }, a.map((p) => h('button', { type: 'button', class: 'chip' + (v[kind] === p ? ' on' : ''), 'aria-pressed': String(v[kind] === p), onClick: () => setVote(book.owner, kind, p) }, g.players[p]))));
    };
    const shareBtn = h('button', { class: 'btn btn-ghost', onClick: async () => { shareBtn.disabled = true; try { await shareBook(book, g.players); } finally { shareBtn.disabled = false; } } }, 'Partilhar imagem');
    const lastBook = bi + 1 >= g.round.books.length;
    footer = h('div', { class: 'verdict' },
      h('p', { class: 'result ' + (hit ? 'hit' : 'miss') },
        hit ? (overridden ? 'Aceite pelo grupo: chegou à palavra!' : 'Chegou à palavra certa!') : `A palavra mudou de “${pages[0].text}” para “${last.text || '…'}”.`),
      last.text && h('button', { class: 'btn btn-text', onClick: () => toggleJudge(finalKey(book), autoHit) },
        hit ? 'Afinal não conta' : 'Aceitar como certo (o grupo concorda)'),
      g.settings.scoring === 'amigavel' && h('div', { class: 'votes' },
        voteRow(`Desenho preferido de ${owner}`, 'drawing', 'draw'),
        voteRow(`Palpite mais divertido para ${owner}`, 'guess', 'guess')),
      h('div', { class: 'row' }, shareBtn, h('button', { class: 'btn', onClick: nextBook }, lastBook ? (g.settings.scoring === 'off' ? 'Terminar' : 'Ver pontos') : 'Próximo livro'))
    );
  }

  root.replaceChildren(
    h('main', { class: 'screen reveal' },
      h('div', { class: 'topbar' }, h('span', null, `Livro ${bi + 1} de ${n}`), h('span', null, `Ronda ${g.roundNo} de ${g.settings.rounds}`)),
      h('h1', { class: 'title sm' }, `A palavra de ${owner}`),
      list,
      footer
    )
  );
  list.scrollTo?.({ top: list.scrollHeight });
  requestAnimationFrame(() => list.querySelector('.latest')?.scrollIntoView({ block: 'nearest' }));
  return () => cancels.forEach((f) => f());
}
