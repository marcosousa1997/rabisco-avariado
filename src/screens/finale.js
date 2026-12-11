// Peças partilhadas pelo fim de ronda e pelo fim de jogo (modo à mesa e online).
import { h, avatar, podium, confetti, countUp } from '../ui.js';
import { groupDetail } from '../engine.js';
import { play, buzz } from '../sfx.js';
import { artImg } from '../art.js';

const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Cartões de pontos de uma ronda, com a origem de cada ponto.
 * people: [{ name, i, face, bg }]; detail[i] = lista do scoreDetail; totals[i] = total do jogo.
 */
export function pointCards(people, detail, totals, animate = true) {
  const order = people.map((p) => ({ ...p, pts: (detail[p.i] || []).reduce((t, r) => t + r.pts, 0), total: totals[p.i] || 0 }))
    .sort((a, b) => b.total - a.total || b.pts - a.pts || a.i - b.i);
  const top = order[0]?.total ?? 0;
  const list = h('ol', { class: 'pcards' }, order.map((p, k) => {
    const groups = groupDetail(detail[p.i] || []);
    const totEl = h('b', { class: 'pc-total' });
    const li = h('li', { class: 'pcard' + (p.total === top && top > 0 ? ' lead' : ''), style: { '--d': k * 120 + 'ms', '--r': (k % 2 ? 0.6 : -0.6) + 'deg' } },
      h('div', { class: 'pc-head' },
        h('span', { class: 'pos' }, 1 + order.filter((q) => q.total > p.total).length),
        avatar(p.face, p.bg, 40),
        h('span', { class: 'rname' }, p.name),
        p.pts ? h('span', { class: 'pc-plus' }, `+${p.pts}`) : null,
        totEl),
      groups.length
        ? h('div', { class: 'pc-why' }, groups.map((g) => h('span', { class: 'why why-' + g.kind }, `${g.label} +${g.pts}`)))
        : h('div', { class: 'pc-why' }, h('span', { class: 'why why-none' }, 'nenhum ponto nesta ronda')));
    if (animate) countUp(totEl, p.total, 900, 400 + k * 120); else totEl.textContent = p.total;
    return li;
  }));
  if (animate && !reduce() && order.some((p) => p.pts)) setTimeout(() => play('coin'), 450);
  if (!animate) list.classList.add('still');
  return list;
}

/**
 * Prémios da noite. stats = awardStats/mergeAwardStats; who(i) => { name, face, bg }.
 */
export function awardsBlock(stats, who) {
  const cards = [];
  const total = stats.drawHits.length;
  const names = (arr) => {
    if (arr.length === total && total > 2) return 'Toda a mesa!';
    const ns = arr.map((i) => who(i).name);
    return ns.length > 1 ? ns.slice(0, -1).join(', ') + ' e ' + ns[ns.length - 1] : ns[0];
  };
  if (stats.picasso.length) {
    const v = stats.drawHits[stats.picasso[0]];
    cards.push(h('div', { class: 'award gold' },
      h('span', { class: 'aw-ico' }, artImg('picasso', '', '') || h('span', { html: '<svg width="50" height="50" viewBox="0 0 54 54" aria-hidden="true"><path d="M12 6h30v12a15 15 0 01-30 0z" fill="#fff" stroke="#1E1B2E" stroke-width="3.5"/><path d="M12 10H5a8 8 0 008 10M42 10h7a8 8 0 01-8 10M27 33v8M17 48h20l-3-7H20z" fill="none" stroke="#1E1B2E" stroke-width="3.5" stroke-linejoin="round"/></svg>' })),
      h('div', null, h('small', null, 'PICASSO DA NOITE'), h('b', { class: 'hand' }, names(stats.picasso)), h('span', null, `${v} ${v === 1 ? 'desenho adivinhado' : 'desenhos adivinhados'}`)),
      avatar(who(stats.picasso[0]).face, who(stats.picasso[0]).bg, 44)));
  }
  if (stats.detective.length) {
    const v = stats.guessHits[stats.detective[0]];
    cards.push(h('div', { class: 'award' },
      h('span', { class: 'aw-ico' }, artImg('detetive', '', '') || h('span', { html: '<svg width="44" height="44" viewBox="0 0 46 46" aria-hidden="true"><circle cx="19" cy="19" r="12" fill="#9DB4FF" stroke="#1E1B2E" stroke-width="3.5"/><path d="M28 28l12 12" stroke="#1E1B2E" stroke-width="5" stroke-linecap="round"/></svg>' })),
      h('div', null, h('small', null, 'DETETIVE'), h('b', { class: 'hand' }, names(stats.detective)), h('span', null, `${v} ${v === 1 ? 'palpite certo' : 'palpites certos'}`)),
      avatar(who(stats.detective[0]).face, who(stats.detective[0]).bg, 44)));
  }
  if (stats.worst) {
    const t = stats.worst.texts.filter((x, k, a) => !k || String(x).toLowerCase().trim() !== String(a[k - 1]).toLowerCase().trim()).slice(0, 4);
    cards.push(h('div', { class: 'award break' },
      h('span', { class: 'aw-ico' }, artImg('maior-avaria', '', '') || h('span', { html: '<svg width="44" height="44" viewBox="0 0 46 46" aria-hidden="true"><path d="M4 30 L14 10 L22 26 L30 8 L42 30" fill="none" stroke="#FF6B5A" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></svg>' })),
      h('div', null, h('small', null, 'MAIOR AVARIA'), h('span', null, `O livro de ${who(stats.worst.owner).name}`),
        h('p', { class: 'chain hand' }, t.map((x, k) => [k ? h('i', null, '→') : null, h('em', { class: k === 0 ? 'first' : '' }, x)])))));
  }
  if (!cards.length) return null;
  const box = h('section', { class: 'awards', 'aria-label': 'Prémios da noite' }, h('h2', { class: 'aw-title' }, 'Prémios da noite'), cards);
  if (!reduce()) {
    cards.forEach((c, k) => { c.style.animationDelay = 1.2 + k * 0.9 + 's'; c.classList.add('drop'); });
    setTimeout(() => { play('drum'); }, 150);
    cards.forEach((c, k) => setTimeout(() => { play('stamp'); buzz(30); }, 1200 + k * 900 + 300));
  }
  return box;
}

