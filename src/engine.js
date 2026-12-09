// Motor do jogo: funções puras, sem DOM nem rede.
// Os dois modos (à mesa e online) usam exatamente isto.
//
// Conceitos
//  - livro: pertence a um dono, começa com a palavra secreta (página 0)
//    e depois alterna entre desenho e palpite, terminando sempre num palpite.
//  - passo s (0..K-1): em cada passo cada jogador trata de um livro diferente.
//    Passo par = desenhar, passo ímpar = adivinhar.

import { WORDS, BONUS_CATEGORIES, bonusList } from './words.js';

export const P_CATEGORIA = 0.2;
export const P_LIVRE = 0.1;

/** Nº de passos de um livro (sempre par, para acabar num palpite). */
export function stepsFor(n, short = false) {
  if (n < 2) throw new Error('São precisos pelo menos 2 jogadores');
  const full = n % 2 === 0 ? n : n - 1;
  return short ? Math.min(full, 4) : full;
}

// Número par: o dono desenha primeiro a sua própria palavra (offset 0).
// Número ímpar: o primeiro a desenhar é o jogador à esquerda (offset 1).
function offsetFor(n) {
  return n % 2 === 0 ? 0 : 1;
}

/** Quem trata do livro `owner` no passo `step`. */
export function holder(n, owner, step) {
  return (owner + step + offsetFor(n)) % n;
}

/** Que livro (dono) recebe o jogador `player` no passo `step`. */
export function bookFor(n, player, step) {
  return (((player - step - offsetFor(n)) % n) + n) % n;
}

export function stepType(step) {
  return step % 2 === 0 ? 'draw' : 'guess';
}

/** Tira `k` elementos distintos de `arr` (Fisher-Yates parcial). */
export function sample(arr, k, rng = Math.random) {
  const a = arr.slice();
  const out = [];
  for (let i = 0; i < k && a.length; i++) {
    const j = Math.floor(rng() * a.length);
    out.push(a.splice(j, 1)[0]);
  }
  return out;
}

/**
 * Cartão de palavras: 4 opções. No máximo 1 bónus (categoria ou palavra livre).
 * `used` é um Set de palavras já usadas no jogo (para não repetir).
 */
export function drawCard(rng = Math.random, used = new Set()) {
  const pool = [];
  for (const cat of WORDS) {
    for (const w of cat.palavras) if (!used.has(w)) pool.push({ kind: 'word', cat: cat.nome, text: w });
  }
  const card = sample(pool, 4, rng);
  const r = rng();
  const slot = Math.floor(rng() * 4);
  if (r < P_LIVRE) {
    card[slot] = { kind: 'free', text: 'À tua escolha', hint: 'Escreve a tua palavra' };
  } else if (r < P_LIVRE + P_CATEGORIA) {
    const [text, hint] = BONUS_CATEGORIES[Math.floor(rng() * BONUS_CATEGORIES.length)];
    card[slot] = { kind: 'cat', text, hint };
  }
  return card;
}

/** Normaliza um texto para comparar palpites: sem acentos, artigos nem plurais simples. */
export function normalize(s) {
  const base = String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const articles = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas']);
  while (base.length > 1 && articles.has(base[0])) base.shift();
  return base.map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)).join(' ');
}

export function sameGuess(a, b) {
  const x = normalize(a);
  const y = normalize(b);
  return x.length > 0 && x === y;
}

/** Cria uma ronda: um livro por jogador, ainda sem palavras. */
export function newRound(players, { short = false } = {}) {
  const n = players.length;
  return {
    steps: stepsFor(n, short),
    books: players.map((_, owner) => ({ owner, pages: [] }))
  };
}

/** Regista a palavra secreta do dono (página 0). */
export function setWord(round, owner, text, meta = {}) {
  const page = { type: 'word', by: owner, text: String(text).trim() };
  if (meta.cat) { page.cat = meta.cat; page.ver = meta.ver || 'self'; }
  if (meta.hint) page.hint = meta.hint; // categoria, para a dica opcional
  round.books[owner].pages = [page];
}

