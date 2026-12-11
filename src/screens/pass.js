import { S } from '../state.js';
import { h, icon, avatarSVG, faceFromName, PLAYER_COLORS } from '../ui.js';
import { play, buzz } from '../sfx.js';
import { enterTurn, applyTurn, prepareTurn, abandonGame } from '../game.js';
import { word } from './word.js';
import { task } from './task.js';
import { scrubCurl } from '../flip.js';
import { keepAwake } from '../wake.js';
import { artImg } from '../art.js';

const HOLD_MS = 1600;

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
    ring, icon('hand'), h('span', null, 'Abrir o caderno'), h('small', null, 'mantém o dedo'));
  const idx = g.turn;
  const face = faceFromName(who), bg = PLAYER_COLORS[idx % PLAYER_COLORS.length];
  const cover = h('div', { class: 'cover' },
    h('div', { class: 'cover-inner' },
      h('span', { class: 'tape tl', 'aria-hidden': 'true' }), h('span', { class: 'tape tr pink', 'aria-hidden': 'true' }),
      artImg('nao-espreites', 'cover-peek'),
      h('span', { class: 'cover-av' },
        h('span', { class: 'av-calm', html: avatarSVG(face, bg, 96) }),
        h('span', { class: 'av-wow', html: avatarSVG(face, bg, 96, 'wow') })),
      h('small', null, first ? 'QUEM COMEÇA É' : 'AGORA É A VEZ DE'),
      h('h1', { class: 'pass-name' }, who)));

  // Ao segurar, a folha enrola-se e mostra por baixo a página seguinte (a mesma que vai abrir).
  let scrub = null, patch = null;
  const startScrub = () => {
    patch = prepareTurn();
    const keep = { phase: g.phase, card: g.card, deadline: g.deadline, draft: g.draft };
    const box = h('div', { class: 'flip-prev', 'aria-hidden': 'true', style: { position: 'absolute', inset: '0', visibility: 'hidden', pointerEvents: 'none' } });
    let cl = null;
    try {
      root.append(box);
      applyTurn({ ...patch });
      cl = (patch.phase === 'word' ? word : task)(box);
      const next = box.querySelector(':scope > main');
      scrub = next ? scrubCurl(root, next) : null;
    } catch { scrub = null; }
    try { cl?.(); } catch { /* */ }
    Object.assign(g, keep);
    box.remove();
    keepAwake(true);
  };
  const stop = () => {
    if (done) return;
    clearTimeout(timer); cancelAnimationFrame(raf);
    ring.style.setProperty('--p', 0); btn.classList.remove('holding'); cover.classList.remove('holding');
    scrub?.cancel(); scrub = null;
  };
  const fire = () => {
    if (done) return;
    done = true; cancelAnimationFrame(raf); play('flip'); buzz(20);
    if (!scrub) { enterTurn(patch || undefined); return; }
    const s = scrub; scrub = null;
    S.noFlip = true;
    try { enterTurn(patch); } finally { S.noFlip = false; }
    root.append(s.layer); // o ecrã real já está por baixo: a folha acaba de sair
    s.finish(260);
  };
  const tick = () => {
    const p = Math.min(1, (performance.now() - t0) / HOLD_MS);
    ring.style.setProperty('--p', p); scrub?.set(p);
    raf = requestAnimationFrame(tick);
  };

  btn.addEventListener('pointerdown', (e) => {
    if (done) return;
    t0 = performance.now(); btn.classList.add('holding'); cover.classList.add('holding');
    try { btn.setPointerCapture(e.pointerId); } catch {}
    if (!scrub) startScrub();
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
      cover,
      h('p', { class: 'pass-sub' }, prev ? `Passa o telemóvel a ${who}. ${prev}, não espreites!` : `Dá o telemóvel a ${who}. Só abre quando segurar o botão.`),
      h('div', { class: 'grow' }),
      btn,
      h('p', { class: 'pass-foot' }, `Vez ${turnNo} de ${turnsTotal} · jogo guardado neste telemóvel`),
      quit
    )
  );
  return stop;
}
