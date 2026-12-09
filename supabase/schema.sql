-- Rabisco Avariado: modo online. Tabelas com prefixo rb_ (não mexe em mais nada).
-- Pré-requisito: Authentication > Providers > "Allow anonymous sign-ins" ligado.

create table if not exists public.rb_rooms (
  code text primary key,
  host uuid not null,
  phase text not null default 'lobby',      -- lobby | word | play | reveal | end
  round int not null default 0,
  step int not null default -1,             -- -1 = escolha da palavra; 0..K-1 = passos
  n int not null default 0,                 -- nº de jogadores com lugar
  steps int not null default 0,             -- K
  settings jsonb not null default '{}',
  deadline timestamptz,
  reveal_book int not null default 0,
  marks jsonb not null default '{}',        -- decisões do moderador no fim
  version bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rb_players (
  room_code text not null references public.rb_rooms(code) on delete cascade,
  uid uuid not null,
  name text not null,
  color int not null default 0,
  seat int,                                  -- null = espetador (entrou tarde)
  last_seen timestamptz not null default now(),
  primary key (room_code, uid)
);

create table if not exists public.rb_cards (
  room_code text not null references public.rb_rooms(code) on delete cascade,
  round int not null,
  uid uuid not null,
  options jsonb not null,
  primary key (room_code, round, uid)
);

create table if not exists public.rb_entries (
  room_code text not null references public.rb_rooms(code) on delete cascade,
  round int not null,
  book int not null,                         -- lugar do dono do livro
  step int not null,                         -- -1 = palavra
  author uuid not null,
  auto boolean not null default false,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key (room_code, round, book, step)
);

alter table public.rb_rooms enable row level security;
alter table public.rb_players enable row level security;
alter table public.rb_cards enable row level security;
alter table public.rb_entries enable row level security;

-- Leitura: salas e jogadores só para quem pertence à sala (via função); o resto só por RPC.
create or replace function public.rb_is_member(c text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rb_players where room_code = c and uid = auth.uid());
$$;

drop policy if exists rb_rooms_sel on public.rb_rooms;
create policy rb_rooms_sel on public.rb_rooms for select to authenticated using (public.rb_is_member(code));
drop policy if exists rb_players_sel on public.rb_players;
create policy rb_players_sel on public.rb_players for select to authenticated using (public.rb_is_member(room_code));
-- rb_cards e rb_entries: sem políticas = sem acesso direto.

-- ---------- lógica do jogo (igual a src/engine.js) ----------
create or replace function public.rb_offset(n int) returns int language sql immutable as $$ select case when n % 2 = 0 then 0 else 1 end $$;
create or replace function public.rb_book_for(n int, p int, s int) returns int language sql immutable as $$
  select (((p - s - public.rb_offset(n)) % n) + n) % n $$;
create or replace function public.rb_steps_for(n int, short boolean) returns int language sql immutable as $$
  select case when short then least(case when n % 2 = 0 then n else n - 1 end, 4)
              else case when n % 2 = 0 then n else n - 1 end end $$;

create or replace function public.rb_touch(c text) returns void language sql security definer set search_path = '' as $$
  update public.rb_rooms set version = version + 1, updated_at = now() where code = c;
$$;

create or replace function public.rb_uid() returns uuid language plpgsql stable as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'sem sessão' using errcode = '28000'; end if;
  return u;
end $$;

-- ---------- criar / entrar ----------
create or replace function public.rb_create(p_name text, p_settings jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.rb_uid(); c text; alpha text := 'ABCDEFGHJKMNPQRSTUVWXYZ'; i int;
begin
  p_name := left(btrim(coalesce(p_name, '')), 20);
  if p_name = '' then raise exception 'nome em falta'; end if;
  -- limpeza oportunista de salas com mais de 24 h
  delete from public.rb_rooms where created_at < now() - interval '24 hours';
  loop
    c := '';
    for i in 1..4 loop c := c || substr(alpha, 1 + floor(random() * length(alpha))::int, 1); end loop;
    exit when not exists (select 1 from public.rb_rooms where code = c);
  end loop;
  insert into public.rb_rooms(code, host, settings) values (c, u, coalesce(p_settings, '{}'));
  insert into public.rb_players(room_code, uid, name, color) values (c, u, p_name, 0);
  perform public.rb_touch(c);
  return c;
end $$;

create or replace function public.rb_join(p_code text, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.rb_uid(); r public.rb_rooms; cnt int;
begin
  p_code := upper(btrim(p_code)); p_name := left(btrim(coalesce(p_name, '')), 20);
  if p_name = '' then raise exception 'nome em falta'; end if;
  select * into r from public.rb_rooms where code = p_code;
  if not found then raise exception 'sala não existe' using errcode = 'P0002'; end if;
  if exists (select 1 from public.rb_players where room_code = p_code and uid = u) then
    update public.rb_players set last_seen = now() where room_code = p_code and uid = u;
    return jsonb_build_object('code', p_code, 'spectator', (select seat is null from public.rb_players where room_code = p_code and uid = u));
  end if;
  select count(*) into cnt from public.rb_players where room_code = p_code;
  if cnt >= 12 then raise exception 'sala cheia'; end if;
  if exists (select 1 from public.rb_players where room_code = p_code and lower(name) = lower(p_name)) then
    p_name := p_name || ' ' || (cnt + 1);
  end if;
  insert into public.rb_players(room_code, uid, name, color) values (p_code, u, p_name, cnt % 10);
  perform public.rb_touch(p_code);
  return jsonb_build_object('code', p_code, 'spectator', r.phase <> 'lobby');
end $$;

create or replace function public.rb_leave(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.rb_uid(); r public.rb_rooms;
begin
  select * into r from public.rb_rooms where code = p_code;
  if not found then return; end if;
  if r.phase = 'lobby' then
    delete from public.rb_players where room_code = p_code and uid = u;
    if r.host = u then
      update public.rb_rooms set host = coalesce((select uid from public.rb_players where room_code = p_code order by last_seen desc limit 1), host) where code = p_code;
    end if;
    perform public.rb_touch(p_code);
  end if;
end $$;

create or replace function public.rb_ping(p_code text) returns void
language sql security definer set search_path = '' as $$
  update public.rb_players set last_seen = now() where room_code = p_code and uid = auth.uid();
$$;

-- ---------- arranque ----------
create or replace function public.rb_start(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.rb_uid(); r public.rb_rooms; cnt int; s jsonb; k int; wsec int;
begin
  select * into r from public.rb_rooms where code = p_code for update;
  if not found or r.host <> u then raise exception 'só o anfitrião pode começar'; end if;
  if r.phase <> 'lobby' then return; end if;
  select count(*) into cnt from public.rb_players where room_code = p_code;
  if cnt < 2 then raise exception 'são precisos pelo menos 2 jogadores'; end if;
  with o as (select uid, row_number() over (order by random()) - 1 as sq from public.rb_players where room_code = p_code)
  update public.rb_players p set seat = o.sq from o where p.room_code = p_code and p.uid = o.uid;
  s := r.settings;
  k := public.rb_steps_for(cnt, coalesce((s->>'short')::boolean, false));
  wsec := coalesce((s->>'wordSec')::int, 40);
  update public.rb_rooms set phase = 'word', round = 1, step = -1, n = cnt, steps = k,
    deadline = case when wsec > 0 then now() + make_interval(secs => wsec) else null end
  where code = p_code;
  perform public.rb_touch(p_code);
end $$;

create or replace function public.rb_set_card(p_code text, p_options jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.rb_uid(); r public.rb_rooms;
begin
  select * into r from public.rb_rooms where code = p_code;
  if not found or not public.rb_is_member(p_code) then raise exception 'sem acesso'; end if;
  insert into public.rb_cards(room_code, round, uid, options) values (p_code, r.round, u, p_options)
  on conflict (room_code, round, uid) do update set options = excluded.options;
end $$;

-- ---------- avançar ----------
-- Preenche o que falta (piloto automático) e passa ao passo seguinte. Idempotente.
create or replace function public.rb_do_advance(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.rb_rooms; pl record; b int; prev jsonb; sec int; typ text; fallback jsonb;
begin
  select * into r from public.rb_rooms where code = p_code for update;
  if r.phase not in ('word', 'play') then return; end if;
  for pl in select uid, seat from public.rb_players where room_code = p_code and seat is not null loop
    if r.phase = 'word' then b := pl.seat; else b := public.rb_book_for(r.n, pl.seat, r.step); end if;
    if not exists (select 1 from public.rb_entries where room_code = p_code and round = r.round and book = b and step = r.step) then
      if r.phase = 'word' then
        fallback := jsonb_build_object('text', coalesce((select options->0->>'text' from public.rb_cards where room_code = p_code and round = r.round and uid = pl.uid), 'coisa'));
      elsif r.step % 2 = 0 then
        fallback := jsonb_build_object('aspect', 1, 'strokes', '[]'::jsonb);
      else
        fallback := jsonb_build_object('text', '???');
      end if;
      insert into public.rb_entries(room_code, round, book, step, author, auto, payload)
      values (p_code, r.round, b, r.step, pl.uid, true, fallback);
    end if;
  end loop;
  if r.phase = 'word' then
    sec := coalesce((r.settings->>'drawSec')::int, 60);
    update public.rb_rooms set phase = 'play', step = 0, deadline = case when sec > 0 then now() + make_interval(secs => sec) else null end where code = p_code;
  elsif r.step + 1 >= r.steps then
    update public.rb_rooms set phase = 'reveal', reveal_book = 0, deadline = null, marks = '{}' where code = p_code;
  else
    typ := case when (r.step + 1) % 2 = 0 then 'drawSec' else 'guessSec' end;
    sec := coalesce((r.settings->>typ)::int, 45);
    update public.rb_rooms set step = r.step + 1, deadline = case when sec > 0 then now() + make_interval(secs => sec) else null end where code = p_code;
  end if;
  perform public.rb_touch(p_code);
end $$;

create or replace function public.rb_advance(p_code text, p_expected_step int) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.rb_uid(); r public.rb_rooms;
begin
  select * into r from public.rb_rooms where code = p_code;
  if not found or not public.rb_is_member(p_code) then raise exception 'sem acesso'; end if;
  if r.step <> p_expected_step or r.phase not in ('word', 'play') then return; end if; -- já avançou
  if r.host <> u and (r.deadline is null or r.deadline > now()) then
    raise exception 'ainda não terminou o tempo';
  end if;
  perform public.rb_do_advance(p_code);
end $$;

create or replace function public.rb_submit(p_code text, p_step int, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.rb_uid(); r public.rb_rooms; me public.rb_players; b int; missing int;
begin
  select * into r from public.rb_rooms where code = p_code;
  select * into me from public.rb_players where room_code = p_code and uid = u;
  if not found or me.seat is null then raise exception 'sem lugar no jogo'; end if;
  if r.step <> p_step or r.phase not in ('word', 'play') then return; end if; -- atrasado: ignora
  if length(p_payload::text) > 400000 then raise exception 'desenho demasiado grande'; end if;
  if r.phase = 'word' then b := me.seat; else b := public.rb_book_for(r.n, me.seat, r.step); end if;
  insert into public.rb_entries(room_code, round, book, step, author, payload)
  values (p_code, r.round, b, r.step, u, p_payload)
  on conflict (room_code, round, book, step) do update set payload = excluded.payload, auto = false
    where public.rb_entries.author = u;
  update public.rb_players set last_seen = now() where room_code = p_code and uid = u;
  select count(*) into missing from public.rb_players p
   where p.room_code = p_code and p.seat is not null
     and not exists (select 1 from public.rb_entries e where e.room_code = p_code and e.round = r.round and e.step = r.step and e.author = p.uid);
  if missing = 0 then perform public.rb_do_advance(p_code); else perform public.rb_touch(p_code); end if;
end $$;

-- ---------- fim de ronda ----------
create or replace function public.rb_set_reveal(p_code text, p_book int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rb_rooms set reveal_book = p_book where code = p_code and host = public.rb_uid() and phase = 'reveal';
  perform public.rb_touch(p_code);
end $$;

create or replace function public.rb_mark(p_code text, p_key text, p_val boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rb_rooms set marks = case when p_val is null then marks - p_key else marks || jsonb_build_object(p_key, p_val) end
   where code = p_code and host = public.rb_uid();
  perform public.rb_touch(p_code);
end $$;

create or replace function public.rb_next(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.rb_rooms; wsec int;
begin
  select * into r from public.rb_rooms where code = p_code for update;
  if not found or r.host <> public.rb_uid() or r.phase <> 'reveal' then return; end if;
  if r.round >= coalesce((r.settings->>'rounds')::int, 1) then
    update public.rb_rooms set phase = 'end' where code = p_code;
  else
    wsec := coalesce((r.settings->>'wordSec')::int, 40);
    update public.rb_rooms set phase = 'word', round = r.round + 1, step = -1, marks = '{}',
      deadline = case when wsec > 0 then now() + make_interval(secs => wsec) else null end where code = p_code;
  end if;
  perform public.rb_touch(p_code);
end $$;

-- Volta ao lobby (jogar outra vez com os mesmos jogadores).
create or replace function public.rb_reset(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.rb_rooms where code = p_code and host = public.rb_uid()) then return; end if;
  delete from public.rb_entries where room_code = p_code;
  delete from public.rb_cards where room_code = p_code;
  update public.rb_players set seat = null where room_code = p_code;
  update public.rb_rooms set phase = 'lobby', round = 0, step = -1, n = 0, steps = 0, deadline = null, marks = '{}' where code = p_code;
  perform public.rb_touch(p_code);
end $$;

-- ---------- estado para o cliente ----------
create or replace function public.rb_state(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.rb_uid(); r public.rb_rooms; me public.rb_players; b int; task jsonb := null; done jsonb; entries jsonb := null;
begin
  select * into r from public.rb_rooms where code = p_code;
  if not found then return null; end if;
  select * into me from public.rb_players where room_code = p_code and uid = u;
  if not found then return jsonb_build_object('error', 'not_member'); end if;
  if r.phase in ('word', 'play') and me.seat is not null then
    if r.phase = 'word' then b := me.seat; else b := public.rb_book_for(r.n, me.seat, r.step); end if;
    task := jsonb_build_object('book', b, 'step', r.step,
      'input', (select payload from public.rb_entries where room_code = p_code and round = r.round and book = b and step = r.step - 1),
      'mine', (select payload from public.rb_entries where room_code = p_code and round = r.round and book = b and step = r.step and author = u),
      'card', (select options from public.rb_cards where room_code = p_code and round = r.round and uid = u));
  end if;
  if r.phase in ('word', 'play') then
    select coalesce(jsonb_agg(e.author), '[]') into done from public.rb_entries e where e.room_code = p_code and e.round = r.round and e.step = r.step;
  end if;
  if r.phase in ('reveal', 'end') then
    select coalesce(jsonb_agg(jsonb_build_object('book', book, 'step', step, 'author', author, 'auto', auto, 'payload', payload) order by book, step), '[]')
      into entries from public.rb_entries where room_code = p_code and round = r.round;
  end if;
  return jsonb_build_object(
    'room', jsonb_build_object('code', r.code, 'host', r.host, 'phase', r.phase, 'round', r.round, 'step', r.step, 'n', r.n,
      'steps', r.steps, 'settings', r.settings, 'deadline', r.deadline, 'reveal_book', r.reveal_book, 'marks', r.marks,
      'version', r.version, 'now', now()),
    'me', jsonb_build_object('uid', u, 'seat', me.seat),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('uid', uid, 'name', name, 'color', color, 'seat', seat,
        'away', last_seen < now() - interval '45 seconds') order by coalesce(seat, 99), last_seen), '[]') from public.rb_players where room_code = p_code),
    'task', task, 'done', done, 'entries', entries);
end $$;

revoke all on function public.rb_do_advance(text), public.rb_touch(text) from public, anon, authenticated;
grant execute on function public.rb_create(text, jsonb), public.rb_join(text, text), public.rb_leave(text), public.rb_ping(text),
  public.rb_start(text), public.rb_set_card(text, jsonb), public.rb_advance(text, int), public.rb_submit(text, int, jsonb),
  public.rb_set_reveal(text, int), public.rb_mark(text, text, boolean), public.rb_next(text), public.rb_reset(text),
  public.rb_state(text), public.rb_is_member(text) to authenticated;
revoke execute on function public.rb_create(text, jsonb), public.rb_join(text, text), public.rb_leave(text), public.rb_ping(text),
  public.rb_start(text), public.rb_set_card(text, jsonb), public.rb_advance(text, int), public.rb_submit(text, int, jsonb),
  public.rb_set_reveal(text, int), public.rb_mark(text, text, boolean), public.rb_next(text), public.rb_reset(text),
  public.rb_state(text), public.rb_is_member(text) from anon, public;

-- Realtime: o cliente ouve alterações à sala e aos jogadores (e depois chama rb_state).
do $$ begin
  alter publication supabase_realtime add table public.rb_rooms;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.rb_players;
exception when others then null; end $$;

-- ---------- definições do lobby e transferência de anfitrião ----------
create or replace function public.rb_set_settings(p_code text, p_settings jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rb_rooms set settings = coalesce(p_settings, '{}') where code = p_code and host = public.rb_uid() and phase = 'lobby';
  perform public.rb_touch(p_code);
end $$;

-- Se o anfitrião está ausente há mais de 60 s, um jogador da sala assume o papel.
create or replace function public.rb_take_host(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.rb_uid(); r public.rb_rooms;
begin
  select * into r from public.rb_rooms where code = p_code for update;
  if not found or not public.rb_is_member(p_code) then return false; end if;
  if r.host = u then return true; end if;
  if exists (select 1 from public.rb_players where room_code = p_code and uid = r.host and last_seen > now() - interval '60 seconds') then return false; end if;
  update public.rb_rooms set host = u where code = p_code;
  perform public.rb_touch(p_code);
  return true;
end $$;

revoke execute on function public.rb_set_settings(text, jsonb), public.rb_take_host(text) from anon, public;
grant execute on function public.rb_set_settings(text, jsonb), public.rb_take_host(text) to authenticated;
alter table public.rb_rooms add column if not exists scores jsonb not null default '{}';

create or replace function public.rb_save_scores(p_code text, p_round int, p_pts jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rb_rooms set scores = scores || jsonb_build_object(p_round::text, p_pts)
   where code = p_code and host = public.rb_uid() and phase in ('reveal', 'end');
  perform public.rb_touch(p_code);
end $$;
revoke execute on function public.rb_save_scores(text, int, jsonb) from anon, public;
grant execute on function public.rb_save_scores(text, int, jsonb) to authenticated;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.rb_state(text)'::regprocedure);
  d := replace(d, '''marks'', r.marks,', '''marks'', r.marks, ''scores'', r.scores,');
  if d not like '%''scores'', r.scores%' then raise exception 'rb_state não foi alterada'; end if;
  execute d;
  d := pg_get_functiondef('public.rb_reset(text)'::regprocedure);
  d := replace(d, 'deadline = null, marks = ''{}'' where', 'deadline = null, marks = ''{}'', scores = ''{}'' where');
  if d not like '%scores = ''{}''%' then raise exception 'rb_reset não foi alterada'; end if;
  execute d;
end $$;

-- ---------- Visual v2: reações na revelação e caras dos avatares ----------
alter table public.rb_rooms add column if not exists reactions jsonb not null default '{}';

create or replace function public.rb_react(p_code text, p_book int, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare u text := public.rb_uid()::text; b text := p_book::text; cur jsonb;
begin
  if p_kind not in ('hah', 'gen', 'que') or p_book < 0 or p_book > 50 then return; end if;
  if not exists (select 1 from public.rb_players where room_code = p_code and uid = public.rb_uid()) then return; end if;
  select reactions into cur from public.rb_rooms where code = p_code and phase = 'reveal' for update;
  if not found then return; end if;
  if cur #> array[b, p_kind, u] is not null then
    cur := cur #- array[b, p_kind, u];
  else
    cur := jsonb_set(cur, array[b], coalesce(cur -> b, '{}'));
    cur := jsonb_set(cur, array[b, p_kind], coalesce(cur -> b -> p_kind, '{}'));
    cur := jsonb_set(cur, array[b, p_kind, u], 'true');
  end if;
  update public.rb_rooms set reactions = cur where code = p_code;
  perform public.rb_touch(p_code);
end $$;

create or replace function public.rb_set_color(p_code text, p_color int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rb_players set color = greatest(0, least(p_color, 999)) where room_code = p_code and uid = public.rb_uid();
  perform public.rb_touch(p_code);
end $$;

revoke execute on function public.rb_react(text, int, text), public.rb_set_color(text, int) from anon, public;
grant execute on function public.rb_react(text, int, text), public.rb_set_color(text, int) to authenticated;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.rb_state(text)'::regprocedure);
  if d not like '%''reactions'', r.reactions%' then
    d := replace(d, '''marks'', r.marks,', '''marks'', r.marks, ''reactions'', r.reactions,');
    if d not like '%''reactions'', r.reactions%' then raise exception 'rb_state não foi alterada'; end if;
    execute d;
  end if;
  d := pg_get_functiondef('public.rb_next(text)'::regprocedure);
  if d not like '%reactions = ''{}''%' then
    d := replace(d, 'step = -1, marks = ''{}'',', 'step = -1, marks = ''{}'', reactions = ''{}'',');
    if d not like '%reactions = ''{}''%' then raise exception 'rb_next não foi alterada'; end if;
    execute d;
  end if;
  d := pg_get_functiondef('public.rb_reset(text)'::regprocedure);
  if d not like '%reactions = ''{}''%' then
    d := replace(d, 'scores = ''{}'' where', 'scores = ''{}'', reactions = ''{}'' where');
    if d not like '%reactions = ''{}''%' then raise exception 'rb_reset não foi alterada'; end if;
    execute d;
  end if;
end $$;

-- ---- rabisco próprio como cara (v4) ----
alter table public.rb_players add column if not exists doodle text not null default '';

create or replace function public.rb_set_doodle(p_code text, p_doodle text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rb_players set doodle = left(coalesce(p_doodle, ''), 900) where room_code = p_code and uid = public.rb_uid();
  perform public.rb_touch(p_code);
end $$;

revoke execute on function public.rb_set_doodle(text, text) from anon, public;
grant execute on function public.rb_set_doodle(text, text) to authenticated;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.rb_state(text)'::regprocedure);
  if d not like '%''doodle'', doodle%' then
    d := replace(d, '''color'', color,', '''color'', color, ''doodle'', doodle,');
    if d not like '%''doodle'', doodle%' then raise exception 'rb_state não foi alterada'; end if;
    execute d;
  end if;
end $$;

-- ---- dica opcional: categoria da palavra do livro (v5) ----
do $$
declare d text;
begin
  d := pg_get_functiondef('public.rb_state(text)'::regprocedure);
  if d not like '%''hint'', (select%' then
    d := replace(d, '''card'', (select options from public.rb_cards', '''hint'', (select payload->>''hint'' from public.rb_entries where room_code = p_code and round = r.round and book = b and step = -1), ''card'', (select options from public.rb_cards');
    if d not like '%''hint'', (select%' then raise exception 'rb_state não foi alterada'; end if;
    execute d;
  end if;
end $$;
