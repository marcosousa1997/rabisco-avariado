// Modo online: menu, lobby, jogo sincronizado e revelação controlada pelo anfitrião.
import { S } from '../state.js';
import { h, icon, fmtTime, PLAYER_COLORS, PENCIL_SVG, codeTiles, avatar, faceFromName, FACES, typewriter, BREAK_SVG, LINK_SVG, CHECK_SVG, setKids } from '../ui.js';
import { flipTo } from '../flip.js';
import { api, watchRoom, ensureSession, friendly } from '../net.js';
import { drawCard, stepType, finalHit, pairHit, finalKey, pairKey, catKey, scoreDetail, awardStats, mergeAwardStats } from '../engine.js';
import { evaluate, statusEl, catRow } from './catcheck.js';
import { COLORS, DrawingPad, chooseAspect, renderDrawing, replayDrawing } from '../draw.js';
import { shareBook } from '../share.js';
import { taskUI } from './drawui.js';
import { play, buzz } from '../sfx.js';
import { openAvatarPicker } from './avatarpicker.js';
import { finaleScreen, pointCards } from './finale.js';
import { stagePages, verdictStamp } from './stage.js';
import { keepAwake } from '../wake.js';
import { artImg } from '../art.js';
import { catColor } from '../palette.js';
import { SEG } from './setup.js';

const KEY = 'rabisco:online';
export const O = { code: null, name: '', prefill: '', totals: {} };

try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || '{}'), { prefill: '' }); } catch { /* */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ code: O.code, name: O.name, totals: O.totals })); } catch { /* */ } };

export const DEFAULT_ONLINE = { rounds: 1, drawSec: 60, guessSec: 30, wordSec: 40, scoring: 'off', short: false, hint: false };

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
      artImg('online', 'spot'),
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
// cor guardada no servidor: < 100 = só a cor (cara tirada do nome); >= 100 = 100 + cara*12 + cor
const decodeLook = (p) => { const c = p.color || 0; const d = c >= 100 ? { face: Math.floor((c - 100) / 12) % FACES, ci: (c - 100) % 12 } : { face: faceFromName(p.name), ci: c % 12 }; return p.doodle ? { ...d, doodle: p.doodle, face: 'd:' + p.doodle } : d; };
const lookOf = (p) => { const d = decodeLook(p); return { face: d.face, bg: PLAYER_COLORS[d.ci], ci: d.ci, doodle: d.doodle }; };
function peopleOf(st) {
  const arr = [];
  for (const p of st.players) if (p.seat != null) arr[p.seat] = { name: p.name, i: p.seat, uid: p.uid, ...lookOf(p) };
  for (let i = 0; i < arr.length; i++) if (!arr[i]) arr[i] = { name: '?', i, face: 0, bg: PLAYER_COLORS[i % 12] };
  return arr;
}

