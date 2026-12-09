// Modo online: menu, lobby, jogo sincronizado e revelação controlada pelo anfitrião.
import { S } from '../state.js';
import { h, icon, fmtTime, PLAYER_COLORS, PENCIL_SVG, codeTiles, podium, confetti } from '../ui.js';
import { flipTo } from '../flip.js';
import { api, watchRoom, ensureSession, friendly } from '../net.js';
import { drawCard, stepType, finalHit, pairHit, finalKey, pairKey, catKey, scoreRound } from '../engine.js';
import { evaluate, statusEl, catRow } from './catcheck.js';
import { COLORS, DrawingPad, chooseAspect, renderDrawing, replayDrawing } from '../draw.js';
import { shareBook } from '../share.js';
import { keepAwake } from '../wake.js';
import { SEG } from './setup.js';

const KEY = 'rabisco:online';
export const O = { code: null, name: '', prefill: '', totals: {} };

try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || '{}'), { prefill: '' }); } catch { /* */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ code: O.code, name: O.name, totals: O.totals })); } catch { /* */ } };

export const DEFAULT_ONLINE = { rounds: 1, drawSec: 60, guessSec: 30, wordSec: 40, scoring: 'off', short: false };

export function inviteLink(code) {
  return `${location.origin}${location.pathname}?sala=${code}`;
}

function toast(text) {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: 'toast', role: 'status' }, text);
  document.body.append(t);
  setTimeout(() => t.remove(), 3500);
}
const run = async (fn) => { try { return await fn(); } catch (e) { toast(friendly(e)); return undefined; } };

function leaveToMenu(msg) {
  O.code = null; O.totals = {}; save();
  if (msg) toast(msg);
  S.render();
}

// ---------------- entrada ----------------
export function online(root) {
  if (S.view !== 'online') return;
  if (!O.code) return menu(root);
  return room(root);
}

function menu(root) {
  let name = O.name;
  let code = O.prefill || '';
  let busy = false;
  const nameIn = h('input', { class: 'input', type: 'text', maxlength: 16, autocomplete: 'off', placeholder: 'O teu nome', value: name, id: 'oname',
    onInput: (e) => { name = e.target.value; O.name = name; save(); upd(); } });
  const codeIn = h('input', { class: 'input code-input', type: 'text', maxlength: 4, autocomplete: 'off', autocapitalize: 'characters', placeholder: 'CÓDIGO', value: code, id: 'ocode',
    onInput: (e) => { code = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); e.target.value = code; upd(); } });
  const create = h('button', { class: 'btn', onClick: async () => {
    busy = true; upd();
    const c = await run(async () => { await ensureSession(); return api.create(name.trim(), DEFAULT_ONLINE); });
    busy = false;
    if (c) { O.code = c; O.totals = {}; save(); S.render(); } else upd();
  } }, 'Criar sala');
  const join = h('button', { class: O.prefill ? 'btn' : 'btn btn-ghost', onClick: async () => {
    busy = true; upd();
    const r = await run(async () => { await ensureSession(); return api.join(code, name.trim()); });
    busy = false;
    if (r) { O.code = r.code; O.totals = {}; save(); S.render(); } else upd();
  } }, 'Entrar na sala');
  function upd() {
    const okName = name.trim().length > 0;
    create.disabled = !okName || busy;
    join.disabled = !okName || code.length !== 4 || busy;
  }
  root.replaceChildren(
    h('main', { class: 'screen scroll' },
      h('button', { class: 'back', onClick: () => { O.prefill = ''; S.view = 'home'; S.render(); } }, icon('back'), 'Voltar'),
      h('h1', { class: 'title' }, 'Salas online'),
      h('p', { class: 'lead sm' }, O.prefill ? `Foste convidado para a sala ${O.prefill}. Escreve o teu nome e entra.` : 'Cada pessoa joga no seu telemóvel. Sem contas: só um nome.'),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'oname' }, 'O teu nome'), nameIn),
      O.prefill
        ? [join, h('button', { class: 'btn btn-text', onClick: () => { O.prefill = ''; code = ''; S.render(); } }, 'Criar outra sala em vez disso'), create]
        : [create,
            h('div', { class: 'field' }, h('label', { class: 'label', for: 'ocode' }, 'Ou entra com um código'), codeIn),
            join]
    )
  );
  upd();
}

