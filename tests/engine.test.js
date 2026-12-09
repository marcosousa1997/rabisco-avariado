import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stepsFor, holder, bookFor, stepType, drawCard, normalize, sameGuess,
  newRound, setWord, addPage, scoreRound, sample, P_CATEGORIA, P_LIVRE,
  finalHit, pairHit, finalKey, pairKey
} from '../src/engine.js';
import { WORDS, BONUS_CATEGORIES } from '../src/words.js';

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

for (const short of [false, true]) {
  for (const n of range(2, 12)) {
    test(`atribuição: ${n} jogadores${short ? ' (livros curtos)' : ''}`, () => {
      const K = stepsFor(n, short);
      assert.equal(K % 2, 0, 'nº de passos par');
      assert.ok(K >= 2 && K <= n);
      assert.equal(stepType(K - 1), 'guess', 'último passo é palpite');

      for (let s = 0; s < K; s++) {
        const owners = new Set();
        const holders = new Set();
        for (let b = 0; b < n; b++) {
          const p = holder(n, b, s);
          holders.add(p);
          owners.add(bookFor(n, p, s));
          assert.equal(bookFor(n, p, s), b, 'bookFor é o inverso de holder');
        }
        assert.equal(holders.size, n, `passo ${s}: todos os jogadores têm exatamente um livro`);
        assert.equal(owners.size, n, `passo ${s}: todos os livros têm um jogador`);
      }

      for (let b = 0; b < n; b++) {
        const seen = [];
        for (let s = 0; s < K; s++) seen.push(holder(n, b, s));
        assert.equal(new Set(seen).size, K, `livro ${b}: ninguém repete o mesmo livro`);
        // Número ímpar: o dono nunca volta a ver o seu livro. Número par: desenha-o logo no passo 0.
        if (n % 2 === 1) assert.ok(!seen.includes(b), 'dono não vê o livro num nº ímpar');
        else { assert.equal(seen[0], b); assert.ok(!seen.slice(1).includes(b)); }
      }
    });
  }
}

test('ronda completa simulada: cada livro com 1+K páginas, a alternar e a acabar em palpite', () => {
  for (const n of range(2, 12)) {
    const round = newRound(Array.from({ length: n }), { short: false });
    for (let b = 0; b < n; b++) setWord(round, b, 'palavra ' + b);
    for (let s = 0; s < round.steps; s++) {
      for (let p = 0; p < n; p++) addPage(round, n, p, s, stepType(s) === 'draw' ? { aspect: 1.3, strokes: [] } : 'x');
    }
    for (const book of round.books) {
      assert.equal(book.pages.length, 1 + round.steps);
      assert.equal(book.pages[0].type, 'word');
      book.pages.slice(1).forEach((pg, i) => assert.equal(pg.type, i % 2 === 0 ? 'draw' : 'guess'));
      assert.equal(book.pages.at(-1).type, 'guess');
      // Nº par: o dono escreve a palavra e desenha-a (2 páginas, 1 autor); todos os outros autores são distintos.
      assert.equal(new Set(book.pages.map((x) => x.by)).size, book.pages.length - (n % 2 === 0 ? 1 : 0), 'autores distintos');
    }
  }
});

test('stepsFor: valores esperados', () => {
  assert.equal(stepsFor(2), 2); assert.equal(stepsFor(3), 2); assert.equal(stepsFor(4), 4);
  assert.equal(stepsFor(5), 4); assert.equal(stepsFor(6), 6); assert.equal(stepsFor(7), 6);
  assert.equal(stepsFor(8, true), 4); assert.equal(stepsFor(3, true), 2);
  assert.throws(() => stepsFor(1));
});

test('normalização de palpites', () => {
  assert.ok(sameGuess('Pastel de Nata', 'pastel de nata'));
  assert.ok(sameGuess('o farol', 'Farol'));
  assert.ok(sameGuess('Guarda-chuva', 'guarda chuva'));
  assert.ok(sameGuess('Óculos', 'oculos'));
  assert.ok(sameGuess('bolachas', 'Bolacha'));
  assert.ok(!sameGuess('', ''));
  assert.ok(!sameGuess('gato', 'cão'));
  assert.equal(normalize('  Um  Cão!! '), 'cao');
});

