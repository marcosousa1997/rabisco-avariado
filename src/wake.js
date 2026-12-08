// Mantém o ecrã ligado durante o jogo (quando o browser deixa). No iOS pode falhar:
// por isso o jogo nunca depende disto (prazos absolutos + rascunhos guardados).
let lock = null;
let wanted = false;

async function acquire() {
  try {
    if (!wanted || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
  } catch { /* sem permissão ou não suportado */ }
}

export function keepAwake(on) {
  wanted = on;
  if (on) acquire();
  else { lock?.release?.().catch?.(() => {}); lock = null; }
}

document.addEventListener('visibilitychange', () => { if (wanted && !lock) acquire(); });
