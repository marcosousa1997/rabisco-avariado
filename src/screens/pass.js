import { S } from '../state.js';
import { h, icon } from '../ui.js';
import { enterTurn, abandonGame } from '../game.js';
import { keepAwake } from '../wake.js';

const HOLD_MS = 550;

export function pass(root) {
  const g = S.game;
  keepAwake(true);
  const n = g.players.length;
  const who = g.players[g.turn];
  const firstOfPhase = g.stage === 'words' && g.turn === 0;
  const first = firstOfPhase && g.roundNo === 1;
  const prev = firstOfPhase ? null : g.players[(g.turn - 1 + n) % n];

  const total = g.stage === 'words' ? 'Escolher palavras' : `Passo ${g.step + 1} de ${g.round.steps}`;
  const turnNo = g.stage === 'words' ? g.turn + 1 : g.step * n + g.turn + 1;
  const turnsTotal = g.stage === 'words' ? n : g.round.steps * n;

  let timer = 0, raf = 0, t0 = 0, done = false;
  const ring = h('span', { class: 'hold-ring' });
  const btn = h('button', { class: 'hold', type: 'button', 'aria-label': `Sou ${who}: toca e segura para começar` },
    ring, icon('hand'), h('span', null, `Sou ${who}`), h('small', null, 'toca e segura'));

  const stop = () => { clearTimeout(timer); cancelAnimationFrame(raf); ring.style.setProperty('--p', 0); btn.classList.remove('holding'); };
  const fire = () => { if (done) return; done = true; stop(); enterTurn(); };
  const tick = () => { ring.style.setProperty('--p', Math.min(1, (performance.now() - t0) / HOLD_MS)); raf = requestAnimationFrame(tick); };

  btn.addEventListener('pointerdown', (e) => {
    if (done) return;
    t0 = performance.now(); btn.classList.add('holding');
    try { btn.setPointerCapture(e.pointerId); } catch {}
    timer = setTimeout(fire, HOLD_MS); raf = requestAnimationFrame(tick);
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, stop);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('click', (e) => { if (e.detail === 0) fire(); }); // teclado

  let confirm = false;
  const quit = h('button', { class: 'quit', type: 'button', onClick: () => {
    if (!confirm) { confirm = true; quit.textContent = 'Toca outra vez para terminar o jogo'; setTimeout(() => { confirm = false; quit.textContent = 'Terminar jogo'; }, 3500); }
    else abandonGame();
  } }, 'Terminar jogo');

  root.replaceChildren(
    h('main', { class: 'screen pass' },
      h('div', { class: 'pass-top' }, h('span', null, `Ronda ${g.roundNo} de ${g.settings.rounds}`), h('span', null, total)),
      h('div', { class: 'grow' }),
      h('div', { class: 'arrow', 'aria-hidden': 'true', html: '<svg width="150" height="90" viewBox="0 0 150 90"><path d="M140 46 C 110 30, 80 60, 30 44" fill="none" stroke="#FFD447" stroke-width="6" stroke-linecap="round"/><path d="M48 22 L26 44 L50 64" fill="none" stroke="#FFD447" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>' }),
      h('p', { class: 'pass-lead' }, first ? 'Quem começa?' : 'Passa o telemóvel a'),
      h('h1', { class: 'pass-name' }, who),
      h('p', { class: 'pass-sub' }, prev ? `${prev}, não espreites. O ecrã fica escondido até ${who} tocar e segurar.` : `O ecrã fica escondido até ${who} tocar e segurar.`),
      h('div', { class: 'grow' }),
      btn,
      h('p', { class: 'pass-foot' }, `Vez ${turnNo} de ${turnsTotal} · jogo guardado neste telemóvel`),
      quit
    )
  );
  return stop;
}