// ---------------- lobby ----------------
function lobby(root, ctx, st0) {
  let sig = '';
  let st = st0;
  let firstDraw = true;
  let optsOpen = false;
  const known = new Set();
  const draw = () => {
    const top = root.querySelector('main')?.scrollTop ?? 0;
    const r = st.room;
    const isHost = ctx.host;
    const s = { ...DEFAULT_ONLINE, ...r.settings };
    const set = (patch) => { const next = { ...s, ...patch }; next.wordSec = next.drawSec === 0 ? 0 : 40; run(() => api.settings(ctx.code, next)).then(() => ctx.refresh()); };
    const link = inviteLink(ctx.code);
    const hostP = st.players.find((p) => p.uid === r.host);
    const stickers = st.players.map((p, k) => {
      const lk = lookOf(p);
      const mine = p.uid === st.me.uid;
      const fresh = !known.has(p.uid); known.add(p.uid);
      const av = avatar(lk.face, lk.bg, 72);
      const body = [av, h('b', { class: 'st-name' }, p.name),
        p.uid === r.host ? h('span', { class: 'tag' }, 'anfitrião') : mine ? h('span', { class: 'tag tag-you' }, 'tu') : h('span', { class: 'st-ok' }, p.away ? 'ausente' : 'pronto')];
      const style = { '--r': [-3, 2, -1, 3, -2, 1][k % 6] + 'deg', '--i': k };
      return mine
        ? h('button', { type: 'button', class: 'sticker mine' + (fresh ? ' new' : '') + (p.away ? ' away' : ''), style, 'aria-label': 'Escolher ou desenhar a tua cara',
            onClick: () => { const d = decodeLook(p); play('pop');
              openAvatarPicker({ face: d.doodle ? 0 : d.face, ci: d.ci, doodle: d.doodle }, {
                onPick: (f, ci) => run(async () => { await api.setColor(ctx.code, 100 + f * 12 + ci); await api.setDoodle(ctx.code, ''); }).then(() => ctx.refresh()),
                onDoodle: (str, ci) => run(async () => { await api.setColor(ctx.code, 100 + (d.doodle ? 0 : d.face) * 12 + ci); await api.setDoodle(ctx.code, str); }).then(() => ctx.refresh()) }); } }, body)
        : h('div', { class: 'sticker' + (fresh ? ' new' : '') + (p.away ? ' away' : ''), style }, body);
    });
    if (st.players.length < 12) stickers.push(h('button', { type: 'button', class: 'sticker invite', onClick: () => inviteBtn.click() }, h('span', { class: 'inv-plus' }, '+'), h('b', { class: 'st-name' }, 'convidar')));
    const inviteBtn = h('button', { class: 'btn blue btn-sm', onClick: async () => {
      if (navigator.share) { try { await navigator.share({ title: 'Rabisco Avariado', text: `Entra na minha sala: ${ctx.code}`, url: link }); return; } catch { /* cancelado */ } }
      try { await navigator.clipboard.writeText(link); toast('Link copiado'); } catch { toast(link); }
    } }, 'Enviar convite');
    const summary = `${s.rounds} ${s.rounds > 1 ? 'rondas' : 'ronda'} · desenho ${s.drawSec ? s.drawSec + ' s' : 'sem limite'} · palpite ${s.guessSec ? s.guessSec + ' s' : 'sem limite'}${s.scoring === 'competitivo' ? ' · com pontos' : ''}${s.short ? ' · livros curtos' : ''}${s.hint ? ' · com categoria' : ''}`;
    root.replaceChildren(
      h('main', { class: 'screen scroll lobby' },
        h('button', { class: 'back', onClick: async () => { await run(() => api.leave(ctx.code)); leaveToMenu(); } }, icon('back'), 'Sair da sala'),
        h('h1', { class: 'title sm' }, 'Quem vem rabiscar?'),
        h('div', { class: 'code-card' }, h('p', { class: 'sumline' }, 'Código da sala'), codeTiles(ctx.code, firstDraw),
          h('div', { class: 'row' }, inviteBtn,
            h('button', { class: 'btn btn-ghost btn-sm', onClick: async () => { try { await navigator.clipboard.writeText(ctx.code); toast('Código copiado'); } catch { toast(ctx.code); } } }, 'Copiar código'))),
        h('div', { class: 'stickers' }, stickers),
        h('p', { class: 'note' }, 'Toca na tua cara para a escolher ou desenhar.'),
        isHost
          ? h('div', { class: 'optbox' + (optsOpen ? ' open' : '') },
              h('button', { type: 'button', class: 'opt-summary', 'aria-expanded': String(optsOpen), onClick: () => { optsOpen = !optsOpen; draw(); } },
                h('span', null, h('b', null, 'Opções do jogo'), h('small', null, summary)), h('span', { class: 'chev', 'aria-hidden': 'true' }, optsOpen ? '▲' : '▼')),
              optsOpen && h('div', { class: 'opts' },
                SEG('Rondas', [[1, '1'], [2, '2'], [3, '3']], s.rounds, (v) => set({ rounds: v })),
                SEG('Tempo para desenhar', [[45, '45 s'], [60, '60 s'], [90, '90 s'], [0, 'Sem limite']], s.drawSec, (v) => set({ drawSec: v })),
                SEG('Tempo para o palpite', [[20, '20 s'], [30, '30 s'], [45, '45 s'], [0, 'Sem limite']], s.guessSec, (v) => set({ guessSec: v })),
                SEG('Pontos', [['off', 'Sem pontos'], ['competitivo', 'Competitivo']], s.scoring === 'competitivo' ? 'competitivo' : 'off', (v) => set({ scoring: v })),
                h('label', { class: 'toggle' },
                  h('span', { class: 'toggle-text' }, h('b', null, 'Livros curtos'), h('small', null, 'Cada livro passa só por 4 pessoas.')),
                  h('input', { type: 'checkbox', checked: s.short, onChange: (e) => set({ short: e.target.checked }) })),
                h('label', { class: 'toggle' },
                  h('span', { class: 'toggle-text' }, h('b', null, 'Mostrar a categoria'), h('small', null, 'Quem desenha e quem adivinha vê o tipo de palavra (ex.: Animais).')),
                  h('input', { type: 'checkbox', checked: !!s.hint, onChange: (e) => set({ hint: e.target.checked }) }))))
          : h('p', { class: 'sumline' }, summary),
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
    if (!firstDraw && root.querySelector('.sticker.new')) play('pop');
    firstDraw = false;
  };
  const sigOf = (s) => JSON.stringify([s.room.host, s.room.settings, s.players.map((p) => [p.uid, p.name, p.away, p.color, p.doodle || ''])]);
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
  let wasDone = new Set(st0.done || []);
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
    const seated = players.slice().sort((a, b) => a.seat - b.seat);
    const doing = r.phase === 'word' ? 'a escolher…' : stepType(r.step) === 'draw' ? 'a desenhar…' : 'a escrever…';
    const sig = JSON.stringify([r.phase, r.step, seated.map((p) => [p.uid, done.has(p.uid), !!p.away, p.name, p.color, p.doodle || ''])]);
    setKids(list, sig, () => seated.map((p) => {
      const lk = lookOf(p), ok = done.has(p.uid);
      const fresh = ok && !wasDone.has(p.uid);
      return h('li', { class: 'wseat' + (ok ? ' ok' : '') + (p.away ? ' away' : '') },
        h('span', { class: 'bubble' + (fresh ? ' pop' : '') }, ok ? '✓ entregou' : p.away ? 'ausente' : doing),
        avatar(lk.face, lk.bg, 52),
        h('b', null, p.name));
    }));
    wasDone = done;
    const hostP = st.players.find((p) => p.uid === r.host);
    // entrou a meio com outra identidade: pode recuperar o lugar de um jogador ausente com o mesmo nome
    const base = (st.players.find((q) => q.uid === st.me.uid)?.name || '').replace(/ \d+$/, '').trim().toLowerCase();
    const meus = spec ? seated.filter((p) => p.away && p.name.trim().toLowerCase() === base) : [];
    actions.replaceChildren(...[
      ...meus.map((p) => h('button', { class: 'btn', onClick: async () => {
        try { await api.reclaim(ctx.code, p.uid); toast('De volta ao teu lugar!'); } catch (e) { toast(friendly(e)); }
        ctx.refresh();
      } }, `És ${p.name}? Voltar ao teu lugar`)),
      ctx.host && h('button', { class: 'btn btn-ghost', onClick: async () => { await run(() => api.advance(ctx.code, r.step)); ctx.refresh(); } }, 'Avançar para todos'),
      !ctx.host && hostP?.away && h('button', { class: 'btn btn-ghost', onClick: async () => { const ok = await run(() => api.takeHost(ctx.code)); toast(ok ? 'Agora és o anfitrião' : 'O anfitrião ainda está por aí'); ctx.refresh(); } }, 'O anfitrião sumiu. Assumir')
    ].filter(Boolean));
    tick();
  }
  const r0 = st.room;
  root.replaceChildren(
    h('main', { class: 'screen scroll' },
      h('div', { class: 'topbar' }, h('span', null, `Ronda ${r0.round} de ${r0.settings.rounds || 1}`), r0.deadline ? h('span', { class: 'clock' }, icon('clock'), timeEl) : h('span', { class: 'clock calm' }, 'Sem limite de tempo')),
      // com mais de 3 jogadores a mesa ocupa duas filas: a ilustração encolhe para o botão caber
      h('div', { class: 'wait-body' + ((n) => (n > 3 ? ' many' : '') + (n > 6 ? ' lots' : ''))(st0.players.filter((p) => p.seat != null).length) },
        !spec && (artImg('espera', 'spot wait-art') || h('div', { class: 'wait-pencil', html: PENCIL_SVG })),
        h('h1', { class: 'title sm' }, spec ? 'A ver a partida' : 'Boa! Já entregaste.'),
        h('p', { class: 'lead sm' }, spec ? 'Entraste a meio. Juntas-te na próxima partida.' : 'À espera dos outros…'),
        info, list, actions,
        h('p', { class: 'room-code' }, 'Sala ', h('b', null, ctx.code), ' · ', h('button', { type: 'button', class: 'linkish', onClick: () => shareRoom(ctx.code) }, 'enviar link'))))
  );
  fill();
  return { update(s) { st = s; fill(); }, destroy() { clearInterval(iv); } };
}

async function shareRoom(code) {
  const link = inviteLink(code);
  if (navigator.share) { try { await navigator.share({ title: 'Rabisco Avariado', text: `Entra na minha sala: ${code}`, url: link }); return; } catch { return; } }
  try { await navigator.clipboard.writeText(link); toast('Link copiado'); } catch { toast(link); }
}

// ---------------- palavra ----------------
function wordScreen(root, ctx, st0) {
  let st = st0;
  let card = st.task.card;
  if (!card) { card = drawCard(); run(() => api.setCard(ctx.code, card)); }
  let dealt = false;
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
    if (!text || !evaluate(sel, extra, confirmed).can) { sel = card.find((o) => o.kind === 'word') || card[0]; text = sel.text; meta = { hint: sel.cat }; }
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
          h('div', { class: 'opts-col' + (dealt ? '' : ' deal'), role: 'radiogroup', 'aria-label': 'Opções do cartão' },
            card.map((o, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === picked), class: 'opt' + (i === picked ? ' on' : '') + (o.kind !== 'word' ? ' bonus' : ''), style: { '--wc': catColor(o) }, onClick: () => { picked = i; extra = ''; confirmed = false; draw(); } },
              h('span', { class: 'opt-label' }, o.kind === 'word' ? o.cat : o.kind === 'cat' ? 'Bónus · categoria' : 'Bónus · palavra livre'),
              h('span', { class: 'hand opt-text' }, o.text),
              i === picked && h('span', { class: 'opt-check', html: CHECK_SVG })))),
          needs && h('div', { class: 'field' },
            h('label', { class: 'label', for: 'extra' }, sel.kind === 'cat' ? 'Qual? Escolhe uma' : 'A tua palavra'),
            h('input', { id: 'extra', class: 'input', type: 'text', maxlength: 30, autocomplete: 'off', placeholder: sel.hint, value: extra, onInput: (e) => { extra = e.target.value; confirmed = false; refresh(); } }), status)),
        h('div', { class: 'grow' }),
        h('div', { class: 'sticky-bottom' }, (confirm = h('button', { class: 'btn', disabled: !evaluate(sel, extra, confirmed).can, onClick: () => submit(false) }, 'Escolher')))
      )
    );
    root.querySelector('main').scrollTop = top;
    if (!dealt) { dealt = true; play('flip'); }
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

  const total = r.deadline ? (type === 'draw' ? r.settings.drawSec : r.settings.guessSec) * 1000 : 0;
  if (type === 'draw' && !drawing) drawing = { aspect: 1.3, strokes: [] };
  const ui = taskUI({
    type, total,
    stepLabel: `passo ${step + 1} de ${r.steps}`,
    word: input.text || '…', hint: r.settings.hint ? (st.task.hint || input.hint || null) : null, drawing, input, text,
    onChange: () => { dirty = true; },
    onText: (t) => { text = t; dirty = true; },
    onDone: (auto) => finish(auto)
  });
  root.replaceChildren(ui.screen);
  ui.mount();
  cleanups.push(() => ui.destroy());
  const tick = () => {
    if (!r.deadline) return;
    const left = ctx.deadlineMs() - ctx.nowMs();
    ui.setLeft(left);
    if (left <= 0) finish(true);
  };
  const iv = setInterval(tick, 250); cleanups.push(() => clearInterval(iv));
  const onVis = () => { if (document.visibilityState === 'visible') tick(); else saveDraft(); };
  document.addEventListener('visibilitychange', onVis); cleanups.push(() => document.removeEventListener('visibilitychange', onVis));
  const sv = setInterval(saveDraft, 3000); cleanups.push(() => clearInterval(sv));
  window.addEventListener('pagehide', saveDraft); cleanups.push(() => window.removeEventListener('pagehide', saveDraft));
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
    if (e.step === -1) b.pages.push({ type: 'word', by, text: e.payload.text || '', auto: e.auto, ...(e.payload.cat ? { cat: e.payload.cat, ver: e.payload.ver || 'self' } : {}), ...(e.payload.hint ? { hint: e.payload.hint } : {}) });
    else if (e.step % 2 === 0) b.pages.push({ type: 'draw', by, step: e.step, drawing: e.payload.strokes ? e.payload : { aspect: 1, strokes: [] }, auto: e.auto });
    else b.pages.push({ type: 'guess', by, step: e.step, text: e.payload.text || '', auto: e.auto });
  }
  return books;
}

