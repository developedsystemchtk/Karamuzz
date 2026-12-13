-- รันทั้งไฟล์ใน Supabase > SQL Editor

create table rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  created_at timestamptz not null default now()
);

-- โทเคนเจ้าของห้อง แยกตาราง และไม่มี policy = client อ่านไม่ได้
create table room_secrets (
  room_id uuid primary key references rooms on delete cascade,
  host_token text not null
);

create table queue_items (
  id bigint generated always as identity primary key,
  room_id uuid not null references rooms on delete cascade,
  video_id text not null,
  title text not null,
  singer text not null,
  status text not null default 'queued' check (status in ('queued','playing','done')),
  created_at timestamptz not null default now()
);
create index on queue_items (room_id, status, id);

alter table rooms enable row level security;
alter table room_secrets enable row level security;
alter table queue_items enable row level security;
create policy "read rooms" on rooms for select using (true);
create policy "read queue" on queue_items for select using (true);
-- ไม่มี policy insert/update/delete: เขียนได้ผ่านฟังก์ชันด้านล่างเท่านั้น

alter publication supabase_realtime add table queue_items;

create function create_room() returns json
language plpgsql security definer set search_path = public as $$
declare v_code text; v_id uuid; v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  loop
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
      into v_code from generate_series(1, 5);
    exit when not exists (select 1 from rooms where code = v_code);
  end loop;
  insert into rooms (code) values (v_code) returning id into v_id;
  insert into room_secrets (room_id, host_token) values (v_id, v_token);
  return json_build_object('code', v_code, 'host_token', v_token);
end $$;

create function add_song(p_code text, p_video_id text, p_title text, p_singer text) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_room uuid; v_id bigint; v_singer text := btrim(p_singer);
begin
  if p_video_id !~ '^[A-Za-z0-9_-]{11}$' or length(v_singer) not between 1 and 30 or length(p_title) not between 1 and 200 then
    raise exception 'bad_input';
  end if;
  select id into v_room from rooms where code = p_code;
  if v_room is null then raise exception 'room_not_found'; end if;
  perform pg_advisory_xact_lock(hashtext(p_code));
  if (select count(*) from queue_items where room_id = v_room and status = 'queued') >= 50 then raise exception 'queue_full'; end if;
  if exists (select 1 from queue_items where room_id = v_room and status in ('queued','playing') and video_id = p_video_id) then raise exception 'duplicate'; end if;
  if (select count(*) from queue_items where room_id = v_room and status = 'queued' and lower(singer) = lower(v_singer)) >= 3 then raise exception 'singer_limit'; end if;
  insert into queue_items (room_id, video_id, title, singer) values (v_room, p_video_id, p_title, v_singer) returning id into v_id;
  return v_id;
end $$;

-- เล่นเพลงถัดไป. p_from = id เพลงที่หน้าจอคิดว่ากำลังเล่น (null = ยังไม่มี)
-- ถ้าไม่ตรงกับความจริง จะไม่ทำอะไร กันข้ามเพลงซ้ำจากการเรียกซ้อน
create function host_next(p_code text, p_token text, p_from bigint default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_room uuid;
begin
  select r.id into v_room from rooms r join room_secrets s on s.room_id = r.id
    where r.code = p_code and s.host_token = p_token;
  if v_room is null then raise exception 'forbidden'; end if;
  perform pg_advisory_xact_lock(hashtext(p_code));
  if (select id from queue_items where room_id = v_room and status = 'playing') is distinct from p_from then return; end if;
  update queue_items set status = 'done' where room_id = v_room and status = 'playing';
  update queue_items set status = 'playing'
    where id = (select id from queue_items where room_id = v_room and status = 'queued' order by id limit 1);
end $$;

create function host_remove(p_code text, p_token text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare v_room uuid;
begin
  select r.id into v_room from rooms r join room_secrets s on s.room_id = r.id
    where r.code = p_code and s.host_token = p_token;
  if v_room is null then raise exception 'forbidden'; end if;
  update queue_items set status = 'done' where id = p_id and room_id = v_room and status = 'queued';
end $$;

-- ===== เครดิตค้นหา (นับโควตา YouTube search.list) =====
-- หลังรันไฟล์นี้ ให้ตั้ง secret เอง: insert into app_config values ('api_secret','<สุ่มค่ายาว ๆ>');
-- และใส่ค่าเดียวกันใน Vercel เป็น CREDIT_SECRET
create table app_config (key text primary key, value text not null);
alter table app_config enable row level security;
insert into app_config values ('search_limit', '100');
create table search_usage (day date primary key, used int not null default 0);
alter table search_usage enable row level security;
create policy "read usage" on search_usage for select using (true);
alter publication supabase_realtime add table search_usage;
-- ฟังก์ชัน search_credits() และ use_search_credit() ดูในโฟลเดอร์ supabase/credits.sql
