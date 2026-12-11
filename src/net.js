// Camada de rede do modo online: sessão anónima, chamadas ao servidor e sincronização.
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storage: window.localStorage },
  realtime: { params: { eventsPerSecond: 5 } }
});

let sessionP = null;
export function ensureSession() {
  sessionP ??= (async () => {
    const { data } = await sb.auth.getSession();
    if (data.session) return data.session;
    const { data: d, error } = await sb.auth.signInAnonymously();
    if (error) throw error;
    return d.session;
  })().catch((e) => { sessionP = null; throw e; });
  return sessionP;
}

const MESSAGES = [
  ['sala não existe', 'Essa sala não existe (ou já foi apagada).'],
  ['sala cheia', 'A sala está cheia (máximo 12 jogadores).'],
  ['nome em falta', 'Escreve o teu nome primeiro.'],
  ['pelo menos 2', 'São precisos pelo menos 2 jogadores.'],
  ['ainda não terminou', 'O tempo ainda não acabou.'],
  ['Anonymous sign-ins are disabled', 'O servidor ainda não aceita entradas sem conta. Liga "Allow anonymous sign-ins" no Supabase.'],
  ['Failed to fetch', 'Sem ligação à internet.'],
  ['NetworkError', 'Sem ligação à internet.']
];
export function friendly(e) {
  const m = String(e?.message || e || '');
  for (const [k, v] of MESSAGES) if (m.includes(k)) return v;
  return 'Algo correu mal. Tenta outra vez.';
}

async function rpc(name, args) {
  await ensureSession();
  const { data, error } = await sb.rpc(name, args);
  if (error) throw error;
  return data;
}

export const api = {
  create: (name, settings) => rpc('rb_create', { p_name: name, p_settings: settings }),
  join: (code, name) => rpc('rb_join', { p_code: code, p_name: name }),
  leave: (code) => rpc('rb_leave', { p_code: code }),
  ping: (code) => rpc('rb_ping', { p_code: code }),
  reclaim: (code, target) => rpc('rb_reclaim', { p_code: code, p_target: target }),
  start: (code) => rpc('rb_start', { p_code: code }),
  setCard: (code, options) => rpc('rb_set_card', { p_code: code, p_options: options }),
  settings: (code, s) => rpc('rb_set_settings', { p_code: code, p_settings: s }),
  submit: (code, step, payload) => rpc('rb_submit', { p_code: code, p_step: step, p_payload: payload }),
  advance: (code, step) => rpc('rb_advance', { p_code: code, p_expected_step: step }),
  setReveal: (code, v) => rpc('rb_set_reveal', { p_code: code, p_book: v }),
  mark: (code, key, val) => rpc('rb_mark', { p_code: code, p_key: key, p_val: val }),
  next: (code) => rpc('rb_next', { p_code: code }),
  reset: (code) => rpc('rb_reset', { p_code: code }),
  saveScores: (code, round, pts) => rpc('rb_save_scores', { p_code: code, p_round: round, p_pts: pts }),
  takeHost: (code) => rpc('rb_take_host', { p_code: code }),
  react: (code, book, kind) => rpc('rb_react', { p_code: code, p_book: book, p_kind: kind }),
  setColor: (code, color) => rpc('rb_set_color', { p_code: code, p_color: color }),
  setDoodle: (code, doodle) => rpc('rb_set_doodle', { p_code: code, p_doodle: doodle }),
  state: (code) => rpc('rb_state', { p_code: code })
};

/**
 * Segue uma sala: estado inicial, Realtime (acorda a atualização) e consulta periódica
 * como reserva (o iOS corta ligações em segundo plano). `onState(st|null, info)`.
 */
export function watchRoom(code, onState) {
  let stopped = false;
  let version = -1;
  let busy = false;
  let again = false;
  let timer = null;
  let live = false;

  const refresh = async (force = false) => {
    if (stopped) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const st = await api.state(code);
      if (stopped) return;
      if (!st || st.error) { onState(st, { gone: !st, notMember: !!st?.error }); return; }
      const off = Date.parse(st.room.now) - Date.now();
      if (force || st.room.version !== version || st.players) {
        const changed = st.room.version !== version;
        version = st.room.version;
        onState(st, { offset: off, changed, online: true });
      }
    } catch (e) {
      if (!stopped) onState(null, { error: e, online: false });
    } finally {
      busy = false;
      if (again && !stopped) { again = false; refresh(); }
    }
  };

  const poke = (() => { let t = null; return () => { clearTimeout(t); t = setTimeout(refresh, 120); }; })();
  const wake = () => { if (document.visibilityState === 'visible') { refresh(true); channel?.state !== 'joined' && resub(); } };

  let channel = null;
  const resub = () => {
    if (stopped) return;
    try { if (channel) sb.removeChannel(channel); } catch { /* */ }
    channel = sb.channel('rb-' + code + '-' + Math.random().toString(36).slice(2, 6))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rb_rooms', filter: `code=eq.${code}` }, poke)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rb_players', filter: `room_code=eq.${code}` }, poke)
      .subscribe((s) => { live = s === 'SUBSCRIBED'; });
  };

  ensureSession().then(() => { if (!stopped) { resub(); refresh(true); } }).catch((e) => onState(null, { error: e, online: false }));
  // reserva: 2,5 s sem Realtime, 8 s com Realtime (apanha o que falhar)
  const loop = () => { timer = setTimeout(async () => { await refresh(); loop(); }, live ? 8000 : 2500); };
  loop();
  const pingIv = setInterval(() => { api.ping(code).catch(() => {}); }, 20000);
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);

  return {
    refresh: () => refresh(true),
    stop() {
      stopped = true;
      clearTimeout(timer); clearInterval(pingIv);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      try { if (channel) sb.removeChannel(channel); } catch { /* */ }
    }
  };
}
