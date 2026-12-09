// Verificação da palavra escolhida na categoria bónus (usado no modo à mesa e no online).
import { h } from '../ui.js';
import { checkBonus, catHit } from '../engine.js';

/** Estado do cartão escolhido: se já se pode confirmar e que dados guardar com a palavra. */
export function evaluate(sel, extra, confirmed) {
  const text = extra.trim();
  if (sel.kind === 'word') return { can: true, meta: { hint: sel.cat }, chk: null };
  if (sel.kind === 'free') return { can: text.length > 0, meta: {}, chk: null };
  const chk = checkBonus(sel.text, text);
  return { can: chk === 'ok' || (chk === 'unknown' && confirmed), meta: { cat: sel.text, ver: chk === 'ok' ? 'auto' : 'self', hint: sel.text }, chk };
}

/** Mensagem por baixo do campo: encaixa, não encaixa, ou pede confirmação ao jogador. */
export function statusEl(sel, extra, confirmed, onConfirm) {
  if (sel.kind !== 'cat') return null;
  const text = extra.trim();
  const { chk } = evaluate(sel, extra, confirmed);
  const cat = sel.text.toLowerCase();
  if (!text) return h('p', { class: 'cat-note', role: 'status' }, `Escreve algo que seja ${cat}.`);
  if (chk === 'bad') return h('p', { class: 'cat-note bad', role: 'status' }, `Escreve uma palavra que seja ${cat}, não a própria categoria.`);
  if (chk === 'ok') return h('p', { class: 'cat-note ok', role: 'status' }, `✓ “${text}” encaixa em “${sel.text}”.`);
  return h('div', { class: 'cat-ask', role: 'status' },
    h('p', null, `Não conheço “${text}”. É mesmo ${cat}?`),
    h('button', { type: 'button', class: 'chip' + (confirmed ? ' on' : ''), 'aria-pressed': String(confirmed), onClick: onConfirm }, confirmed ? 'Sim, pertence ✓' : 'Sim, pertence'),
    h('p', { class: 'cat-note' }, 'No fim, o grupo vê a categoria e confirma.'));
}

/** Linha na revelação: o grupo confirma se a palavra pertence à categoria. */
export function catRow(book, judge, canEdit, onSet) {
  const pg = book.pages[0];
  const hit = catHit(book, judge);
  if (hit === null) return null;
  return h('div', { class: 'cat-row' },
    h('span', { class: 'label' }, `Categoria: ${pg.cat}`),
    canEdit
      ? h('div', { class: 'seg seg-sm', role: 'radiogroup', 'aria-label': 'A palavra pertence à categoria?' },
          h('button', { type: 'button', role: 'radio', 'aria-checked': String(hit), class: hit ? 'on' : '', onClick: () => { if (!hit) onSet(true); } }, 'Pertence'),
          h('button', { type: 'button', role: 'radio', 'aria-checked': String(!hit), class: !hit ? 'on' : '', onClick: () => { if (hit) onSet(false); } }, 'Não pertence'))
      : h('p', { class: 'sumline' }, hit ? 'O grupo aceitou a palavra' : 'O grupo não aceitou a palavra'));
}