// ---------------- sala ----------------
function room(root) {
  const code = O.code;
  let st = null;
  let info = {};
  let mounted = null; // { key, api }
  let stopped = false;
  let advTimer = null;
  let lastAdv = 0;
  const cleanups = [];

  const offsetNow = () => Date.now() + (info.offset || 0);
  const deadlineMs = (s = st) => (s?.room.deadline ? Date.parse(s.room.deadline) : null);
  const ctx = {
    code,
    get st() { return st; },
    get host() { return st?.room.host === st?.me.uid; },
    nowMs: offsetNow,
    deadlineMs,
    refresh: () => watcher.refresh(),
    names: () => seatNames(st),
    root
  };

  const watcher = watchRoom(code, (s, i) => {
    if (stopped) return;
    info = { ...info, ...i };
    if (i.gone) return leaveToMenu('A sala já não existe.');
    if (i.notMember) {
      // reentrar automaticamente (ex.: recarregou a página e continua na sala)
      run(() => api.join(code, O.name || 'Jogador')).then((r) => { if (r) watcher.refresh(); else leaveToMenu(); });
      return;
    }
    if (!s) { drawBanner(); return; }
    st = s;
    drawBanner();
    route();
  });
  cleanups.push(() => watcher.stop());

  const banner = h('div', { class: 'conn', role: 'status' });
  banner.hidden = true;
  function drawBanner() { banner.hidden = info.online !== false; banner.textContent = 'Sem ligação. A tentar de novo…'; if (!banner.isConnected) document.body.prepend(banner); }
  cleanups.push(() => banner.remove());

  function keyFor() {
    const r = st.room;
    const spec = st.me.seat == null;
    if (r.phase === 'lobby') return 'lobby';
    if (spec && (r.phase === 'word' || r.phase === 'play')) return 'spec';
    if (r.phase === 'word') return `word:${r.round}:${st.task?.mine ? 'w' : 'a'}`;
    if (r.phase === 'play') return `play:${r.round}:${r.step}:${st.task?.mine ? 'w' : 'a'}`;
    if (r.phase === 'reveal') return `reveal:${r.round}`;
    return 'end';
  }

  function route() {
    const key = keyFor();
    if (mounted?.key !== key) {
      mounted?.api?.destroy?.();
      keepAwake(key.startsWith('word') || key.startsWith('play') || key.startsWith('reveal') || key === 'spec');
      const mk = key === 'lobby' ? lobby : key === 'spec' ? waiting
        : key.startsWith('word') ? (st.task?.mine ? waiting : wordScreen)
        : key.startsWith('play') ? (st.task?.mine ? waiting : taskScreen)
        : key.startsWith('reveal') ? revealScreen : endScreen;
      const first = !mounted;
      mounted = { key, api: (first ? mk(root, ctx, st) : flipTo(root, () => mk(root, ctx, st))) || {} };
    } else {
      mounted.api.update?.(st);
    }
    scheduleAdvance();
  }

  // Avanço automático: quando o prazo acaba, qualquer jogador pede ao servidor que avance (idempotente).
  function scheduleAdvance() {
    clearTimeout(advTimer);
    if (!st || !['word', 'play'].includes(st.room.phase)) return;
    const d = deadlineMs();
    if (!d) return;
    const wait = Math.max(0, d - offsetNow()) + 1500 + Math.random() * 2500;
    const step = st.room.step;
    advTimer = setTimeout(async function tryAdv() {
      if (stopped || !st || st.room.step !== step || !['word', 'play'].includes(st.room.phase)) return;
      if (Date.now() - lastAdv > 2500) { lastAdv = Date.now(); try { await api.advance(code, step); } catch { /* ainda cedo */ } watcher.refresh(); }
      advTimer = setTimeout(tryAdv, 3000);
    }, wait);
  }
  cleanups.push(() => clearTimeout(advTimer));

  root.replaceChildren(h('main', { class: 'screen' }, h('p', { class: 'lead' }, 'A ligar à sala…')));
  return () => { stopped = true; mounted?.api?.destroy?.(); cleanups.forEach((f) => f()); keepAwake(false); };
}

function seatNames(st) {
  const arr = [];
  for (const p of st.players) if (p.seat != null) arr[p.seat] = p.name;
  return arr;
}
const colorOf = (i) => PLAYER_COLORS[i % PLAYER_COLORS.length];
const dot = (p) => h('span', { class: 'dot', style: { background: colorOf(p.color) } }, (p.name[0] || '?').toUpperCase());

