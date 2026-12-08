// Transição "caderno de argolas": a folha antiga levanta-se (a base vem na nossa direção),
// passa por cima das argolas mostrando o verso e revela a página seguinte, com sombra a passar por cima dela.
export function flipTo(root, swap) {
  const old = root.querySelector(':scope > main');
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // não mostrar a folha antiga depois de escolher a palavra (é secreta)
  if (!old || reduce || old.querySelector('.opts-col')) return swap();
  const clone = old.cloneNode(true);
  const from = old.querySelectorAll('canvas'), to = clone.querySelectorAll('canvas');
  from.forEach((c, i) => { try { to[i].width = c.width; to[i].height = c.height; to[i].getContext('2d').drawImage(c, 0, 0); } catch { /* */ } });
  clone.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  clone.setAttribute('aria-hidden', 'true');
  clone.querySelectorAll('button, input').forEach((n) => { n.tabIndex = -1; });
  clone.scrollTop = old.scrollTop;

  const mk = (cls) => { const d = document.createElement('div'); d.className = cls; return d; };
  const shade = mk('flip-shade');
  const sheet = mk('flip-sheet');
  const front = mk('flip-face flip-front');
  const back = mk('flip-face flip-back');
  front.append(clone);
  sheet.append(front, back);

  const res = swap();
  root.append(shade, sheet);
  const done = () => { sheet.remove(); shade.remove(); };
  sheet.addEventListener('animationend', (e) => { if (e.target === sheet) done(); });
  setTimeout(done, 1400);
  return res;
}
