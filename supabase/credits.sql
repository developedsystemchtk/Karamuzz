create function search_credits() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('limit', l.v, 'used', least(coalesce(u.used, 0), l.v), 'remaining', greatest(l.v - coalesce(u.used, 0), 0))
  from (select value::int as v from app_config where key = 'search_limit') l
  left join search_usage u on u.day = (now() at time zone 'America/Los_Angeles')::date
$$;

create function use_search_credit(p_secret text, p_exhausted boolean default false) returns json
language plpgsql security definer set search_path = public as $$
declare v_limit int; v_day date := (now() at time zone 'America/Los_Angeles')::date; v_used int; v_ok boolean := true;
begin
  if p_secret is distinct from (select value from app_config where key = 'api_secret') then raise exception 'forbidden'; end if;
  select value::int into v_limit from app_config where key = 'search_limit';
  insert into search_usage (day, used) values (v_day, 0) on conflict do nothing;
  perform 1 from search_usage where day = v_day for update;
  if p_exhausted then
    update search_usage set used = greatest(used, v_limit) where day = v_day returning used into v_used; v_ok := false;
  else
    select used into v_used from search_usage where day = v_day;
    if v_used >= v_limit then v_ok := false;
    else update search_usage set used = used + 1 where day = v_day returning used into v_used; end if;
  end if;
  return json_build_object('ok', v_ok, 'limit', v_limit, 'used', v_used, 'remaining', greatest(v_limit - v_used, 0));
end $$;

-- ===== เติมเครดิต +100 ด้วยรหัสแอดมิน =====
-- alter table search_usage add column bonus int not null default 0;
-- create table admin_attempts (id bigint generated always as identity primary key, at timestamptz not null default now());
-- alter table admin_attempts enable row level security;
-- ตั้งรหัส: insert into app_config values ('admin_hash', encode(sha256(convert_to('<รหัสของคุณ>','utf8')),'hex')) on conflict (key) do update set value = excluded.value;
-- (ฟังก์ชัน search_credits, use_search_credit, add_search_credits เวอร์ชันล่าสุดอยู่ใน migration credit_topup ของ Supabase)