function revealScreen(root, ctx, st0) {
  let st = st0, sig = '';
  const lastReacts = {};
  const seenReact = new Set();
  let reactsReady = false;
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
    const animKey = `O:${ctx.code}:${r.round}:${bi}`;
    const { list, cancels: c1 } = stagePages({
      book, shown, judge, animKey,
      name: (i) => names[i] ?? '?',
      competitive: mode === 'competitivo',
      onPair: isHost ? (key, auto, hit) => run(() => api.mark(ctx.code, key, !hit)).then(() => ctx.refresh()) : null,
      showHint: !!r.settings.hint,
      catEl: catRow(book, judge, isHost, (v) => run(() => api.mark(ctx.code, catKey(book), v)).then(() => ctx.refresh()))
    });
    cancels.push(...c1);
    // reações (cada pessoa no seu telemóvel)
    const rx = (r.reactions || {})[bi] || {};
    const reacts = h('div', { class: 'reacts', role: 'group', 'aria-label': 'Reações' }, [['hah', 'Hahaha'], ['gen', 'Génio'], ['que', 'O quê?!']].map(([k, lab]) => {
      const who = Object.keys(rx[k] || {});
      const mine = who.includes(st.me.uid);
      const prev = lastReacts[`${bi}:${k}`] ?? who.length;
      lastReacts[`${bi}:${k}`] = who.length;
      let fresh = null;
      for (const uid of who) {
        const key = `${bi}:${k}:${uid}`;
        if (seenReact.has(key)) continue;
        seenReact.add(key);
        if (reactsReady) fresh = uid; // na 1.ª pintura não mostra o que já lá estava
      }
      const fp = fresh && st.players.find((q) => q.uid === fresh);
      const badge = fp && h('span', { class: 'react-who', 'aria-hidden': 'true' }, avatar(lookOf(fp).face, lookOf(fp).bg, 26));
      const b2 = h('button', { type: 'button', class: 'react react-' + k + (mine ? ' on' : '') + (who.length > prev ? ' bump' : ''), 'aria-pressed': String(mine),
        onClick: () => { play('pop'); run(() => api.react(ctx.code, bi, k)).then(() => ctx.refresh()); } }, badge || null, lab, who.length ? h('b', null, who.length) : null);
      return b2;
    }));

    let footer;
    const hostP = st.players.find((p) => p.uid === r.host);
    const takeBtn = !isHost && hostP?.away && h('button', { class: 'btn btn-ghost', onClick: async () => { const ok = await run(() => api.takeHost(ctx.code)); toast(ok ? 'Agora és o anfitrião' : 'O anfitrião ainda está por aí'); ctx.refresh(); } }, 'O anfitrião sumiu. Assumir');
    if (!all) {
      footer = isHost ? h('button', { class: 'btn', onClick: () => setRev(bi * 100 + shown + 1) }, 'Mostrar seguinte ', h('span', { class: 'count' }, pages.length - shown)) : [h('p', { class: 'sumline' }, 'O anfitrião mostra a página seguinte…'), takeBtn];
    } else {
      const last = pages[pages.length - 1];
      const { auto: autoHit, hit } = finalHit(book, judge);
      const overridden = hit !== autoHit;
      const lastBook = bi + 1 >= n;
      const lastRound = r.round >= (r.settings.rounds || 1);
      const shareBtn = h('button', { class: 'btn btn-ghost', onClick: async () => { shareBtn.disabled = true; try { await shareBook(book, names); } finally { shareBtn.disabled = false; } } }, 'Partilhar imagem');
      footer = h('div', { class: 'verdict' },
        verdictStamp({ hit, overridden, from: pages[0].text, to: last.text, animKey, root }),
        reacts,
        isHost && last.text && h('button', { class: 'btn btn-text', onClick: () => run(() => api.mark(ctx.code, finalKey(book), !hit)).then(() => ctx.refresh()) }, hit ? 'Afinal não conta' : 'Aceitar como certo (o grupo concorda)'),
        h('div', { class: 'row' }, shareBtn, isHost
          ? h('button', { class: 'btn', onClick: async () => {
              if (lastBook && lastRound) { await saveRound(ctx, st, books); run(() => api.next(ctx.code)).then(() => ctx.refresh()); }
              else setRev((bi + 1) * 100 + 1);
            } }, lastBook ? (lastRound ? 'Ver resultados' : (mode === 'competitivo' ? 'Ver pontos' : 'Fim da ronda')) : 'Próximo livro')
          : h('p', { class: 'sumline' }, 'À espera do anfitrião…')),
        takeBtn);
    }
    root.replaceChildren(h('main', { class: 'screen reveal' },
      h('div', { class: 'topbar' }, h('span', null, `Livro ${bi + 1} de ${n}`), h('span', null, `Ronda ${r.round} de ${r.settings.rounds || 1}`)),
      h('h1', { class: 'title sm' }, `O livro de ${owner}`), list, footer));
    // até ao fundo pela altura real (a página ainda a cair ficava cortada)
    const toLatest = () => { list.scrollTop = list.scrollHeight; };
  requestAnimationFrame(toLatest); setTimeout(toLatest, 400); setTimeout(toLatest, 1200);
    reactsReady = true;
  };
  const sigOf = (s) => JSON.stringify([s.room.reveal_book, s.room.marks, s.room.scores, s.room.reactions, s.room.host, s.players.map((p) => [p.uid, p.away]), (s.entries || []).length]);
  sig = sigOf(st); draw();
  return { update(s) { st = s; const n = sigOf(s); if (n !== sig) { sig = n; draw(); } }, destroy() { cancels.forEach((f) => f()); } };
}

