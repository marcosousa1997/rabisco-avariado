import { S, persist } from '../state.js';
import { h, icon, fmtTime } from '../ui.js';
import { stepType, previousPage } from '../engine.js';
import { submitTask } from '../game.js';
import { COLORS, DrawingPad, chooseAspect, renderDrawing } from '../draw.js';
import { keepAwake } from '../wake.js';

export function task(root) {
  const g = S.game;
  keepAwake(true);
  const n = g.players.length;
  const type = stepType(g.step);
  const { page } = previousPage(g.round, n, g.turn, g.step);
  const who = g.players[g.turn];

  const cleanups = [];
  let pad = null;
  let finished = false;
  let dirty = false;
  const content = () => (type === 'draw' ? g.draft?.drawing ?? { aspect: 1.3, strokes: [] } : g.draft?.text ?? '');

  const finish = () => {
    if (finished) return;
    finished = true;
    cleanups.forEach((f) => f());
    submitTask(content());
  };

  // --- tempo: prazo absoluto guardado, por isso sobrevive a recarregar ou a bloqueios do iOS ---
  const timeEl = h('span', { class: 'time', role: 'timer', 'aria-label': 'Tempo restante' });
  const timeEl2 = h('span', { class: 'time' });
  const bar = h('i');
  const total = (type === 'draw' ? g.settings.drawSec : g.settings.guessSec) * 1000;
  const unlimited = !g.deadline;
  const tick = () => {
    if (unlimited) return;
    const left = g.deadline - Date.now();
    const s = Math.ceil(left / 1000);
    for (const el of [timeEl, timeEl2]) { el.textContent = fmtTime(s); el.classList.toggle('low', s <= 10); }
    bar.style.width = Math.max(0, Math.min(100, (left / total) * 100)) + '%';
    if (left <= 0) finish();
  };
  const iv = setInterval(tick, 250);
  cleanups.push(() => clearInterval(iv));
  const onVis = () => { if (document.visibilityState === 'visible') tick(); else save(); };
  document.addEventListener('visibilitychange', onVis);
  cleanups.push(() => document.removeEventListener('visibilitychange', onVis));

  // --- rascunho: guardado a cada 3 s e quando a página vai para segundo plano ---
  const save = () => { if (dirty) { persist(); dirty = false; } };
  const sv = setInterval(save, 3000);
  cleanups.push(() => clearInterval(sv));
  window.addEventListener('pagehide', save);
  cleanups.push(() => window.removeEventListener('pagehide', save));

  const header = h('div', { class: 'task-head' },
    h('div', { class: 'topbar' }, h('span', null, `Passo ${g.step + 1} de ${g.round.steps}`), unlimited ? h('span', { class: 'clock calm' }, 'Sem limite de tempo') : h('span', { class: 'clock' }, icon('clock'), timeEl)),
    !unlimited && h('div', { class: 'progress' }, bar)
  );

  if (type === 'draw') {
    if (!g.draft?.drawing) g.draft = { drawing: { aspect: chooseAspect(), strokes: [] } };
    const drawing = g.draft.drawing;
    const word = page.text;

    const box = h('div', { class: 'pad-box' });
    let isFull = false;
    const screen = h('main', { class: 'screen task' });
    const fsBtn = h('button', { class: 'icon-btn', 'aria-label': 'Ecrã completo', onClick: () => { isFull = !isFull; screen.classList.toggle('full', isFull); fsBtn.innerHTML = ''; fsBtn.append(icon(isFull ? 'shrink' : 'expand')); fsBtn.setAttribute('aria-label', isFull ? 'Sair do ecrã completo' : 'Ecrã completo'); } }, icon('expand'));
    const doneBtn = h('button', { class: 'btn blue', onClick: finish }, 'Já está');

    // barra de ferramentas
    const swatches = COLORS.map(([hex, label], i) => h('button', { type: 'button', class: 'swatch' + (i === 0 ? ' on' : ''), style: { background: hex }, 'aria-label': label, 'aria-pressed': String(i === 0),
      onClick: () => { pad.setColor(hex); setTool('pen'); swatches.forEach((s, j) => { s.classList.toggle('on', j === i); s.setAttribute('aria-pressed', String(j === i)); }); } }));
    const penB = h('button', { type: 'button', class: 'tool on', 'aria-label': 'Lápis', 'aria-pressed': 'true', onClick: () => setTool('pen') }, icon('pen'));
    const eraB = h('button', { type: 'button', class: 'tool', 'aria-label': 'Borracha', 'aria-pressed': 'false', onClick: () => setTool('eraser') }, icon('eraser'));
    const thinB = h('button', { type: 'button', class: 'tool on', 'aria-label': 'Traço fino', 'aria-pressed': 'true', onClick: () => setWide(false) }, h('i', { class: 'dot-s' }));
    const thickB = h('button', { type: 'button', class: 'tool', 'aria-label': 'Traço grosso', 'aria-pressed': 'false', onClick: () => setWide(true) }, h('i', { class: 'dot-l' }));
    const undoB = h('button', { type: 'button', class: 'tool', 'aria-label': 'Desfazer', onClick: () => { pad.undo(); } }, icon('undo'));
    const clearB = h('button', { type: 'button', class: 'tool', 'aria-label': 'Limpar tudo', onClick: () => { pad.clear(); } }, icon('trash'));
    function setTool(t) { pad.setEraser(t === 'eraser'); penB.classList.toggle('on', t === 'pen'); eraB.classList.toggle('on', t === 'eraser'); penB.setAttribute('aria-pressed', String(t === 'pen')); eraB.setAttribute('aria-pressed', String(t === 'eraser')); }
    function setWide(w) { pad.setWide(w); thinB.classList.toggle('on', !w); thickB.classList.toggle('on', w); thinB.setAttribute('aria-pressed', String(!w)); thickB.setAttribute('aria-pressed', String(w)); }

    const toolbar = h('div', { class: 'toolbar' },
      h('div', { class: 'swatches' }, swatches),
      h('div', { class: 'tools' }, penB, eraB, h('span', { class: 'sep' }), thinB, thickB, h('span', { class: 'grow' }), undoB, clearB)
    );

    screen.append(
      header,
      h('div', { class: 'wordrow' }, h('span', { class: 'muted' }, 'Desenha:'), h('span', { class: 'hand word-hl' }, word), fsBtn),
      h('div', { class: 'fullbar' },
        h('button', { class: 'icon-btn', 'aria-label': 'Sair do ecrã completo', onClick: () => fsBtn.click() }, icon('shrink')),
        h('span', { class: 'hand word-hl' }, word),
        h('span', { class: 'grow' }),
        !unlimited && timeEl2,
        h('button', { class: 'chip-done', onClick: finish }, 'Já está')
      ),
      box,
      toolbar,
      doneBtn
    );
    root.replaceChildren(screen);
    pad = new DrawingPad(box, { drawing, onChange: () => { dirty = true; } });
    cleanups.push(() => pad.destroy());
  } else {
    const drawing = page.drawing;
    const box = h('div', { class: 'pad-box view' });
    const canvas = h('canvas', { role: 'img', 'aria-label': 'Desenho de outro jogador' });
    const frame = h('div', { class: 'pad-frame' }, canvas);
    box.append(frame);
    const input = h('input', { id: 'palpite', class: 'input big', type: 'text', maxlength: 30, autocomplete: 'off', autocapitalize: 'sentences', placeholder: 'Escreve o teu palpite',
      value: g.draft?.text ?? '', onInput: (e) => { g.draft = { text: e.target.value }; dirty = true; },
      onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); finish(); } } });
    const screen = h('main', { class: 'screen task guess' },
      header,
      h('h1', { class: 'title sm' }, 'O que é isto?'),
      box,
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'palpite' }, 'O teu palpite'), input),
      h('button', { class: 'btn blue', onClick: finish }, 'Entregar palpite')
    );
    root.replaceChildren(screen);
    const fit = () => {
      const bw = box.clientWidth, bh = box.clientHeight;
      if (!bw || !bh) return;
      const w = Math.floor(Math.min(bw, bh / drawing.aspect));
      frame.style.width = w + 'px'; frame.style.height = Math.floor(w * drawing.aspect) + 'px';
      renderDrawing(canvas, drawing, w);
    };
    const ro = new ResizeObserver(fit); ro.observe(box); fit();
    cleanups.push(() => ro.disconnect());
  }

  tick();
  return () => { cleanups.forEach((f) => f()); };
}