// --- Verificação da palavra escolhida na categoria bónus ---
// 'ok'      : reconhecida na lista da categoria
// 'unknown' : não reconhecida; o jogador confirma e o grupo decide no fim
// 'bad'     : vazia, demasiado curta ou repete a própria categoria
export function checkBonus(cat, word) {
  const w = normalize(word);
  if (w.length < 2) return 'bad';
  const catWords = normalize(String(cat).replace(/^(um|uma|algo que há na|algo que há no|algo que há em)\s+/i, ''));
  if (w === catWords || /categoria/.test(w)) return 'bad';
  const padded = ` ${w} `;
  const alt = w.length > 4 && /a$/.test(w) ? w.slice(0, -1) + 'o' : w;
  const paddedAlt = ` ${alt} `;
  for (const item of bonusList(cat)) {
    const n = normalize(item);
    if (n === w || n === alt || padded.includes(` ${n} `) || paddedAlt.includes(` ${n} `)) return 'ok';
  }
  return 'unknown';
}

/** Chave da decisão "a palavra pertence mesmo à categoria?" (só quando foi confirmada pelo jogador). */
export function catKey(book) {
  return `${book.owner}:cat`;
}

/** Palavra de categoria por confirmar pelo grupo? Devolve null se não se aplica. */
export function catHit(book, judge) {
  const w = book.pages[0];
  if (!w || !w.cat || w.ver !== 'self') return null;
  return decide(judge, catKey(book), true);
}

/** Acrescenta uma página (desenho ou palpite) ao livro certo para este jogador/passo. */
export function addPage(round, n, player, step, content) {
  const owner = bookFor(n, player, step);
  const type = stepType(step);
  const page = { type, by: player, step };
  if (type === 'draw') page.drawing = content ?? { aspect: 1.3, strokes: [] };
  else page.text = String(content ?? '').trim();
  round.books[owner].pages.push(page);
  return owner;
}

/** Texto que o jogador `player` deve usar no passo `step` (a palavra/palpite anterior) ou o desenho anterior. */
export function previousPage(round, n, player, step) {
  const owner = bookFor(n, player, step);
  const pages = round.books[owner].pages;
  return { owner, page: pages[pages.length - 1] };
}

// --- Avaliação do moderador ---
// O grupo pode aceitar um palpite parecido ou mal escrito (ou recusar um que o texto deu por certo).
// `judge` guarda só as decisões que diferem do automático: { chave: true|false }.

/** Chave da decisão "o último palpite chegou à palavra secreta?". */
export function finalKey(book) {
  return `${book.owner}:final`;
}

/** Chave da decisão "o palpite da página i bateu com a palavra/palpite que o desenho tentava mostrar?". */
export function pairKey(book, i) {
  return i === 2 && i === book.pages.length - 1 ? finalKey(book) : `${book.owner}:${i}`;
}

function decide(judge, key, auto) {
  const v = judge?.[key];
  return typeof v === 'boolean' ? v : auto;
}

/** O último palpite do livro conta como certo (palavra secreta)? Devolve também o valor automático. */
export function finalHit(book, judge) {
  const last = book.pages[book.pages.length - 1];
  const auto = !!last && last.type === 'guess' && book.pages.length > 1 && sameGuess(last.text, book.pages[0].text);
  return { auto, hit: decide(judge, finalKey(book), auto) };
}

/** O palpite da página i conta como certo em relação à página i-2? */
export function pairHit(book, i, judge) {
  const auto = sameGuess(book.pages[i].text, book.pages[i - 2].text);
  return { auto, hit: decide(judge, pairKey(book, i), auto) };
}

/**
 * Pontuação de uma ronda.
 *  - 'competitivo': 1 ponto por palpite que bate com a palavra anterior (e 1 ao autor do desenho
 *    que o permitiu), mais 1 ao dono se o último palpite for igual à palavra secreta.
 *  - 'amigavel': só o ponto do dono pela palavra certa; o resto vem de `votes`
 *    ({ [owner]: { drawing: jogador|null, guess: jogador|null } }).
 */
export function scoreRound(round, n, opts = {}) {
  return scoreDetail(round, n, opts).map((list) => list.reduce((t, r) => t + r.pts, 0));
}