// ---------------- lobby ----------------
function lobby(root, ctx, st0) {
  let sig = '';
  let st = st0;
  let firstDraw = true;
  const draw = () => {
    const top = root.querySelector('main')?.scrollTop ?? 0;
    const r = st.room;
    const isHost = ctx.host;
    const s = { ...DEFAULT_ONLINE, ...r.settings };
    const set = (patch) => { const next = { ...s, ...patch }; next.wordSec = next.drawSec === 0 ? 0 : 40; run(() => api.settings(ctx.code, next)).then(() => ctx.refresh()); };
    const link = inviteLink(ctx.code);
    const hostP = st.players.find((p) => p.uid === r.host);
    root.replaceChildren(
      h('main', { class: 'screen scroll' },
        h('button', { class: 'back', onClick: async () => { await run(() => api.leave(ctx.code)); leaveToMenu(); } }, icon('back'), 'Sair da sala'),
        h('div', { class: 'code-card' }, h('p', { class: 'sumline' }, 'Código da sala'), codeTiles(ctx.code, firstDraw)),
        h('div', { class: 'row' },
          h('button', { class: 'btn btn-ghost', onClick: async () => {
            if (navigator.share) { try { await navigator.share({ title: 'Rabisco Avariado', text: `Entra na minha sala: ${ctx.code}`, url: link }); return; } catch { /* cancelado */ } }
            try { await navigator.clipboard.writeText(link); toast('Link copiado'); } catch { toast(link); }
          } }, 'Convidar'),
          h('button', { class: 'btn btn-ghost', onClick: async () => { try { await navigator.clipboard.writeText(ctx.code); toast('Código copiado'); } catch { toast(ctx.code); } } }, 'Copiar código')),
        h('h2', { class: 'label' }, `Jogadores · ${st.players.length}`),
        h('ol', { class: 'players cards' }, st.players.map((p) => h('li', { class: 'player' + (p.away ? ' away' : '') }, dot(p), h('span', { class: 'rname' }, p.name), p.uid === r.host && h('span', { class: 'tag' }, 'anfitrião'), p.uid === st.me.uid && h('span', { class: 'tag tag-you' }, 'tu')))),
        isHost
          ? h('div', { class: 'opts' },
              SEG('Rondas', [[1, '1'], [2, '2'], [3, '3']], s.rounds, (v) => set({ rounds: v })),
              SEG('Tempo para desenhar', [[45, '45 s'], [60, '60 s'], [90, '90 s'], [0, 'Sem limite']], s.drawSec, (v) => set({ drawSec: v })),
              SEG('Tempo para o palpite', [[20, '20 s'], [30, '30 s'], [45, '45 s'], [0, 'Sem limite']], s.guessSec, (v) => set({ guessSec: v })),
              SEG('Pontos', [['off', 'Sem pontos'], ['competitivo', 'Competitivo']], s.scoring === 'competitivo' ? 'competitivo' : 'off', (v) => set({ scoring: v })),
              h('label', { class: 'toggle' },
                h('span', { class: 'toggle-text' }, h('b', null, 'Livros curtos'), h('small', null, 'Cada livro passa só por 4 pessoas.')),
                h('input', { type: 'checkbox', checked: s.short, onChange: (e) => set({ short: e.target.checked }) })))
          : h('p', { class: 'sumline' }, `${s.rounds} ${s.rounds > 1 ? 'rondas' : 'ronda'} · desenho ${s.drawSec ? s.drawSec + ' s' : 'sem limite'} · palpite ${s.guessSec ? s.guessSec + ' s' : 'sem limite'}${s.scoring === 'competitivo' ? ' · com pontos' : ''}`),
        h('div', { class: 'grow' }),
        h('div', { class: 'sticky-bottom' },
          isHost
            ? [h('p', { class: 'note' }, st.players.length < 2 ? 'Espera por pelo menos mais uma pessoa.' : 'Quando estiverem todos, começa.'),
               h('button', { class: 'btn', disabled: st.players.length < 2, onClick: () => run(() => api.start(ctx.code)).then(() => ctx.refresh()) }, 'Começar o jogo')]
            : [h('p', { class: 'note' }, `À espera que ${hostP?.name ?? 'o anfitrião'} comece…`),
               hostP?.away && h('button', { class: 'btn btn-ghost', onClick: async () => { const ok = await run(() => api.takeHost(ctx.code)); toast(ok ? 'Agora és o anfitrião' : 'O anfitrião ainda está por aí'); ctx.refresh(); } }, 'O anfitrião sumiu. Assumir')])
      )
    );
    root.querySelector('main').scrollTop = top;
    firstDraw = false;
  };
  const sigOf = (s) => JSON.stringify([s.room.host, s.room.settings, s.players.map((p) => [p.uid, p.name, p.away])]);
  sig = sigOf(st); draw();
  return { update(s) { st = s; const n = sigOf(s); if (n !== sig) { sig = n; draw(); } } };
}

// ---------------- espera (entregue ou espetador) ----------------
function waiting(root, ctx, st0) {
  let st = st0;
  const timeEl = h('span', { class: 'time' });
  const list = h('ul', { class: 'waitlist' });
  const info = h('p', { class: 'sumline' });
  const actions = h('div', { class: 'stack' });
  const spec = st.me.seat == null;
  const iv = setInterval(tick, 500);
  function tick() {
    const d = ctx.deadlineMs();
    timeEl.textContent = d ? fmtTime(Math.max(0, Math.ceil((d - ctx.nowMs()) / 1000))) : '';
  }
  function fill() {
    const r = st.room;
    const players = st.players.filter((p) => p.seat != null);
    const done = new Set(st.done || []);
    const missing = players.filter((p) => !done.has(p.uid));
    info.textContent = `${players.length - missing.length} de ${players.length} entregaram`;
    list.replaceChildren(...missing.map((p) => h('li', { class: p.away ? 'away' : '' }, p.name + (p.away ? ' (ausente)' : ''))));
    const hostP = st.players.find((p) => p.uid === r.host);
    actions.replaceChildren(...[
      ctx.host && h('button', { class: 'btn btn-ghost', onClick: async () => { await run(() => api.advance(ctx.code, r.step)); ctx.refresh(); } }, 'Avançar para todos'),
      !ctx.host && hostP?.away && h('button', { class: 'btn btn-ghost', onClick: async () => { const ok = await run(() => api.takeHost(ctx.code)); toast(ok ? 'Agora és o anfitrião' : 'O anfitrião ainda está por aí'); ctx.refresh(); } }, 'O anfitrião sumiu. Assumir')
    ].filter(Boolean));
    tick();
  }
  const r0 = st.room;
  root.replaceChildren(
    h('main', { class: 'screen' },
      h('div', { class: 'topbar' }, h('span', null, `Ronda ${r0.round} de ${r0.settings.rounds || 1}`), r0.deadline ? h('span', { class: 'clock' }, icon('clock'), timeEl) : h('span', { class: 'clock calm' }, 'Sem limite de tempo')),
      h('div', { class: 'wait-body' },
        !spec && h('div', { class: 'wait-pencil', html: PENCIL_SVG }),
        h('h1', { class: 'title sm' }, spec ? 'A ver a partida' : 'Boa! Já entregaste.'),
        h('p', { class: 'lead sm' }, spec ? 'Entraste a meio. Juntas-te na próxima partida.' : 'À espera dos outros…'),
        info, list, actions))
  );
  fill();
  return { update(s) { st = s; fill(); }, destroy() { clearInterval(iv); } };
}

