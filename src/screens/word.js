import { S, persist } from '../state.js';
import { h } from '../ui.js';
import { submitWord } from '../game.js';

export function word(root) {
  const g = S.game;
  const card = g.card;
  let picked = 0;
  let extra = '';

  const draw = () => {
    const top = root.querySelector('main')?.scrollTop ?? 0;
    const sel = card[picked];
    const needs = sel.kind !== 'word';
    const text = needs ? extra.trim() : sel.text;
    const can = text.length > 0;

    root.replaceChildren(
      h('main', { class: 'screen scroll' },
        h('div', { class: 'topbar' }, h('span', null, `Ronda ${g.roundNo} de ${g.settings.rounds}`), h('span', null, g.players[g.turn])),
        h('h1', { class: 'title sm' }, 'Escolhe a tua palavra secreta'),
        h('p', { class: 'lead sm' }, 'Ninguém a vê até ao fim. É a primeira página do teu livro.'),
        h('div', { class: 'card' },
          h('div', { class: 'card-head' }, h('span', { class: 'hand' }, 'O teu cartão')),
          h('div', { class: 'opts-col', role: 'radiogroup', 'aria-label': 'Opções do cartão' },
            card.map((o, i) => {
              const bonus = o.kind !== 'word';
              return h('button', {
                type: 'button', role: 'radio', 'aria-checked': String(i === picked),
                class: 'opt' + (i === picked ? ' on' : '') + (bonus ? ' bonus' : ''),
                onClick: () => { picked = i; extra = ''; draw(); }
              },
                h('span', { class: 'opt-label' }, o.kind === 'word' ? o.cat : o.kind === 'cat' ? 'Bónus · categoria' : 'Bónus · palavra livre'),
                h('span', { class: 'hand opt-text' }, o.text)
              );
            })
          ),
          needs && h('div', { class: 'field' },
            h('label', { class: 'label', for: 'extra' }, sel.kind === 'cat' ? 'Qual? Escolhe uma' : 'A tua palavra'),
            h('input', { id: 'extra', class: 'input', type: 'text', maxlength: 30, autocomplete: 'off', placeholder: sel.hint,
              value: extra, onInput: (e) => { extra = e.target.value; const ok = extra.trim().length > 0; confirm.disabled = !ok; } })
          )
        ),
        h('div', { class: 'grow' }),
        h('div', { class: 'sticky-bottom' }, (confirm = h('button', { class: 'btn', disabled: !can, onClick: () => submitWord(text) }, 'Escolher')))
      )
    );
    root.querySelector('main').scrollTop = top;
    if (needs) root.querySelector('#extra')?.focus();
  };
  let confirm;
  draw();
}
