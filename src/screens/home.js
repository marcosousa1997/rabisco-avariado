import { S, persist } from '../state.js';
import { h, icon, PENCIL_SVG } from '../ui.js';
import { resumeGame, abandonGame } from '../game.js';

export function home(root) {
  const resume = S.game;
  let confirmDiscard = false;

  const draw = () => {
    root.replaceChildren(
      h('main', { class: 'screen home' },
        h('div', { class: 'home-hero' },
          h('div', { html: PENCIL_SVG }),
          h('h1', { class: 'logo' }, 'Rabisco', h('br'), h('span', { class: 'hl' }, 'Avariado')),
          h('p', { class: 'lead' }, 'Desenha o que lês, adivinha o que vês. No fim, vê o que a roda fez à palavra.')
        ),
        h('nav', { class: 'stack', 'aria-label': 'Começar' },
          resume && h('button', { class: 'btn', onClick: resumeGame },
            'Continuar jogo ', h('small', { class: 'btn-sub' }, `ronda ${resume.roundNo}`)),
          h('button', { class: resume ? 'btn btn-ghost' : 'btn', onClick: () => { S.view = 'setup'; S.render(); } },
            'Jogar num só telemóvel'),
          h('button', { class: 'btn btn-ghost', onClick: () => { S.view = 'online'; S.render(); } }, 'Salas online'),
          h('button', { class: 'btn btn-text', onClick: () => { S.view = 'rules'; S.render(); } }, 'Como se joga'),
          resume && h('button', { class: 'btn btn-text btn-danger', onClick: () => {
            if (!confirmDiscard) { confirmDiscard = true; draw(); setTimeout(() => { confirmDiscard = false; if (root.isConnected && S.view === 'home') draw(); }, 3500); }
            else abandonGame();
          } }, confirmDiscard ? 'Toca outra vez para apagar o jogo' : 'Apagar jogo guardado')
        ),
        h('p', { class: 'foot' }, 'Sem contas. Só precisas de um nome.')
      )
    );
  };
  draw();
}

export function rules(root) {
  const back = () => { S.view = 'home'; S.render(); };
  root.replaceChildren(
    h('main', { class: 'screen' },
      h('button', { class: 'back', onClick: back }, icon('back'), 'Voltar'),
      h('h1', { class: 'title' }, 'Como se joga'),
      h('ol', { class: 'rules' },
        h('li', null, h('b', null, 'Cada pessoa tem um livro. '), 'Começa por escolher em segredo uma palavra num cartão sorteado.'),
        h('li', null, h('b', null, 'Desenha. '), 'Quem recebe o livro vê a palavra e desenha-a no tempo que houver. Depois passa o telemóvel.'),
        h('li', null, h('b', null, 'Adivinha. '), 'O seguinte só vê o desenho e escreve o que acha que é. Depois outro desenha o palpite, e assim por diante.'),
        h('li', null, h('b', null, 'O fim é sempre um palpite. '), 'Com número par de jogadores, cada um começa por desenhar a sua própria palavra.'),
        h('li', null, h('b', null, 'Revelação. '), 'Vê-se livro a livro como a palavra foi mudando. A parte mais engraçada!')
      ),
      h('p', { class: 'note' }, 'Dica: num só telemóvel, o ecrã de passagem esconde tudo. Quem vai jogar toca e segura no botão para começar.')
    )
  );
}