// ---------------- palavra ----------------
function wordScreen(root, ctx, st0) {
  let st = st0;
  let card = st.task.card;
  if (!card) { card = drawCard(); run(() => api.setCard(ctx.code, card)); }
  let picked = 0, extra = '', done = false, confirmed = false;
  const timeEl = h('span', { class: 'time' });
  let confirm;
  const valueOf = () => { const sel = card[picked]; return sel.kind === 'word' ? sel.text : extra.trim(); };
  const submit = async (auto) => {
    if (done) return; done = true;
    let text = valueOf();
    let sel = card[picked];
    let meta = evaluate(sel, extra, confirmed).meta;
    // fim do tempo sem uma escolha válida: usa a primeira palavra normal do cartão
    if (!text || !evaluate(sel, extra, confirmed).can) { sel = card.find((o) => o.kind === 'word') || card[0]; text = sel.text; meta = {}; }
    for (let i = 0; i < 6; i++) {
      try { await api.submit(ctx.code, -1, { text, kind: sel.kind, ...meta }); ctx.refresh(); return; } catch { await new Promise((r) => setTimeout(r, 1500)); }
      if (ctx.st.room.phase !== 'word') return;
    }
    done = false; if (!auto) toast('Sem ligação. Tenta outra vez.');
  };
  const iv = setInterval(() => {
    const d = ctx.deadlineMs();
    if (!d) { timeEl.textContent = ''; return; }
    const left = d - ctx.nowMs();
    timeEl.textContent = fmtTime(Math.ceil(left / 1000));
    if (left <= 0) submit(true);
  }, 400);
  const draw = () => {
    const top = root.querySelector('main')?.scrollTop ?? 0;
    const sel = card[picked];
    const needs = sel.kind !== 'word';
    const status = h('div', { class: 'cat-slot' });
    const refresh = () => {
      status.replaceChildren(...[statusEl(sel, extra, confirmed, () => { confirmed = !confirmed; refresh(); })].filter(Boolean));
      confirm.disabled = !evaluate(sel, extra, confirmed).can;
    };
    root.replaceChildren(
      h('main', { class: 'screen scroll' },
        h('div', { class: 'topbar' }, h('span', null, `Ronda ${st.room.round} de ${st.room.settings.rounds || 1}`), (ctx.deadlineMs() ? h('span', { class: 'clock' }, icon('clock'), timeEl) : h('span', { class: 'clock calm' }, 'Sem limite de tempo'))),
        h('h1', { class: 'title sm' }, 'Escolhe a tua palavra secreta'),
        h('p', { class: 'lead sm' }, 'Ninguém a vê até ao fim. É a primeira página do teu livro.'),
        h('div', { class: 'card' },
          h('div', { class: 'card-head' }, h('span', { class: 'hand' }, 'O teu cartão')),
          h('div', { class: 'opts-col', role: 'radiogroup', 'aria-label': 'Opções do cartão' },
            card.map((o, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === picked), class: 'opt' + (i === picked ? ' on' : '') + (o.kind !== 'word' ? ' bonus' : ''), onClick: () => { picked = i; extra = ''; confirmed = false; draw(); } },
              h('span', { class: 'opt-label' }, o.kind === 'word' ? o.cat : o.kind === 'cat' ? 'Bónus · categoria' : 'Bónus · palavra livre'),
              h('span', { class: 'hand opt-text' }, o.text)))),
          needs && h('div', { class: 'field' },
            h('label', { class: 'label', for: 'extra' }, sel.kind === 'cat' ? 'Qual? Escolhe uma' : 'A tua palavra'),
            h('input', { id: 'extra', class: 'input', type: 'text', maxlength: 30, autocomplete: 'off', placeholder: sel.hint, value: extra, onInput: (e) => { extra = e.target.value; confirmed = false; refresh(); } }), status)),
        h('div', { class: 'grow' }),
        h('div', { class: 'sticky-bottom' }, (confirm = h('button', { class: 'btn', disabled: !evaluate(sel, extra, confirmed).can, onClick: () => submit(false) }, 'Escolher')))
      )
    );
    root.querySelector('main').scrollTop = top;
    refresh();
    if (needs) root.querySelector('#extra')?.focus();
  };
  draw();
  return { update(s) { st = s; }, destroy() { clearInterval(iv); } };
}