test('lista de palavras: sem duplicados e sem entradas vazias', () => {
  const all = WORDS.flatMap((c) => c.palavras);
  assert.ok(all.length >= 300, 'pelo menos 300 palavras, tem ' + all.length);
  const seen = new Map();
  for (const w of all) {
    assert.ok(w.trim().length > 1);
    const k = normalize(w);
    assert.ok(!seen.has(k), `duplicada: ${w}`);
    seen.set(k, true);
  }
  assert.ok(BONUS_CATEGORIES.length >= 8);
});

test('cartão: 4 opções distintas, no máximo 1 bónus, probabilidades razoáveis', () => {
  let seed = 7;
  const rng = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  let cat = 0, free = 0;
  const N = 20000;
  for (let i = 0; i < N; i++) {
    const c = drawCard(rng);
    assert.equal(c.length, 4);
    assert.equal(new Set(c.map((o) => o.text)).size, 4);
    const bonus = c.filter((o) => o.kind !== 'word');
    assert.ok(bonus.length <= 1);
    if (bonus[0]?.kind === 'cat') cat++;
    if (bonus[0]?.kind === 'free') free++;
  }
  assert.ok(Math.abs(cat / N - P_CATEGORIA) < 0.02, 'categoria ~' + cat / N);
  assert.ok(Math.abs(free / N - P_LIVRE) < 0.02, 'livre ~' + free / N);
});

test('cartão: não repete palavras já usadas', () => {
  const used = new Set(WORDS.flatMap((c) => c.palavras).slice(0, 200));
  for (let i = 0; i < 200; i++) {
    for (const o of drawCard(Math.random, used)) if (o.kind === 'word') assert.ok(!used.has(o.text));
  }
});

test('sample: k distintos e sem exceder o tamanho', () => {
  assert.equal(sample([1, 2, 3], 5).length, 3);
  assert.equal(new Set(sample(range(1, 50), 10)).size, 10);
});

test('pontuação: palavra certa dá 1 ponto ao dono; competitivo conta palpites e desenhos', () => {
  const n = 3;
  const round = newRound(Array.from({ length: n }));
  setWord(round, 0, 'Farol');
  // livro 0: passo 0 desenha jogador 1, passo 1 adivinha jogador 2 (acerta)
  addPage(round, n, 1, 0, { aspect: 1.3, strokes: [] });
  addPage(round, n, 2, 1, 'o farol');
  setWord(round, 1, 'Gato'); addPage(round, n, 2, 0, { aspect: 1.3, strokes: [] }); addPage(round, n, 0, 1, 'cão');
  setWord(round, 2, 'Sol'); addPage(round, n, 0, 0, { aspect: 1.3, strokes: [] }); addPage(round, n, 1, 1, 'sol');
  assert.deepEqual(scoreRound(round, n, { mode: 'amigavel' }), [1, 0, 1]);
  assert.deepEqual(scoreRound(round, n, { mode: 'competitivo' }), [2, 2, 2]);
  const v = scoreRound(round, n, { mode: 'amigavel', votes: { 0: { drawing: 1, guess: 2 } } });
  assert.deepEqual(v, [1, 1, 2]);
});

test('moderador: aceitar um palpite parecido muda a pontuação e a avaliação automática', () => {
  const n = 3;
  const round = newRound(Array.from({ length: n }));
  setWord(round, 0, 'Pastel de nata');
  addPage(round, n, 1, 0, { aspect: 1.3, strokes: [] });
  addPage(round, n, 2, 1, 'pastel de nada'); // mal escrito
  const book = round.books[0];
  assert.deepEqual(finalHit(book, {}), { auto: false, hit: false });
  assert.deepEqual(scoreRound(round, n, { mode: 'amigavel' }), [0, 0, 0]);
  // grupo aceita
  const judge = { [finalKey(book)]: true };
  assert.deepEqual(finalHit(book, judge), { auto: false, hit: true });
  assert.deepEqual(scoreRound(round, n, { mode: 'amigavel', judge }), [1, 0, 0]);
  // competitivo: com 1 só palpite (i=2, último) a decisão final vale também para o par
  assert.equal(pairKey(book, 2), finalKey(book));
  assert.deepEqual(scoreRound(round, n, { mode: 'competitivo', judge }), [1, 1, 1]);
  // o grupo recusa um palpite que o texto deu por certo
  setWord(round, 1, 'Sol'); addPage(round, n, 2, 0, { aspect: 1.3, strokes: [] }); addPage(round, n, 0, 1, 'o sol');
  const b1 = round.books[1];
  assert.equal(finalHit(b1, {}).hit, true);
  assert.equal(finalHit(b1, { [finalKey(b1)]: false }).hit, false);
});