/** Ecrã final completo. opts: { people, totals|null, stats, who, buttons, note } */
export function finaleScreen(root, { people, totals, stats, who, buttons, note }) {
  const on = !!totals;
  const order = people.map((p) => ({ ...p, total: on ? totals[p.i] || 0 : 0 })).sort((a, b) => b.total - a.total || a.i - b.i);
  const top = order[0]?.total ?? 0;
  const colorOf = (i) => who(i).bg;
  const pod = on && top > 0 && order.length > 1 ? podium(order, colorOf, who) : null;
  const aw = awardsBlock(stats, who);
  const nAw = aw ? aw.querySelectorAll('.award').length : 0;
  const staged = !!aw && !reduce();             // prémios primeiro; a classificação só entra depois deles
  const rank = on && h('ol', { class: 'ranking' }, order.map((p) => h('li', { class: 'rank' + (p.total === top && top > 0 ? ' lead' : '') },
    h('span', { class: 'pos' }, 1 + order.filter((q) => q.total > p.total).length), avatar(p.face, p.bg, 36),
    h('span', { class: 'rname' }, p.name), h('span', { class: 'rtotal' }, p.total))));
  const standings = (pod || rank) ? h('section', { class: 'standings' + (staged ? ' wait' : ''), 'aria-label': 'Classificação final' },
    aw && h('h2', { class: 'aw-title' }, 'Classificação final'),
    on && top === 0 && h('p', { class: 'zero-note hand' }, 'Ninguém pontuou. Ganhou o caderno!'),
    pod, rank) : null;
  root.replaceChildren(h('main', { class: 'screen scroll finale' },
    h('div', { class: 'topbar' }, h('span', null, 'Fim do jogo')),
    h('h1', { class: 'title' }, 'Fim de jogo!'),
    aw,
    standings,
    !on && !aw && h('p', { class: 'lead' }, 'Os melhores livros ficam na memória.'),
    h('div', { class: 'grow' }),
    h('div', { class: 'sticky-bottom' }, note && h('p', { class: 'note' }, note), buttons)));
  const celebrate = () => { if (pod || (on && top > 0)) { confetti(root); play(pod ? 'hit' : 'stamp'); } };
  if (staged && standings) {
    setTimeout(() => {
      if (!standings.isConnected) return;
      standings.classList.remove('wait');
      play('drum');
      standings.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(celebrate, 900);
    }, 1200 + nAw * 900 + 500);
  } else if (pod || (aw && !(on && top === 0))) {
    setTimeout(() => confetti(root), aw ? 1200 + nAw * 900 : 900);
    if (pod && !aw) play('hit');
  }
}
