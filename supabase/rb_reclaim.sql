-- Aplicada no Supabase (11/12/2026): recuperar o lugar de um jogador ausente (>45 s) com o mesmo nome.
create or replace function public.rb_reclaim(p_code text, p_target uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := public.rb_uid(); me public.rb_players; alvo public.rb_players;
begin
  p_code := upper(btrim(p_code));
  select * into me from public.rb_players where room_code = p_code and uid = u for update;
  if not found or me.seat is not null then raise exception 'já tens lugar nesta sala'; end if;
  select * into alvo from public.rb_players where room_code = p_code and uid = p_target for update;
  if not found or alvo.seat is null then raise exception 'esse lugar não existe'; end if;
  if alvo.last_seen > now() - interval '45 seconds' then raise exception 'esse jogador ainda está ligado'; end if;
  if lower(regexp_replace(btrim(me.name), ' [0-9]+$', '')) <> lower(btrim(alvo.name)) then
    raise exception 'o nome não corresponde';
  end if;
  delete from public.rb_players where room_code = p_code and uid = u;
  update public.rb_players set uid = u, last_seen = now() where room_code = p_code and uid = p_target;
  update public.rb_entries set author = u where room_code = p_code and author = p_target;
  update public.rb_cards set uid = u where room_code = p_code and uid = p_target;
  update public.rb_rooms set host = u where code = p_code and host = p_target;
  perform public.rb_touch(p_code);
end $$;
grant execute on function public.rb_reclaim(text, uuid) to authenticated;
