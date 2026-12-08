// Transição "caderno de argolas": a folha antiga levanta-se, passa por cima das argolas e revela a seguinte.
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
  const sheet = document.createElement('div');
  sheet.className = 'flip-sheet';
  sheet.append(clone);
  const res = swap();
  root.append(sheet);
  sheet.addEventListener('animationend', () => sheet.remove(), { once: true });
  setTimeout(() => sheet.remove(), 1200);
  return res;
}
