import { S, persist, DEFAULT_SETUP } from '../state.js';
import { h, icon, PLAYER_COLORS } from '../ui.js';
import { startGame, cleanNames, estimateMinutes } from '../game.js';

export const SEG = (label, options, value, onPick) =>
  h('div', { class: 'field' },
    h('span', { class: 'label' }, label),
    h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label },
      options.map(([v, text]) => h('button', {
        type: 'button', role: 'radio', 'aria-checked': String(value === v), class: value === v ? 'on' : '',
        onClick: () => onPick(v)
      }, text))
    )
  );

export function setup(root) {
  const cfg = S.setup;
  if (cfg.names.length < 2) cfg.names = ['', ''];
  let focusIdx = -1;

  const draw = () => {
    const top = root.querySelector('main')?.scrollTop ?? 0; // mantém a posição ao mudar uma opção
    const names = cfg.names;
    const filled = cleanNames(names);
    const lowered = filled.map((x) => x.toLowerCase());
    const dup = new Set(lowered).size !== lowered.length;
    const ok = filled.length >= 2 && !dup;
    const mins = estimateMinutes(Math.max(2, filled.length), cfg.short, cfg.drawSec, cfg.guessSec, cfg.rounds);

    const list = h('ol', { class: 'players' },
      names.map((name, i) => h('li', { class: 'player' },
        h('span', { class: 'dot', style: { background: PLAYER_COLORS[i % PLAYER_COLORS.length] } }, (name.trim()[0] || String(i + 1)).toUpperCase()),
        h('input', {
          class: 'input', type: 'text', value: name, maxlength: 16, placeholder: `Jogador ${i + 1}`, autocomplete: 'off',
          'aria-label': `Nome do jogador ${i + 1}`, 'data-i': i,
          onInput: (e) => { cfg.names[i] = e.target.value; persist(); updateBottom(); e.target.previousSibling.textContent = (e.target.value.trim()[0] || String(i + 1)).toUpperCase(); },
          onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); if (i === cfg.names.length - 1 && cfg.names.length < 12) { cfg.names.push(''); focusIdx = cfg.names.length - 1; draw(); } else root.querySelector(`[data-i="${i + 1}"]`)?.focus(); } }
        }),
        h('button', { class: 'icon-btn', 'aria-label': 'Subir', disabled: i === 0, onClick: () => { [names[i - 1], names[i]] = [names[i], names[i - 1]]; persist(); draw(); } }, icon('up')),
        h('button', { class: 'icon-btn', 'aria-label': 'Descer', disabled: i === names.length - 1, onClick: () => { [names[i + 1], names[i]] = [names[i], names[i + 1]]; persist(); draw(); } }, icon('down')),
        h('button', { class: 'icon-btn', 'aria-label': 'Remover', disabled: names.length <= 2, onClick: () => { names.splice(i, 1); persist(); draw(); } }, icon('close'))
      ))
    );

    const bottomMsg = h('p', { class: 'note', id: 'setup-msg', role: 'status' });
    const startBtn = h('button', { class: 'btn', id: 'setup-start', onClick: () => { const f = cleanNames(cfg.names); const l = f.map((x) => x.toLowerCase()); if (f.length < 2 || new Set(l).size !== l.length) return; persist(); startGame(cfg); } }, 'Começar');
    function updateBottom() {
      const f = cleanNames(cfg.names);
      const l = f.map((x) => x.toLowerCase());
      const d = new Set(l).size !== l.length;
      const good = f.length >= 2 && !d;
      startBtn.disabled = !good;
      bottomMsg.textContent = d ? 'Há nomes repetidos. Muda um deles.' : f.length < 2 ? 'Escreve pelo menos 2 nomes.' :
        `${f.length} jogadores · cerca de ${estimateMinutes(f.length, cfg.short, cfg.drawSec, cfg.guessSec, cfg.rounds)} min`;
    }

    root.replaceChildren(
      h('main', { class: 'screen scroll' },
        h('button', { class: 'back', onClick: () => { S.view = 'home'; S.render(); } }, icon('back'), 'Voltar'),
        h('h1', { class: 'title' }, 'Quem está à mesa?'),
        h('p', { class: 'lead sm' }, 'Pela ordem em que estão sentados. O telemóvel passa sempre para a esquerda.'),
        list,
        names.length < 12 && h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { names.push(''); focusIdx = names.length - 1; draw(); } }, 'Juntar jogador'),
        h('div', { class: 'opts' },
          SEG('Rondas', [[1, '1'], [2, '2'], [3, '3']], cfg.rounds, (v) => { cfg.rounds = v; persist(); draw(); }),
          SEG('Tempo para desenhar', [[45, '45 s'], [60, '60 s'], [90, '90 s'], [0, 'Sem limite']], cfg.drawSec, (v) => { cfg.drawSec = v; persist(); draw(); }),
          SEG('Tempo para o palpite', [[20, '20 s'], [30, '30 s'], [45, '45 s'], [0, 'Sem limite']], cfg.guessSec, (v) => { cfg.guessSec = v; persist(); draw(); }),
          SEG('Pontos', [['off', 'Sem pontos'], ['amigavel', 'Amigável'], ['competitivo', 'Competitivo']], cfg.scoring, (v) => { cfg.scoring = v; persist(); draw(); }),
          h('label', { class: 'toggle' },
            h('span', { class: 'toggle-text' }, h('b', null, 'Livros curtos'), h('small', null, 'Cada livro passa só por 4 pessoas. Jogo mais rápido.')),
            h('input', { type: 'checkbox', checked: cfg.short, onChange: (e) => { cfg.short = e.target.checked; persist(); draw(); } })
          ),
          h('label', { class: 'toggle' },
            h('span', { class: 'toggle-text' }, h('b', null, 'Mostrar a categoria'), h('small', null, 'Quem desenha e quem adivinha vê o tipo de palavra (ex.: Animais).')),
            h('input', { type: 'checkbox', checked: !!cfg.hint, onChange: (e) => { cfg.hint = e.target.checked; persist(); draw(); } })
          )
        ),
        h('div', { class: 'grow' }),
        h('div', { class: 'sticky-bottom' }, bottomMsg, startBtn)
      )
    );
    updateBottom();
    root.querySelector('main').scrollTop = top;
    if (focusIdx >= 0) { root.querySelector(`[data-i="${focusIdx}"]`)?.focus(); focusIdx = -1; }
  };
  draw();
}
