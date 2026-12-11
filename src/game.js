// Controlador do modo à mesa: transições de estado. Sem DOM.

import { S, persist } from './state.js';
import { newRound, setWord, addPage, stepType, drawCard, scoreDetail, awardStats } from './engine.js';

const go = () => { persist(); S.render(); };

export function cleanNames(names) {
  return names.map((n) => n.trim().replace(/\s+/g, ' ')).filter(Boolean);
}

export function startGame(setup) {
  const players = cleanNames(setup.names);
  S.game = {
    players,
    settings: { short: setup.short, rounds: setup.rounds, drawSec: setup.drawSec, guessSec: setup.guessSec, scoring: setup.scoring, hint: !!setup.hint },
    roundNo: 1,
    totals: players.map(() => 0),
    roundPts: null,
    used: [],
    round: newRound(players, { short: setup.short }),
    stage: 'words', // 'words' | 'play'
    step: 0,
    turn: 0,
    phase: 'pass', // 'pass' | 'word' | 'task' | 'reveal' | 'scores'
    card: null,
    deadline: null,
    draft: null,
    reveal: { book: 0, shown: 1 },
    votes: {},
    judge: {}
  };
  S.view = 'game';
  go();
}

export function abandonGame() {
  S.game = null;
  S.view = 'home';
  go();
}

export function resumeGame() {
  if (S.game) { S.view = 'game'; go(); }
}

/** O que muda quando o jogador abre a sua vez (sem aplicar). */
export function prepareTurn() {
  const g = S.game;
  if (g.stage === 'words') {
    // o cartão é sorteado uma única vez por vez: largar o botão a meio e voltar a segurar mostra as mesmas palavras
    const key = g.roundNo + ':' + g.turn;
    if (!g.preCard || g.preCard.key !== key) { g.preCard = { key, card: drawCard(Math.random, new Set(g.used)) }; persist(); }
    return { phase: 'word', card: g.preCard.card };
  }
  const sec = stepType(g.step) === 'draw' ? g.settings.drawSec : g.settings.guessSec;
  return { phase: 'task', sec, draft: null };
}

/** Aplica a vez (a pré-visualização usa o mesmo `patch` para mostrar o ecrã igual). */
export function applyTurn(patch) {
  const g = S.game;
  const { sec, ...rest } = patch;
  Object.assign(g, rest);
  if (rest.phase === 'task') g.deadline = sec > 0 ? Date.now() + sec * 1000 : null; // 0 = sem limite de tempo
}

/** O jogador tocou e segurou no ecrã de passagem: mostra a sua vez. */
export function enterTurn(patch) {
  applyTurn(patch || prepareTurn());
  go();
}

function advanceTurn() {
  const g = S.game;
  const n = g.players.length;
  g.turn += 1;
  g.draft = null;
  g.deadline = null;
  g.card = null;
  g.preCard = null;
  if (g.turn >= n) {
    g.turn = 0;
    if (g.stage === 'words') {
      g.stage = 'play';
      g.step = 0;
    } else {
      g.step += 1;
      if (g.step >= g.round.steps) {
        g.phase = 'reveal';
        g.reveal = { book: 0, shown: 1 };
        g.votes = {};
        g.judge = {};
        return;
      }
    }
  }
  g.phase = 'pass';
}

export function submitWord(text, meta = {}) {
  const g = S.game;
  const word = String(text).trim();
  setWord(g.round, g.turn, word, meta);
  g.used.push(word);
  advanceTurn();
  go();
}

export function submitTask(content) {
  const g = S.game;
  addPage(g.round, g.players.length, g.turn, g.step, content);
  advanceTurn();
  go();
}

// --- Revelação ---

export function revealNext() {
  const g = S.game;
  const book = g.round.books[g.reveal.book];
  if (g.reveal.shown < book.pages.length) g.reveal.shown += 1;
  go();
}

export function setVote(owner, kind, player) {
  const g = S.game;
  const v = (g.votes[owner] ||= { drawing: null, guess: null });
  v[kind] = v[kind] === player ? null : player;
  go();
}

/** Moderador aceita (ou recusa) um palpite. `auto` é o que o texto decidiu sozinho. */
export function toggleJudge(key, auto) {
  const g = S.game;
  g.judge ||= {};
  const current = typeof g.judge[key] === 'boolean' ? g.judge[key] : auto;
  const next = !current;
  if (next === auto) delete g.judge[key];
  else g.judge[key] = next;
  go();
}

export function nextBook() {
  const g = S.game;
  if (g.reveal.book + 1 < g.round.books.length) {
    g.reveal = { book: g.reveal.book + 1, shown: 1 };
  } else {
    const n = g.players.length;
    const detail = g.settings.scoring === 'off' ? g.players.map(() => [])
      : scoreDetail(g.round, n, { mode: g.settings.scoring === 'competitivo' ? 'competitivo' : 'amigavel', votes: g.votes, judge: g.judge });
    g.roundDetail = detail;
    g.roundPts = detail.map((l) => l.reduce((t, r) => t + r.pts, 0));
    const st = awardStats([{ round: g.round, judge: g.judge }], n);
    (g.awards ||= []).push({ drawHits: st.drawHits, guessHits: st.guessHits, worst: st.worst });
    g.totals = g.totals.map((t, i) => t + g.roundPts[i]);
    g.phase = 'scores';
  }
  go();
}

export function nextRound() {
  const g = S.game;
  g.roundNo += 1;
  g.round = newRound(g.players, { short: g.settings.short });
  g.stage = 'words';
  g.step = 0;
  g.turn = 0;
  g.phase = 'pass';
  g.roundPts = null;
  g.votes = {};
  g.judge = {};
  go();
}

export function playAgain() {
  const g = S.game;
  startGame({ names: g.players, ...g.settings });
}

export function estimateMinutes(n, short, drawSec, guessSec, rounds) {
  // Sem limite (0): estimativa com tempos típicos
  drawSec = drawSec || 75;
  guessSec = guessSec || 35;
  const k = short ? Math.min(n % 2 ? n - 1 : n, 4) : n % 2 ? n - 1 : n;
  const secs = n * ((k / 2) * (drawSec + 12) + (k / 2) * (guessSec + 12)) + n * 25;
  return Math.max(1, Math.round((secs * rounds) / 60));
}
