import { S, persist } from '../state.js';
import { stepType, previousPage } from '../engine.js';
import { submitTask } from '../game.js';
import { keepAwake } from '../wake.js';
import { taskUI } from './drawui.js';

export function task(root) {
  const g = S.game;
  keepAwake(true);
  const n = g.players.length;
  const type = stepType(g.step);
  const { page, owner } = previousPage(g.round, n, g.turn, g.step);

  const cleanups = [];
  let finished = false;
  let dirty = false;
  if (type === 'draw' && !g.draft?.drawing) g.draft = { drawing: { aspect: 1.3, strokes: [] } };
  const content = () => (type === 'draw' ? g.draft?.drawing ?? { aspect: 1.3, strokes: [] } : g.draft?.text ?? '');

  const finish = () => {
    if (finished) return;
    finished = true;
    cleanups.forEach((f) => f());
    submitTask(content());
  };

  // rascunho: guardado a cada 3 s e quando a página vai para segundo plano
  const save = () => { if (dirty) { persist(); dirty = false; } };
  const total = g.deadline ? (type === 'draw' ? g.settings.drawSec : g.settings.guessSec) * 1000 : 0;
  const ui = taskUI({
    type, total,
    stepLabel: `passo ${g.step + 1} de ${g.round.steps}`,
    word: page.text, hint: g.settings.hint ? (g.round.books[owner].pages[0]?.hint || null) : null, drawing: g.draft?.drawing, input: page.drawing, text: g.draft?.text ?? '',
    onChange: () => { dirty = true; },
    onText: (t) => { g.draft = { text: t }; dirty = true; },
    onDone: () => finish()
  });
  root.replaceChildren(ui.screen);
  ui.mount();
  cleanups.push(() => ui.destroy());

  // tempo: prazo absoluto guardado, por isso sobrevive a recarregar ou a bloqueios do iOS
  const tick = () => {
    if (!g.deadline) return;
    const left = g.deadline - Date.now();
    ui.setLeft(left);
    if (left <= 0) finish();
  };
  const iv = setInterval(tick, 250);
  cleanups.push(() => clearInterval(iv));
  const onVis = () => { if (document.visibilityState === 'visible') tick(); else save(); };
  document.addEventListener('visibilitychange', onVis);
  cleanups.push(() => document.removeEventListener('visibilitychange', onVis));
  const sv = setInterval(save, 3000);
  cleanups.push(() => clearInterval(sv));
  window.addEventListener('pagehide', save);
  cleanups.push(() => window.removeEventListener('pagehide', save));
  tick();
  return () => { save(); cleanups.forEach((f) => f()); };
}