test('moderador: em livros longos o par (palpite vs palavra anterior) tem chave própria', () => {
  const n = 4;
  const round = newRound(Array.from({ length: n }));
  setWord(round, 0, 'Farol');
  addPage(round, n, 0, 0, { aspect: 1.3, strokes: [] });
  addPage(round, n, 1, 1, 'farol');
  addPage(round, n, 2, 2, { aspect: 1.3, strokes: [] });
  addPage(round, n, 3, 3, 'barco');
  const b = round.books[0];
  assert.equal(pairKey(b, 2), '0:2');
  assert.equal(pairKey(b, 4), '0:4');
  assert.equal(pairHit(b, 2, {}).hit, true);
  assert.equal(pairHit(b, 4, {}).hit, false);
  assert.equal(pairHit(b, 4, { '0:4': true }).hit, true);
});

// --- verificação da categoria bónus ---
import { checkBonus, catHit, catKey } from '../src/engine.js';
import { test as t2 } from 'node:test';
import assert2 from 'node:assert/strict';

t2('checkBonus: reconhece, pede confirmação ou recusa', () => {
  assert2.equal(checkBonus('Um tipo de fruta', 'Maçã'), 'ok');
  assert2.equal(checkBonus('Um tipo de fruta', 'pitaia vermelha'), 'ok');
  assert2.equal(checkBonus('Uma profissão', 'Cabeleireira'), 'ok');
  assert2.equal(checkBonus('Um animal do mar', 'polvos'), 'ok');
  assert2.equal(checkBonus('Um tipo de fruta', 'ornitorrinco'), 'unknown');
  assert2.equal(checkBonus('Um tipo de fruta', 'a'), 'bad');
  assert2.equal(checkBonus('Um tipo de fruta', 'tipo de fruta'), 'bad');
});

t2('catHit: só pergunta ao grupo quando o jogador confirmou; "não pertence" tira o ponto do dono', () => {
  const book = { owner: 0, pages: [{ type: 'word', by: 0, text: 'ornitorrinco', cat: 'Um animal do mar', ver: 'self' }, { type: 'draw', by: 1, drawing: { aspect: 1, strokes: [] } }, { type: 'guess', by: 0, text: 'ornitorrinco' }] };
  assert2.equal(catHit(book, {}), true);
  assert2.equal(catHit({ owner: 0, pages: [{ ...book.pages[0], ver: 'auto' }] }, {}), null);
  const pts = (judge) => scoreRound({ books: [book] }, 2, { mode: 'amigavel', judge });
  assert2.equal(pts({})[0], 1);
  assert2.equal(pts({ [catKey(book)]: false })[0], 0);
});

import { scoreDetail, groupDetail, awardStats, mergeAwardStats } from '../src/engine.js';
test('scoreDetail explica cada ponto e bate com scoreRound', () => {
  const book = { owner: 0, pages: [
    { type: 'word', by: 0, text: 'Gato' }, { type: 'draw', by: 1, drawing: { aspect: 1, strokes: [] } },
    { type: 'guess', by: 2, text: 'gato' }, { type: 'draw', by: 3, drawing: { aspect: 1, strokes: [] } }, { type: 'guess', by: 0, text: 'cão' }] };
  const round = { books: [book] };
  const d = scoreDetail(round, 4, { mode: 'competitivo' });
  assert.deepEqual(d.map((l) => l.reduce((t, r) => t + r.pts, 0)), scoreRound(round, 4, { mode: 'competitivo' }));
  assert.deepEqual(groupDetail(d[2]).map((g) => g.kind), ['guess']);
  assert.deepEqual(groupDetail(d[1]).map((g) => g.kind), ['draw']);
  const s = awardStats([{ round, judge: {} }], 4);
  assert.deepEqual(s.picasso, [1]);
  assert.deepEqual(s.detective, [2]);
  assert.equal(s.worst.owner, 0);
  const m = mergeAwardStats([s, s], 4);
  assert.equal(m.drawHits[1], 2);
});