function roundDetail(st, books) {
  if (st.room.settings.scoring !== 'competitivo') return null;
  return scoreDetail({ books }, st.room.n, { mode: 'competitivo', judge: st.room.marks || {} });
}
const sumDetail = (d) => d.map((l) => l.reduce((t, x) => t + x.pts, 0));

// Chaves em `scores`: "<ronda>" = pontos por lugar; "<1000+ronda>" = dados dos prémios dessa ronda.
const STATS = 1000;
function totalsFrom(scores, n) {
  const tot = new Array(n).fill(0);
  for (const [k, pts] of Object.entries(scores || {})) {
    if (+k >= STATS || !Array.isArray(pts)) continue;
    pts.forEach((v, i) => { if (i < n) tot[i] += v || 0; });
  }
  return tot;
}
function statsOfRound(st, books) {
  const s = awardStats([{ round: { books }, judge: st.room.marks || {} }], st.room.n);
  return { drawHits: s.drawHits, guessHits: s.guessHits, worst: s.worst };
}
/** O anfitrião guarda no servidor os pontos e os dados dos prémios da ronda atual (idempotente). */
let savingRound = null;
async function saveRound(ctx, st, books) {
  if (!ctx.host) return;
  const r = st.room, saved = r.scores || {};
  const d = roundDetail(st, books);
  const jobs = [];
  if (d) { const pts = sumDetail(d); if (JSON.stringify(saved[r.round]) !== JSON.stringify(pts)) jobs.push([r.round, pts]); }
  const stt = statsOfRound(st, books);
  if (JSON.stringify(saved[STATS + r.round]) !== JSON.stringify(stt)) jobs.push([STATS + r.round, stt]);
  const key = ctx.code + ':' + JSON.stringify(jobs);
  if (!jobs.length || savingRound === key) return;
  savingRound = key;
  for (const [k, v] of jobs) await run(() => api.saveScores(ctx.code, k, v));
}

