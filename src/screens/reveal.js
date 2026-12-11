import { S } from '../state.js';
import { h } from '../ui.js';
import { stagePages, verdictStamp } from './stage.js';
import { revealNext, nextBook, setVote, toggleJudge } from '../game.js';
import { finalHit, finalKey, catKey } from '../engine.js';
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
  const animKey = `L:${g.roundNo}:${bi}:${g.players.join('|')}`;
  const { list, cancels: c1 } = stagePages({
    book, shown, judge: g.judge, animKey, showHint: !!g.settings.hint,
    name: (i) => g.players[i],
    competitive: g.settings.scoring === 'competitivo',
    onPair: (key, auto) => toggleJudge(key, auto),
    catEl: catRow(book, g.judge, true, () => toggleJudge(catKey(book), true))
  });
  cancels.push(...c1);

  let footer;
  if (!all) {
    footer = h('button', { class: 'btn', onClick: revealNext }, 'Mostrar seguinte ', h('span', { class: 'count' }, pages.length - shown));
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
      verdictStamp({ hit, overridden, from: pages[0].text, to: last.text, animKey, root }),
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
      h('h1', { class: 'title sm' }, `O livro de ${owner}`),
      list,
      footer
    )
  );
  list.scrollTo?.({ top: list.scrollHeight });
  // até ao fundo pela altura real: scrollIntoView contava com a página ainda a meio da queda e deixava-a cortada
  const toLatest = () => { list.scrollTop = list.scrollHeight; };
  requestAnimationFrame(toLatest); setTimeout(toLatest, 400); setTimeout(toLatest, 1200);
  return () => cancels.forEach((f) => f());
}