// ---------------- desenhar / adivinhar ----------------
function taskScreen(root, ctx, st0) {
  let st = st0;
  const r = st.room;
  const step = r.step;
  const type = stepType(step);
  const input = st.task.input || {};
  const draftKey = `rabisco:od:${ctx.code}:${r.round}:${step}`;
  const cleanups = [];
  let pad = null, finished = false, dirty = false, drawing = null, text = '';
  try { const d = JSON.parse(localStorage.getItem(draftKey) || 'null'); if (d) { drawing = d.drawing || null; text = d.text || ''; } } catch { /* */ }
  const saveDraft = () => { if (!dirty) return; try { localStorage.setItem(draftKey, JSON.stringify({ drawing, text })); } catch { /* */ } dirty = false; };
  const content = () => (type === 'draw' ? drawing ?? { aspect: 1.3, strokes: [] } : { text: text.trim() });

  const finish = async (auto) => {
    if (finished) return; finished = true;
    saveDraft();
    for (let i = 0; i < 8; i++) {
      try { await api.submit(ctx.code, step, content()); try { localStorage.removeItem(draftKey); } catch { /* */ } ctx.refresh(); return; }
      catch { await new Promise((r2) => setTimeout(r2, 1500)); }
      if (ctx.st.room.step !== step) return;
    }
    finished = false; if (!auto) toast('Sem ligação. Tenta outra vez.');
  };

  const total = (type === 'draw' ? r.settings.drawSec : r.settings.guessSec) * 1000;
  const unlimited = !r.deadline;
  const timeEl = h('span', { class: 'time', role: 'timer', 'aria-label': 'Tempo restante' });
  const timeEl2 = h('span', { class: 'time' });
  const bar = h('i');
  const tick = () => {
    if (unlimited) return;
    const left = ctx.deadlineMs() - ctx.nowMs();
    const s = Math.ceil(left / 1000);
    for (const el of [timeEl, timeEl2]) { el.textContent = fmtTime(s); el.classList.toggle('low', s <= 10); }
    bar.style.width = Math.max(0, Math.min(100, (left / (total || 1)) * 100)) + '%';
    if (left <= 0) finish(true);
  };
  const iv = setInterval(tick, 250); cleanups.push(() => clearInterval(iv));
  const onVis = () => { if (document.visibilityState === 'visible') tick(); else saveDraft(); };
  document.addEventListener('visibilitychange', onVis); cleanups.push(() => document.removeEventListener('visibilitychange', onVis));
  const sv = setInterval(saveDraft, 3000); cleanups.push(() => clearInterval(sv));
  window.addEventListener('pagehide', saveDraft); cleanups.push(() => window.removeEventListener('pagehide', saveDraft));

  const header = h('div', { class: 'task-head' },
    h('div', { class: 'topbar' }, h('span', null, `Passo ${step + 1} de ${r.steps}`), unlimited ? h('span', { class: 'clock calm' }, 'Sem limite de tempo') : h('span', { class: 'clock' }, icon('clock'), timeEl)),
    !unlimited && h('div', { class: 'progress' }, bar));

  if (type === 'draw') {
    if (!drawing) drawing = { aspect: chooseAspect(), strokes: [] };
    const word = input.text || '…';
    const box = h('div', { class: 'pad-box' });
    let isFull = false;
    const screen = h('main', { class: 'screen task' });
    const fsBtn = h('button', { class: 'icon-btn', 'aria-label': 'Ecrã completo', onClick: () => { isFull = !isFull; screen.classList.toggle('full', isFull); fsBtn.innerHTML = ''; fsBtn.append(icon(isFull ? 'shrink' : 'expand')); fsBtn.setAttribute('aria-label', isFull ? 'Sair do ecrã completo' : 'Ecrã completo'); } }, icon('expand'));
    const swatches = COLORS.map(([hex, label], i) => h('button', { type: 'button', class: 'swatch' + (i === 0 ? ' on' : ''), style: { background: hex }, 'aria-label': label, 'aria-pressed': String(i === 0),
      onClick: () => { pad.setColor(hex); setTool('pen'); swatches.forEach((s, j) => { s.classList.toggle('on', j === i); s.setAttribute('aria-pressed', String(j === i)); }); } }));
    const penB = h('button', { type: 'button', class: 'tool on', 'aria-label': 'Lápis', 'aria-pressed': 'true', onClick: () => setTool('pen') }, icon('pen'));
    const eraB = h('button', { type: 'button', class: 'tool', 'aria-label': 'Borracha', 'aria-pressed': 'false', onClick: () => setTool('eraser') }, icon('eraser'));
    const thinB = h('button', { type: 'button', class: 'tool on', 'aria-label': 'Traço fino', 'aria-pressed': 'true', onClick: () => setWide(false) }, h('i', { class: 'dot-s' }));
    const thickB = h('button', { type: 'button', class: 'tool', 'aria-label': 'Traço grosso', 'aria-pressed': 'false', onClick: () => setWide(true) }, h('i', { class: 'dot-l' }));
    function setTool(t) { pad.setEraser(t === 'eraser'); penB.classList.toggle('on', t === 'pen'); eraB.classList.toggle('on', t === 'eraser'); penB.setAttribute('aria-pressed', String(t === 'pen')); eraB.setAttribute('aria-pressed', String(t === 'eraser')); }
    function setWide(w) { pad.setWide(w); thinB.classList.toggle('on', !w); thickB.classList.toggle('on', w); thinB.setAttribute('aria-pressed', String(!w)); thickB.setAttribute('aria-pressed', String(w)); }
    const toolbar = h('div', { class: 'toolbar' },
      h('div', { class: 'swatches' }, swatches),
      h('div', { class: 'tools' }, penB, eraB, h('span', { class: 'sep' }), thinB, thickB, h('span', { class: 'grow' }),
        h('button', { type: 'button', class: 'tool', 'aria-label': 'Desfazer', onClick: () => pad.undo() }, icon('undo')),
        h('button', { type: 'button', class: 'tool', 'aria-label': 'Limpar tudo', onClick: () => pad.clear() }, icon('trash'))));
    screen.append(header,
      h('div', { class: 'wordrow' }, h('span', { class: 'muted' }, 'Desenha:'), h('span', { class: 'hand word-hl' }, word), fsBtn),
      h('div', { class: 'fullbar' },
        h('button', { class: 'icon-btn', 'aria-label': 'Sair do ecrã completo', onClick: () => fsBtn.click() }, icon('shrink')),
        h('span', { class: 'hand word-hl' }, word), h('span', { class: 'grow' }), !unlimited && timeEl2,
        h('button', { class: 'chip-done', onClick: () => finish(false) }, 'Já está')),
      box, toolbar, h('button', { class: 'btn blue', onClick: () => finish(false) }, 'Já está'));
    root.replaceChildren(screen);
    pad = new DrawingPad(box, { drawing, onChange: () => { dirty = true; } });
    cleanups.push(() => pad.destroy());
  } else {
    const dr = input.strokes ? input : { aspect: 1, strokes: [] };
    const box = h('div', { class: 'pad-box view' });
    const canvas = h('canvas', { role: 'img', 'aria-label': 'Desenho de outro jogador' });
    const frame = h('div', { class: 'pad-frame' }, canvas);
    box.append(frame);
    const inp = h('input', { id: 'palpite', class: 'input big', type: 'text', maxlength: 30, autocomplete: 'off', autocapitalize: 'sentences', placeholder: 'Escreve o teu palpite', value: text,
      onInput: (e) => { text = e.target.value; dirty = true; }, onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); finish(false); } } });
    root.replaceChildren(h('main', { class: 'screen task guess' }, header, h('h1', { class: 'title sm' }, 'O que é isto?'), box,
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'palpite' }, 'O teu palpite'), inp),
      h('button', { class: 'btn', onClick: () => finish(false) }, 'Entregar palpite')));
    const fit = () => {
      const bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return;
      const w = Math.floor(Math.min(bw, bh / dr.aspect));
      frame.style.width = w + 'px'; frame.style.height = Math.floor(w * dr.aspect) + 'px';
      renderDrawing(canvas, dr, w);
    };
    const ro = new ResizeObserver(fit); ro.observe(box); fit(); cleanups.push(() => ro.disconnect());
  }
  tick();
  return { update(s) { st = s; }, destroy() { saveDraft(); cleanups.forEach((f) => f()); } };
}

