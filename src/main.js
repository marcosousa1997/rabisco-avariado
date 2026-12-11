import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/gochi-hand/latin-400.css';
import './style.css';

import { S, loadState } from './state.js';
import { home, rules } from './screens/home.js';
import { setup } from './screens/setup.js';
import { pass } from './screens/pass.js';
import { word } from './screens/word.js';
import { task } from './screens/task.js';
import { reveal } from './screens/reveal.js';
import { scores } from './screens/scores.js';
import { keepAwake } from './wake.js';
import { online, O } from './screens/online.js';
import { flipTo, wantsBack } from './flip.js';
import { art } from './art.js';

const root = document.getElementById('app');
let cleanup = null;
let lastKey = null;
let lastDepth = 0;

function render() {
  cleanup?.();
  cleanup = null;
  const g = S.game;
  let fn;
  if (S.view === 'game' && g) fn = { pass, word, task, reveal, scores }[g.phase];
  else fn = { home, rules, setup, online }[S.view];
  fn ??= home;
  if (!(S.view === 'game' && g)) keepAwake(false);
  const key = S.view + ':' + (S.view === 'game' && g ? g.phase : '') + (S.view === 'online' ? (O.code ? 'sala' : 'menu') : '');
  const depth = S.view === 'home' ? 0 : (S.view === 'game' && g) || (S.view === 'online' && O.code) ? 2 : 1;
  const flip = lastKey != null && key !== lastKey && !S.noFlip;
  const back = depth < lastDepth || wantsBack();
  lastKey = key; lastDepth = depth;
  const inGame = (S.view === 'game' && g) || (S.view === 'online' && O.code);
  if (flip && inGame) cleanup = flipTo(root, () => fn(root), { back }) || null;
  else {
    cleanup = fn(root) || null;
    if (flip) root.querySelector(':scope > main')?.classList.add('enter');
  }
  window.scrollTo(0, 0);
}
S.render = render;

// Impede o zoom por gesto dentro da área de desenho (o resto da página mantém o zoom normal).
document.addEventListener('gesturestart', (e) => { if (e.target.closest?.('.pad-frame')) e.preventDefault(); });

loadState();
{
  const code = new URLSearchParams(location.search).get('sala');
  if (code && /^[A-Za-z]{4}$/.test(code)) {
    O.prefill = code.toUpperCase();
    O.code = null;
    S.view = 'online';
    history.replaceState(null, '', location.pathname);
  } else if (O.code) {
    S.view = 'online'; // estava numa sala: ao reabrir a app volta logo para lá
  }
}
render();

// ilustrações dos momentos: pré-carregadas para não chegarem atrasadas (e ficam guardadas pelo service worker)
setTimeout(() => {
  for (const n of ['acertou', 'avariou', 'pousa-lapis', 'tempo', 'nao-espreites', 'espera']) {
    const src = art(n); if (src) new Image().src = src;
  }
}, 1500);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').then((reg) => {
    // separadores abertos há muito tempo: procura versão nova ao voltar à app e avisa (sem recarregar a meio de um desenho)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!had || document.getElementById('upd')) return;
      const b = document.createElement('button');
      b.id = 'upd'; b.type = 'button'; b.textContent = 'Há uma versão nova. Toca para atualizar';
      b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:200;padding:12px;border:3px solid #1E1B2E;border-radius:14px;background:#FFD447;font:800 15px Nunito,sans-serif;box-shadow:0 4px 0 #1E1B2E';
      b.onclick = () => location.reload();
      document.body.append(b);
    });
  }).catch(() => {}));
}
