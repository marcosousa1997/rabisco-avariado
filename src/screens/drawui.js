// Ecrãs de desenhar e de adivinhar, partilhados pelo modo à mesa e pelo online.
import { h, icon, timerRing } from '../ui.js';
import { COLORS, DrawingPad, renderDrawing } from '../draw.js';
import { play, buzz } from '../sfx.js';
import { catColor } from '../palette.js';
import { moment } from '../moment.js';

const TAPE = () => [h('span', { class: 'tape tl', 'aria-hidden': 'true' }), h('span', { class: 'tape tr', 'aria-hidden': 'true' })];

/**
 * opts: { type: 'draw'|'guess', stepLabel, word, drawing, input (desenho a adivinhar), text,
 *         total (ms, 0 = sem limite), onChange(), onText(t), onDone(auto) }
 * Devolve { screen, mount(), setLeft(ms), destroy() }.
 */
export function taskUI(o) {
  const cleanups = [];
  const unlimited = !o.total;
  const ring = unlimited ? null : timerRing(58);
  const clock = unlimited ? h('span', { class: 'clock calm' }, 'Sem limite') : ring.el;
  let lastS = null, stamped = false;
  const fullClock = h('span', { class: 'full-clock' });
  const setLeft = (left) => {
    if (!ring) return;
    const s = ring.set(left, o.total);
    fullClock.textContent = s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : s + ' s';
    fullClock.classList.toggle('low', s <= 10);
    if (s !== lastS) {
      if (s <= 5 && s > 0) play('tick');
      if (s === 0 && !stamped) { stamped = true; moment({ img: o.type === 'draw' ? 'pousa-lapis' : 'tempo', title: o.type === 'draw' ? 'Pousa o lápis!' : 'Tempo!', tone: 'time', sound: 'stamp', ms: 1600 }); }
      lastS = s;
    }
  };

  if (o.type === 'draw') {
    let pad = null;
    const box = h('div', { class: 'pad-box taped' });
    const screen = h('main', { class: 'screen task draw' });
    let isFull = false;
    const fsBtn = h('button', { class: 'icon-btn', 'aria-label': 'Ecrã completo', onClick: () => { isFull = !isFull; screen.classList.toggle('full', isFull); fsBtn.replaceChildren(icon(isFull ? 'shrink' : 'expand')); fsBtn.setAttribute('aria-label', isFull ? 'Sair do ecrã completo' : 'Ecrã completo'); } }, icon('expand'));
    const pencils = COLORS.map(([hex, label], i) => h('button', { type: 'button', class: 'pencil' + (i === 0 ? ' on' : ''), style: { '--c': hex }, 'aria-label': label, 'aria-pressed': String(i === 0),
      onClick: () => { pad.setColor(hex); setTool('pen'); pencils.forEach((p, j) => { p.classList.toggle('on', j === i); p.setAttribute('aria-pressed', String(j === i)); }); play('pop'); } }));
    const eraB = h('button', { type: 'button', class: 'tool eraser', 'aria-label': 'Borracha', 'aria-pressed': 'false', onClick: () => setTool(pad.eraser ? 'pen' : 'eraser') }, icon('eraser'));
    const thinB = h('button', { type: 'button', class: 'tool on', 'aria-label': 'Traço fino', 'aria-pressed': 'true', onClick: () => setWide(false) }, h('i', { class: 'dot-s' }));
    const thickB = h('button', { type: 'button', class: 'tool', 'aria-label': 'Traço grosso', 'aria-pressed': 'false', onClick: () => setWide(true) }, h('i', { class: 'dot-l' }));
    function setTool(t) { pad.setEraser(t === 'eraser'); eraB.classList.toggle('on', t === 'eraser'); eraB.setAttribute('aria-pressed', String(t === 'eraser')); pencils.forEach((p) => p.classList.toggle('dim', t === 'eraser')); }
    function setWide(w) { pad.setWide(w); thinB.classList.toggle('on', !w); thickB.classList.toggle('on', w); thinB.setAttribute('aria-pressed', String(!w)); thickB.setAttribute('aria-pressed', String(w)); }
    const tools = h('div', { class: 'drawtools' },
      h('div', { class: 'pencils', role: 'group', 'aria-label': 'Cores' }, pencils),
      h('div', { class: 'tools' }, thinB, thickB, eraB, h('span', { class: 'grow' }),
        h('button', { type: 'button', class: 'tool', 'aria-label': 'Desfazer', onClick: () => pad.undo() }, icon('undo')),
        h('button', { type: 'button', class: 'tool', 'aria-label': 'Limpar tudo', onClick: () => pad.clear() }, icon('trash'))));
    screen.append(
      h('div', { class: 'task-top' },
        h('div', { class: 'wordcard' }, h('small', null, `DESENHA · ${o.stepLabel}`), h('b', { class: 'hand' + (o.word.length > 16 ? ' xl' : o.word.length > 11 ? ' lg' : '') }, o.word), o.hint && h('span', { class: 'wc-cat', style: { '--wc': catColor(o.hint) } }, o.hint)),
        clock, fsBtn),
      h('div', { class: 'fullbar' },
        h('button', { class: 'icon-btn', 'aria-label': 'Sair do ecrã completo', onClick: () => fsBtn.click() }, icon('shrink')),
        h('span', { class: 'hand word-hl' }, o.word), h('span', { class: 'grow' }), unlimited ? null : fullClock,
        h('button', { class: 'chip-done', onClick: () => o.onDone(false) }, 'Já está')),
      box, tools,
      h('button', { class: 'btn blue', onClick: () => o.onDone(false) }, 'Já está'));
    return {
      screen, setLeft,
      mount() {
        pad = new DrawingPad(box, { drawing: o.drawing, onChange: o.onChange, adapt: true });
        box.firstChild?.append(...TAPE());
        if (o.hint) box.querySelectorAll('.tape').forEach((t) => { t.style.background = catColor(o.hint) + 'D9'; });
        cleanups.push(() => pad.destroy());
      },
      destroy() { cleanups.forEach((f) => f()); }
    };
  }

  // adivinhar
  const dr = o.input && o.input.strokes ? o.input : { aspect: 1, strokes: [] };
  const box = h('div', { class: 'pad-box view taped' });
  const canvas = h('canvas', { role: 'img', 'aria-label': 'Desenho de outro jogador' });
  const frame = h('div', { class: 'pad-frame' }, canvas, ...TAPE());
  box.append(frame);
  if (o.hint) frame.querySelectorAll('.tape').forEach((t) => { t.style.background = catColor(o.hint) + 'D9'; });
  const inp = h('input', { id: 'palpite', class: 'input big', type: 'text', maxlength: 30, autocomplete: 'off', autocapitalize: 'sentences', placeholder: 'Escreve o teu palpite', value: o.text || '',
    onInput: (e) => o.onText(e.target.value), onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); o.onDone(false); } } });
  const screen = h('main', { class: 'screen task guess' },
    h('div', { class: 'task-top' }, h('div', { class: 'wordcard q' }, h('small', null, `ADIVINHA · ${o.stepLabel}`), h('b', { class: 'hand' }, 'O que é isto?'), o.hint && h('span', { class: 'wc-cat', style: { '--wc': catColor(o.hint) } }, 'Dica: ' + o.hint)), clock),
    box,
    h('div', { class: 'field' }, h('label', { class: 'label', for: 'palpite' }, 'O teu palpite'), inp),
    h('button', { class: 'btn blue', onClick: () => o.onDone(false) }, 'Entregar palpite'));
  return {
    screen, setLeft,
    mount() {
      const fit = () => {
        const bw = box.clientWidth - 16, bh = box.clientHeight - 16; if (bw <= 0 || bh <= 0) return;
        const w = Math.floor(Math.min(bw, bh / dr.aspect));
        frame.style.width = w + 'px'; frame.style.height = Math.floor(w * dr.aspect) + 'px';
        renderDrawing(canvas, dr, w);
      };
      const ro = new ResizeObserver(fit); ro.observe(box); fit(); cleanups.push(() => ro.disconnect());
      // teclado aberto (iOS não encolhe a página): a folha passa a ocupar só o espaço visível, com o desenho todo à vista
      const vv = window.visualViewport;
      if (vv) {
        const sync = () => {
          const kb = vv.height < window.innerHeight - 120;
          screen.classList.toggle('kb', kb);
          screen.style.height = kb ? vv.height + 'px' : '';
          screen.style.transform = kb ? `translateY(${vv.offsetTop}px)` : '';
          if (kb) window.scrollTo(0, 0);
        };
        vv.addEventListener('resize', sync); vv.addEventListener('scroll', sync);
        cleanups.push(() => { vv.removeEventListener('resize', sync); vv.removeEventListener('scroll', sync); });
      }
    },
    destroy() { cleanups.forEach((f) => f()); }
  };
}