// ---------------- revelação ----------------
function buildBooks(st) {
  const seatOf = new Map(st.players.filter((p) => p.seat != null).map((p) => [p.uid, p.seat]));
  const n = st.room.n;
  const books = Array.from({ length: n }, (_, owner) => ({ owner, pages: [] }));
  for (const e of st.entries || []) {
    const b = books[e.book]; if (!b) continue;
    const by = seatOf.get(e.author) ?? e.book;
    if (e.step === -1) b.pages.push({ type: 'word', by, text: e.payload.text || '', auto: e.auto, ...(e.payload.cat ? { cat: e.payload.cat, ver: e.payload.ver || 'self' } : {}) });
    else if (e.step % 2 === 0) b.pages.push({ type: 'draw', by, step: e.step, drawing: e.payload.strokes ? e.payload : { aspect: 1, strokes: [] }, auto: e.auto });
    else b.pages.push({ type: 'guess', by, step: e.step, text: e.payload.text || '', auto: e.auto });
  }
  return books;
}

function revealScreen(root, ctx, st0) {
  let st = st0, sig = '';
  let cancels = [];
  const draw = () => {
    cancels.forEach((f) => f()); cancels = [];
    const r = st.room, n = r.n, names = ctx.names(), isHost = ctx.host;
    const bi = Math.floor(r.reveal_book / 100);
    const shown0 = r.reveal_book % 100 || 1;
    const books = buildBooks(st);
    const judge = r.marks || {};
    const mode = r.settings.scoring === 'competitivo' ? 'competitivo' : 'off';
    const setRev = (v) => run(() => api.setReveal(ctx.code, v)).then(() => ctx.refresh());

    if (bi >= n) return scoresView(root, ctx, st, books);

    const book = books[bi];
    const pages = book.pages;
    const shown = Math.min(shown0, pages.length);
    const all = shown >= pages.length;
    const owner = names[bi];
    const label = (pg) => { const who = names[pg.by] ?? '?'; const a = pg.auto ? ' (ausente)' : ''; return pg.type === 'word' ? `Palavra secreta de ${who}${a}` : pg.type === 'draw' ? `${who} desenhou${a}` : `${who} adivinhou${a}`; };
    const list = h('ol', { class: 'pages' }, pages.slice(0, shown).map((pg, i) => {
      const latest = i === shown - 1;
      const li = h('li', { class: 'page' + (pg.type === 'word' ? ' is-word' : '') + (latest && i > 0 ? ' latest' : '') }, h('span', { class: 'page-label' }, label(pg)));
      if (pg.type === 'draw') {
        if (!pg.drawing.strokes.length) li.append(h('p', { class: 'empty' }, '(sem desenho)'));
        else {
          const canvas = h('canvas', { role: 'img', 'aria-label': `Desenho de ${names[pg.by]}` });
          const frame = h('div', { class: 'pad-frame reveal-frame' }, canvas);
          li.append(frame);
          requestAnimationFrame(() => {
            const maxH = (li.closest('.pages')?.clientHeight || 520) - 70;
            const w = Math.max(140, Math.min(li.clientWidth - 28, 340, maxH / pg.drawing.aspect)) || 300;
            frame.style.width = w + 'px'; frame.style.height = Math.round(w * pg.drawing.aspect) + 'px';
            if (latest) cancels.push(replayDrawing(canvas, pg.drawing, w)); else renderDrawing(canvas, pg.drawing, w);
          });
        }
      } else {
        li.append(pg.text ? h('p', { class: 'hand page-text' }, pg.text) : h('p', { class: 'empty' }, '(sem palpite)'));
        if (pg.type === 'word') li.append(catRow(book, judge, isHost, (v) => run(() => api.mark(ctx.code, catKey(book), v)).then(() => ctx.refresh())) || '');
        if (mode === 'competitivo' && pg.type === 'guess' && i >= 2) {
          const { auto, hit } = pairHit(book, i, judge);
          const key = pairKey(book, i);
          const flip = () => run(() => api.mark(ctx.code, key, !hit)).then(() => ctx.refresh());
          li.append(isHost
            ? h('div', { class: 'seg seg-sm', role: 'radiogroup', 'aria-label': 'Este palpite conta como certo?' },
                h('button', { type: 'button', role: 'radio', 'aria-checked': String(hit), class: hit ? 'on' : '', onClick: () => { if (!hit) flip(); } }, 'Certo'),
                h('button', { type: 'button', role: 'radio', 'aria-checked': String(!hit), class: !hit ? 'on' : '', onClick: () => { if (hit) flip(); } }, 'Errado'))
            : h('p', { class: 'sumline' }, hit ? 'Contou como certo' : 'Não contou'));
          void auto;
        }
      }
      return li;
    }));

    let footer;
    const hostP = st.players.find((p) => p.uid === r.host);
    const takeBtn = !isHost && hostP?.away && h('button', { class: 'btn btn-ghost', onClick: async () => { const ok = await run(() => api.takeHost(ctx.code)); toast(ok ? 'Agora és o anfitrião' : 'O anfitrião ainda está por aí'); ctx.refresh(); } }, 'O anfitrião sumiu. Assumir');
    if (!all) {
      footer = isHost ? h('button', { class: 'btn', onClick: () => setRev(bi * 100 + shown + 1) }, `Mostrar seguinte (${pages.length - shown})`) : [h('p', { class: 'sumline' }, 'O anfitrião mostra a página seguinte…'), takeBtn];
    } else {
      const last = pages[pages.length - 1];
      const { auto: autoHit, hit } = finalHit(book, judge);
      const overridden = hit !== autoHit;
      const lastBook = bi + 1 >= n;
      const shareBtn = h('button', { class: 'btn btn-ghost', onClick: async () => { shareBtn.disabled = true; try { await shareBook(book, names); } finally { shareBtn.disabled = false; } } }, 'Partilhar imagem');
      footer = h('div', { class: 'verdict' },
        h('p', { class: 'result ' + (hit ? 'hit' : 'miss') }, hit ? (overridden ? 'Aceite pelo grupo: chegou à palavra!' : 'Chegou à palavra certa!') : `A palavra mudou de “${pages[0].text}” para “${last.text || '…'}”.`),
        isHost && last.text && h('button', { class: 'btn btn-text', onClick: () => run(() => api.mark(ctx.code, finalKey(book), !hit)).then(() => ctx.refresh()) }, hit ? 'Afinal não conta' : 'Aceitar como certo (o grupo concorda)'),
        h('div', { class: 'row' }, shareBtn, isHost ? h('button', { class: 'btn', onClick: () => setRev((bi + 1) * 100 + 1) }, lastBook ? 'Ver pontos' : 'Próximo livro') : h('p', { class: 'sumline' }, 'À espera do anfitrião…')),
        takeBtn);
    }
    root.replaceChildren(h('main', { class: 'screen reveal' },
      h('div', { class: 'topbar' }, h('span', null, `Livro ${bi + 1} de ${n}`), h('span', null, `Ronda ${r.round} de ${r.settings.rounds || 1}`)),
      h('h1', { class: 'title sm' }, `A palavra de ${owner}`), list, footer));
    requestAnimationFrame(() => list.querySelector('.latest')?.scrollIntoView({ block: 'nearest' }));
  };
  const sigOf = (s) => JSON.stringify([s.room.reveal_book, s.room.marks, s.room.scores, s.room.host, s.players.map((p) => [p.uid, p.away]), (s.entries || []).length]);
  sig = sigOf(st); draw();
  return { update(s) { st = s; const n = sigOf(s); if (n !== sig) { sig = n; draw(); } }, destroy() { cancels.forEach((f) => f()); } };
}