function scoresView(root, ctx, st, books) {
  const r = st.room, isHost = ctx.host;
  const people = peopleOf(st);
  const d = roundDetail(st, books);
  saveRound(ctx, st, books).then(() => {});
  const saved = r.scores || {};
  const on = r.settings.scoring === 'competitivo';
  const pts = d ? sumDetail(d) : null;
  const totals = totalsFrom(pts ? { ...saved, [r.round]: pts } : saved, people.length);
  const key = `S:${ctx.code}:${r.round}`;
  const first = !scoresDrawn.has(key); scoresDrawn.add(key);
  root.replaceChildren(h('main', { class: 'screen scroll' + (first ? '' : ' still') },
    h('div', { class: 'topbar' }, h('span', null, `Fim da ronda ${r.round} de ${r.settings.rounds}`)),
    h('h1', { class: 'title' }, on ? 'Quem pontuou?' : 'Boa jogada!'),
    on ? pointCards(people, d || people.map(() => []), totals, first) : h('p', { class: 'lead' }, 'Sem pontos desta vez. Os melhores livros ficam na memória.'),
    h('div', { class: 'grow' }),
    h('div', { class: 'sticky-bottom' }, isHost
      ? [h('button', { class: 'btn', onClick: async () => { await saveRound(ctx, st, books); run(() => api.next(ctx.code)).then(() => ctx.refresh()); } }, `Ronda ${r.round + 1} →`),
         h('button', { class: 'btn btn-text', onClick: () => run(() => api.setReveal(ctx.code, 1)).then(() => ctx.refresh()) }, 'Rever os livros')]
      : h('p', { class: 'note' }, 'À espera do anfitrião…'))));
}
const scoresDrawn = new Set();

