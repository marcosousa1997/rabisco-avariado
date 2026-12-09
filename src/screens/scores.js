import { S } from '../state.js';
import { h, PLAYER_COLORS, faceFromName } from '../ui.js';
import { nextRound, playAgain, abandonGame } from '../game.js';
import { mergeAwardStats } from '../engine.js';
import { pointCards, finaleScreen } from './finale.js';

export function scores(root) {
  const g = S.game;
  const last = g.roundNo >= g.settings.rounds;
  const on = g.settings.scoring !== 'off';
  const people = g.players.map((name, i) => ({ name, i, face: faceFromName(name), bg: PLAYER_COLORS[i % PLAYER_COLORS.length] }));
  const who = (i) => people[i];

  if (last) {
    finaleScreen(root, {
      people, who,
      totals: on ? g.totals : null,
      stats: mergeAwardStats(g.awards || [], g.players.length),
      note: 'Os desenhos ficam apenas neste telemóvel.',
      buttons: [h('button', { class: 'btn', onClick: playAgain }, 'Jogar outra vez com os mesmos'), h('button', { class: 'btn btn-ghost', onClick: abandonGame }, 'Sair para o início')]
    });
    return;
  }
  const detail = g.roundDetail || g.players.map(() => []);
  root.replaceChildren(
    h('main', { class: 'screen scroll' },
      h('div', { class: 'topbar' }, h('span', null, `Fim da ronda ${g.roundNo} de ${g.settings.rounds}`)),
      h('h1', { class: 'title' }, on ? 'Quem pontuou?' : 'Boa jogada!'),
      on ? pointCards(people, detail, g.totals) : h('p', { class: 'lead' }, 'Sem pontos desta vez. Os melhores livros ficam na memória.'),
      h('div', { class: 'grow' }),
      h('div', { class: 'sticky-bottom' }, h('button', { class: 'btn', onClick: nextRound }, `Ronda ${g.roundNo + 1} →`))
    )
  );
}
