import { S, persist } from '../state.js';
import { h, icon, PENCIL_SVG } from '../ui.js';
import { soundOn, setSound } from '../sfx.js';
import { VERSION } from '../version.js';
import { artImg } from '../art.js';

const UNDERLINE = '<svg class="logo-ul" aria-hidden="true" viewBox="0 0 240 24" overflow="visible" preserveAspectRatio="none"><path d="M8 12 q12 -10 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0" fill="none" stroke="#FFD447" stroke-width="6" stroke-linecap="round"/></svg>';
let introDone = false;
import { resumeGame, abandonGame } from '../game.js';

export function home(root) {
  let resume = S.game;
  const hero = artImg('hero', '', 'Um caderno e lápis a rabiscar');
  let confirmDiscard = false;

  const draw = () => {
    root.replaceChildren(
      h('main', { class: 'screen home' },
        h('div', { class: 'home-hero' },
          hero ? h('div', { class: 'home-art' }, hero) : h('div', { class: 'home-pencil', html: PENCIL_SVG }),
          h('h1', { class: 'logo' + (introDone ? '' : ' intro'), 'aria-label': 'Rabisco Avariado' }, h('span', { 'aria-hidden': 'true' }, 'Rabisco'), h('br'),
            h('span', { class: 'hl', 'aria-hidden': 'true' }, 'Avariado'.split('').map((c, i) => h('span', { class: 'lt', style: { '--i': i } }, c)), h('span', { html: UNDERLINE }))),
          h('p', { class: 'lead' }, 'Desenha, passa e vê no que deu.')
        ),
        h('nav', { class: 'stack', 'aria-label': 'Começar' },
          resume && h('button', { class: 'btn', onClick: resumeGame },
            'Continuar jogo ', h('small', { class: 'btn-sub' }, `ronda ${resume.roundNo}`)),
          h('button', { class: resume ? 'btn btn-ghost' : 'btn', onClick: () => { S.view = 'setup'; S.render(); } },
            'Jogar neste telemóvel'),
          h('button', { class: 'btn blue', onClick: () => { S.view = 'online'; S.render(); } }, 'Jogar online com amigos'),
          h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { S.view = 'rules'; S.render(); } }, 'Como se joga'),
          resume && h('button', { class: 'btn btn-text btn-danger', onClick: () => {
            if (!confirmDiscard) { confirmDiscard = true; draw(); setTimeout(() => { confirmDiscard = false; if (root.isConnected && S.view === 'home') draw(); }, 3500); }
            else { abandonGame(); resume = null; confirmDiscard = false; draw(); }
          } }, confirmDiscard ? 'Toca outra vez para apagar o jogo' : 'Apagar jogo guardado')
        ),
        h('div', { class: 'foot-row' },
          h('p', { class: 'foot' }, 'Sem contas. Só precisas de um nome.'),
          h('button', { type: 'button', class: 'sound-toggle' + (soundOn() ? ' on' : ''), 'aria-pressed': String(soundOn()), onClick: () => { setSound(!soundOn()); draw(); } },
            h('span', { html: soundOn()
              ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 010 6M19 6a8 8 0 010 12"/></svg>'
              : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>' }),
            soundOn() ? 'Som ligado' : 'Som desligado'))
          ,h('small', { class: 'ver' }, 'versão ' + VERSION)
      )
    );
  };
  draw();
  introDone = true;
}

export function rules(root) {
  const back = () => { S.view = 'home'; S.render(); };
  root.replaceChildren(
    h('main', { class: 'screen' },
      h('button', { class: 'back', onClick: back }, icon('back'), 'Voltar'),
      h('h1', { class: 'title' }, 'Como se joga'),
      artImg('regras', 'spot'),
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