// ---------------- fim ----------------
function endScreen(root, ctx, st0) {
  let st = st0, sig = '';
  const draw = () => {
    const r = st.room;
    const people = peopleOf(st);
    const n = people.length;
    const books = buildBooks(st);
    const saved = r.scores || {};
    const on = r.settings.scoring === 'competitivo';
    // pontos e prémios: rondas anteriores vêm do servidor; a última calcula-se aqui se ainda não estiver guardada
    const d = roundDetail(st, books);
    const all = { ...saved };
    if (d && !Array.isArray(all[r.round])) all[r.round] = sumDetail(d);
    if (!all[STATS + r.round]) all[STATS + r.round] = statsOfRound(st, books);
    const stats = mergeAwardStats(Object.entries(all).filter(([k]) => +k >= STATS).map(([, v]) => v), n);
    finaleScreen(root, {
      people, who: (i) => people[i] || { name: '?', face: 0, bg: '#ccc' },
      totals: on ? totalsFrom(all, n) : null,
      stats,
      buttons: [
        ctx.host ? h('button', { class: 'btn', onClick: () => { run(() => api.reset(ctx.code)).then(() => ctx.refresh()); } }, 'Jogar outra vez com os mesmos')
          : h('p', { class: 'note' }, 'O anfitrião pode começar nova partida.'),
        h('button', { class: 'btn btn-ghost', onClick: () => leaveToMenu() }, 'Sair para o início')]
    });
  };
  const sigOf = (s) => JSON.stringify([s.room.scores, s.room.host, s.players.map((p) => [p.uid, p.color])]);
  sig = sigOf(st); draw();
  return { update(s) { st = s; const n2 = sigOf(s); if (n2 !== sig) { sig = n2; } } };
}
