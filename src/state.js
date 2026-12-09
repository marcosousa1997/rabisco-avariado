// Estado global e persistência (localStorage). O jogo em curso sobrevive a recarregar a página.

const KEY = 'rabisco:v1';

export const DEFAULT_SETUP = {
  names: ['', ''],
  short: false,
  hint: false,
  rounds: 1,
  drawSec: 60,
  guessSec: 30,
  scoring: 'off' // 'off' | 'amigavel' | 'competitivo'
};

export const S = {
  view: 'home', // 'home' | 'rules' | 'setup' | 'game'
  setup: structuredClone(DEFAULT_SETUP),
  game: null,
  saveError: false,
  render: () => {}
};

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (d.setup) S.setup = { ...structuredClone(DEFAULT_SETUP), ...d.setup };
    if (d.game && d.game.players && d.game.round) {
      S.game = d.game;
      S.view = 'home'; // o jogador escolhe "Continuar"
    }
  } catch {
    /* estado corrompido: começa do zero */
  }
}

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ setup: S.setup, game: S.game }));
    S.saveError = false;
  } catch {
    S.saveError = true; // cheio ou bloqueado: o jogo continua em memória
  }
}
