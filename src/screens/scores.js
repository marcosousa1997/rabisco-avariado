import { S } from '../state.js';
import { h, PLAYER_COLORS, podium, confetti } from '../ui.js';
import { nextRound, playAgain, abandonGame } from '../game.js';

export function scores(root) {
  const g = S.game;
  const last = g.roundNo >= g.settings.rounds;
  const on = g.settings.scoring !== 'off';
  const order = g.players.map((name, i) => ({ name, i, total: g.totals[i], pts: g.roundPts?.[i] ?? 0 })).sort((a, b) => b.total - a.total || a.i - b.i);
  const top = order[0]?.total ?? 0;

  root.replaceChildren(
    h('main', { class: 'screen scroll' },
      h('div', { class: 'topbar' }, h('span', null, last ? 'Fim do jogo' : `Fim da ronda ${g.roundNo} de ${g.settings.rounds}`)),
      h('h1', { class: 'title' }, on ? (last ? 'Fim de jogo!' : 'Quem pontuou?') : 'Boa jogada!'),
      on && last && top > 0 && order.length > 1 && podium(order, (i) => PLAYER_COLORS[i % PLAYER_COLORS.length]),
      on
        ? h('ol', { class: 'ranking' },
            order.map((p, pos) => h('li', { class: 'rank' + (p.total === top && top > 0 ? ' lead' : '') },
              h('span', { class: 'pos' }, 1 + order.filter((q) => q.total > p.total).length),
              h('span', { class: 'dot', style: { background: PLAYER_COLORS[p.i % PLAYER_COLORS.length] } }, p.name[0].toUpperCase()),
              h('span', { class: 'rname' }, p.name),
              h('span', { class: 'rpts' }, p.pts ? `+${p.pts}` : ''),
              h('span', { class: 'hand rtotal' }, p.total)
            )))
        : h('p', { class: 'lead' }, 'Sem pontos desta vez. Os melhores livros ficam na memória.'),
      h('div', { class: 'grow' }),
      h('div', { class: 'sticky-bottom' },
        h('p', { class: 'note' }, 'Os desenhos ficam apenas neste telemóvel.'),
        last
          ? [h('button', { class: 'btn', onClick: playAgain }, 'Jogar outra vez com os mesmos'), h('button', { class: 'btn btn-ghost', onClick: abandonGame }, 'Sair para o início')]
          : h('button', { class: 'btn', onClick: nextRound }, 'Próxima ronda'))
    )
  );
  if (on && last && top > 0) confetti(root);
}