/**
 * Igual a scoreRound, mas diz de onde vem cada ponto: para cada jogador, uma lista de
 * { kind: 'final'|'guess'|'draw'|'vote-draw'|'vote-guess', book: dono do livro, pts }.
 */
export function scoreDetail(round, n, { mode = 'amigavel', votes = {}, judge = {} } = {}) {
  const out = Array.from({ length: n }, () => []);
  const add = (p, kind, book) => { if (p >= 0 && p < n) out[p].push({ kind, book, pts: 1 }); };
  for (const book of round.books) {
    const pages = book.pages;
    if (pages.length < 2) continue;
    if (finalHit(book, judge).hit && catHit(book, judge) !== false) add(book.owner, 'final', book.owner);
    if (mode === 'competitivo') {
      for (let i = 2; i < pages.length; i++) {
        const p = pages[i];
        if (p.type !== 'guess') continue;
        if (pairHit(book, i, judge).hit) {
          add(p.by, 'guess', book.owner);
          add(pages[i - 1].by, 'draw', book.owner);
        }
      }
    } else {
      const v = votes[book.owner];
      if (v) {
        if (Number.isInteger(v.drawing)) add(v.drawing, 'vote-draw', book.owner);
        if (Number.isInteger(v.guess)) add(v.guess, 'vote-guess', book.owner);
      }
    }
  }
  return out;
}

/** Texto curto para cada tipo de ponto (agrupado: "palpite certo ×2 +2"). */
export const POINT_LABEL = {
  final: 'palavra chegou ao fim',
  guess: 'palpite certo',
  draw: 'desenho adivinhado',
  'vote-draw': 'melhor desenho (votos)',
  'vote-guess': 'melhor palpite (votos)'
};
export function groupDetail(list) {
  const m = new Map();
  for (const r of list) m.set(r.kind, (m.get(r.kind) || 0) + r.pts);
  return [...m].map(([kind, pts]) => ({ kind, pts, label: POINT_LABEL[kind] || kind }));
}

/**
 * Dados para os prémios do fim do jogo, somando várias rondas.
 * rounds: [{ round, judge }]. Devolve contagens por jogador e o livro mais "avariado".
 */
export function awardStats(rounds, n) {
  const drawHits = new Array(n).fill(0);
  const guessHits = new Array(n).fill(0);
  let worst = null;
  for (const { round, judge } of rounds) {
    for (const book of round.books) {
      const pages = book.pages;
      if (pages.length < 3) continue;
      let breaks = 0;
      for (let i = 2; i < pages.length; i++) {
        if (pages[i].type !== 'guess') continue;
        if (pairHit(book, i, judge).hit) { guessHits[pages[i].by] += 1; drawHits[pages[i - 1].by] += 1; }
        else breaks += 1;
      }
      const texts = pages.filter((p) => p.type !== 'draw').map((p) => p.text || '…');
      const final = finalHit(book, judge).hit;
      const score = breaks + (final ? 0 : 1) + new Set(texts.map(normalize)).size / 10;
      if (!final && (!worst || score > worst.score)) worst = { owner: book.owner, texts, score };
    }
  }
  const best = (arr) => { const m = Math.max(...arr); return m > 0 ? arr.map((v, i) => [v, i]).filter(([v]) => v === m).map(([, i]) => i) : []; };
  return { drawHits, guessHits, picasso: best(drawHits), detective: best(guessHits), worst };
}

/** Junta as estatísticas de prémios de várias rondas (cada uma vinda de awardStats). */
export function mergeAwardStats(list, n) {
  const drawHits = new Array(n).fill(0), guessHits = new Array(n).fill(0);
  let worst = null;
  for (const s of list) {
    if (!s) continue;
    (s.drawHits || []).forEach((v, i) => { if (i < n) drawHits[i] += v || 0; });
    (s.guessHits || []).forEach((v, i) => { if (i < n) guessHits[i] += v || 0; });
    if (s.worst && (!worst || s.worst.score > worst.score)) worst = s.worst;
  }
  const best = (arr) => { const m = Math.max(0, ...arr); return m > 0 ? arr.map((v, i) => [v, i]).filter(([v]) => v === m).map(([, i]) => i) : []; };
  return { drawHits, guessHits, picasso: best(drawHits), detective: best(guessHits), worst };
}