function roundPoints(st, books) {
  if (st.room.settings.scoring !== 'competitivo') return null;
  return scoreRound({ books }, st.room.n, { mode: 'competitivo', judge: st.room.marks || {} });
}

let savingRound = null;
function totalsFrom(scores, n) {
  const tot = new Array(n).fill(0);
  for (const pts of Object.values(scores || {})) pts.forEach((v, i) => { if (i < n) tot[i] += v || 0; });
  return tot;
}

function scoresView(root, ctx, st, books) {
  const r = st.room, names = ctx.names(), isHost = ctx.host;
  const pts = roundPoints(st, books);
  const saved = r.scores || {};
  // O anfitrião guarda os pontos desta ronda no servidor; os outros leem de lá.
  if (pts && isHost && JSON.stringify(saved[r.round]) !== JSON.stringify(pts) && savingRound !== r.round + ':' + JSON.stringify(pts)) {
    savingRound = r.round + ':' + JSON.stringify(pts);
    run(() => api.saveScores(ctx.code, r.round, pts)).then(() => ctx.refresh());
  }
  const totals = totalsFrom(pts ? { ...saved, [r.round]: pts } : saved, names.length);
  const last = r.round >= (r.settings.rounds || 1);
  const on = r.settings.scoring === 'competitivo';
  const roundPts = pts || saved[r.round] || [];
  const order = names.map((name, i) => ({ name, i, total: totals[i], pts: roundPts[i] ?? 0 })).sort((a, b) => b.total - a.total || a.i - b.i);
  const top = order[0]?.total ?? 0;
  root.replaceChildren(h('main', { class: 'screen scroll' },
    h('div', { class: 'topbar' }, h('span', null, last ? 'Fim do jogo' : `Fim da ronda ${r.round} de ${r.settings.rounds}`)),
    h('h1', { class: 'title' }, on ? (last ? 'Pontos finais' : 'Pontos') : 'Boa jogada!'),
    on ? h('ol', { class: 'ranking' }, order.map((p, pos) => h('li', { class: 'rank' + (p.total === top && top > 0 ? ' lead' : '') },
        h('span', { class: 'pos' }, 1 + order.filter((q) => q.total > p.total).length), h('span', { class: 'dot', style: { background: colorOf(p.i) } }, (p.name[0] || '?').toUpperCase()),
        h('span', { class: 'rname' }, p.name), h('span', { class: 'rpts' }, p.pts ? `+${p.pts}` : ''), h('span', { class: 'rtotal' }, p.total))))
       : h('p', { class: 'lead' }, 'Sem pontos desta vez. Os melhores livros ficam na memória.'),
    h('div', { class: 'grow' }),
    h('div', { class: 'sticky-bottom' }, isHost
      ? [h('button', { class: 'btn', onClick: () => run(() => api.next(ctx.code)).then(() => ctx.refresh()) }, last ? 'Terminar' : 'Próxima ronda'),
         h('button', { class: 'btn btn-text', onClick: () => run(() => api.setReveal(ctx.code, 1)).then(() => ctx.refresh()) }, 'Rever os livros')]
      : h('p', { class: 'note' }, 'À espera do anfitrião…'))));
}

