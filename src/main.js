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
  cleanup = (flip ? flipTo(root, () => fn(root), { back }) : fn(root)) || null;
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

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
