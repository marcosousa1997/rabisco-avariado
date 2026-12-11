// Ilustrações do jogo. Só entram as que existem na pasta; as que faltam devolvem null.
import { h } from './ui.js';
const FILES = import.meta.glob('./assets/img/*.webp', { eager: true, import: 'default' });

export function art(name) {
  return FILES[`./assets/img/${name}.webp`] || null;
}

/** <img> pronta a usar, ou null se a ilustração ainda não existe. */
export function artImg(name, cls = '', alt = '') {
  const src = art(name);
  if (!src) return null;
  return h('img', { src, alt, class: ('art ' + cls).trim(), draggable: 'false', decoding: 'async' });
}