// ---------------- fim ----------------
function endScreen(root, ctx, st0) {
  let st = st0;
  const draw = () => {
    const names = ctx.names();
    const totals = totalsFrom(st.room.scores, names.length);
    const on = st.room.settings.scoring === 'competitivo';
    const order = names.map((name, i) => ({ name, i, total: totals[i] })).sort((a, b) => b.total - a.total || a.i - b.i);
    const top = order[0]?.total ?? 0;
    root.replaceChildren(h('main', { class: 'screen scroll' },
      h('div', { class: 'topbar' }, h('span', null, 'Fim do jogo')),
      h('h1', { class: 'title' }, on ? 'Fim de jogo!' : 'Obrigado por jogarem!'),
      on && top > 0 && order.length > 1 && podium(order, colorOf),
      on && h('ol', { class: 'ranking' }, order.map((p, pos) => h('li', { class: 'rank' + (p.total === top && top > 0 ? ' lead' : '') },
        h('span', { class: 'pos' }, 1 + order.filter((q) => q.total > p.total).length), h('span', { class: 'dot', style: { background: colorOf(p.i) } }, (p.name[0] || '?').toUpperCase()),
        h('span', { class: 'rname' }, p.name), h('span', { class: 'rtotal' }, p.total)))),
      h('div', { class: 'grow' }),
      h('div', { class: 'sticky-bottom' },
        ctx.host && h('button', { class: 'btn', onClick: () => { run(() => api.reset(ctx.code)).then(() => ctx.refresh()); } }, 'Jogar outra vez com os mesmos'),
        !ctx.host && h('p', { class: 'note' }, 'O anfitrião pode começar nova partida.'),
        h('button', { class: 'btn btn-ghost', onClick: () => leaveToMenu() }, 'Sair para o início'))));
  };
  draw();
  if (st.room.settings.scoring === 'competitivo') confetti(root);
  return { update(s) { st = s; draw(); } };
}
