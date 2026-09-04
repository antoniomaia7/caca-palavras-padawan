<<<<<<< HEAD
-- Caça-Palavras Padawan: schema do Supabase
-- Execute este arquivo no SQL Editor do projeto Supabase.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  username text not null default 'Jogador',
  display_name text,
  coins integer not null default 100 check (coins >= 0),
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  energy integer not null default 5 check (energy >= 0),
  max_energy integer not null default 5 check (max_energy >= 1),
  energy_updated_at timestamptz not null default now(),
  premium boolean not null default false,
  total_games_played integer not null default 0,
  total_words_found integer not null default 0,
  best_score integer not null default 0,
  best_time integer,
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists best_time integer;
alter table public.profiles add column if not exists energy_updated_at timestamptz;
update public.profiles set energy_updated_at = coalesce(energy_updated_at, now())
  where energy_updated_at is null;
alter table public.profiles alter column energy_updated_at set default now();
alter table public.profiles alter column energy_updated_at set not null;

create table if not exists public.player_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  theme text not null,
  difficulty text not null,
  level integer not null,
  stars integer not null default 0 check (stars between 0 and 3),
  completed boolean not null default false,
  best_time integer,
  played_at timestamptz not null default now(),
  primary key (user_id, theme, difficulty, level)
);

create table if not exists public.player_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  theme text not null,
  difficulty text not null,
  level integer not null,
  score integer not null default 0,
  words_found integer not null default 0,
  total_words integer not null default 0,
  time_spent integer not null default 0,
  hints_used integer not null default 0,
  coins_earned integer not null default 0,
  xp_earned integer not null default 0,
  energy_spent integer not null default 0,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.player_inventory (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null,
  item_type text not null,
  quantity integer not null default 1 check (quantity > 0),
  purchased_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create or replace view public.leaderboard as
select username, best_score as total_score, xp as total_xp,
       total_games_played as games_played, total_words_found as words_found
from public.profiles;

alter table public.profiles enable row level security;
alter table public.player_progress enable row level security;
alter table public.player_sessions enable row level security;
alter table public.player_inventory enable row level security;

drop policy if exists "profiles are readable" on public.profiles;
drop policy if exists "users read own profile" on public.profiles;
create policy "users read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);
drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "users read own progress" on public.player_progress;
create policy "users read own progress" on public.player_progress for select to authenticated using (auth.uid() = user_id);
drop policy if exists "users write own progress" on public.player_progress;
create policy "users write own progress" on public.player_progress for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "users update own progress" on public.player_progress;
create policy "users update own progress" on public.player_progress for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "users read own inventory" on public.player_inventory;
create policy "users read own inventory" on public.player_inventory for select to authenticated using (auth.uid() = user_id);
drop policy if exists "users read own sessions" on public.player_sessions;
create policy "users read own sessions" on public.player_sessions for select to authenticated using (auth.uid() = user_id);

-- O cliente não precisa escrever diretamente no inventário: a compra
-- abaixo é feita pela função purchase_item em uma única transação.
drop policy if exists "users write own inventory" on public.player_inventory;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, username, coins, xp)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    100,
    0
  ) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.add_coins(p_user_id uuid, p_amount integer, p_reason text default 'game_reward')
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() <> p_user_id or p_amount = 0 then raise exception 'invalid request'; end if;
  update public.profiles set coins = coins + p_amount, updated_at = now() where id = p_user_id;
  if not found then raise exception 'profile not found'; end if;
end;
$$;

create or replace function public.add_xp(p_user_id uuid, p_xp integer)
returns json language plpgsql security definer set search_path = public as $$
declare old_level integer; new_total integer; new_level integer;
begin
  if auth.uid() <> p_user_id or p_xp <= 0 then raise exception 'invalid request'; end if;
  select level into old_level from public.profiles where id = p_user_id for update;
  new_total := (select xp from public.profiles where id = p_user_id) + p_xp;
  new_level := floor(new_total / 100)::integer + 1;
  update public.profiles set xp = new_total % 100, level = new_level, updated_at = now() where id = p_user_id;
  return json_build_object('new_xp', new_total % 100, 'new_level', new_level, 'leveled_up', new_level > old_level);
end;
$$;

create or replace function public.refresh_energy(p_user_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  current_energy integer;
  current_max integer;
  last_update timestamptz;
  refill_count integer;
begin
  if auth.uid() <> p_user_id then raise exception 'unauthorized'; end if;
  select energy, max_energy, energy_updated_at
    into current_energy, current_max, last_update
    from public.profiles
    where id = p_user_id
    for update;
  if not found then raise exception 'profile not found'; end if;

  refill_count := floor(extract(epoch from (now() - last_update)) / 600)::integer;
  if refill_count > 0 and current_energy < current_max then
    update public.profiles
    set energy = least(current_max, current_energy + refill_count),
        energy_updated_at = last_update + (refill_count * interval '10 minutes'),
        updated_at = now()
    where id = p_user_id;
    current_energy := least(current_max, current_energy + refill_count);
  end if;
  return current_energy;
end;
$$;

create or replace function public.spend_energy(p_user_id uuid, p_amount integer)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() <> p_user_id or p_amount <= 0 then return false; end if;
  perform public.refresh_energy(p_user_id);
  update public.profiles
  set energy = case when premium then energy else energy - p_amount end,
      energy_updated_at = now(),
      updated_at = now()
  where id = p_user_id and (premium or energy >= p_amount);
  return found;
end;
$$;

create or replace function public.restore_energy(p_user_id uuid, p_amount integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() <> p_user_id or p_amount <= 0 then raise exception 'invalid request'; end if;
  update public.profiles
  set energy = least(max_energy, energy + p_amount),
      energy_updated_at = now(),
      updated_at = now()
  where id = p_user_id;
end;
$$;

create or replace function public.record_game(
  p_user_id uuid, p_theme text, p_difficulty text, p_level integer,
  p_score integer default 0, p_words_found integer default 0, p_total_words integer default 0,
  p_time_spent integer default 0, p_hints_used integer default 0, p_coins_earned integer default 0,
  p_xp_earned integer default 0, p_energy_spent integer default 0, p_completed boolean default false
) returns uuid language plpgsql security definer set search_path = public as $$
declare session_id uuid;
begin
  if auth.uid() <> p_user_id then raise exception 'unauthorized'; end if;
  if p_level < 1
     or p_score < 0
     or p_words_found < 0
     or p_total_words < 0
     or p_words_found > p_total_words
     or p_time_spent < 0
     or p_hints_used < 0
     or p_coins_earned < 0
     or p_xp_earned < 0
     or p_energy_spent < 0
  then
    raise exception 'invalid game data';
  end if;
  insert into public.player_sessions (user_id, theme, difficulty, level, score, words_found, total_words, time_spent, hints_used, coins_earned, xp_earned, energy_spent, completed)
  values (p_user_id, p_theme, p_difficulty, p_level, p_score, p_words_found, p_total_words, p_time_spent, p_hints_used, p_coins_earned, p_xp_earned, p_energy_spent, p_completed)
  returning id into session_id;
  update public.profiles set
    coins = coins + p_coins_earned,
    xp = (xp + p_xp_earned) % 100,
    level = floor((xp + p_xp_earned) / 100)::integer + 1,
    energy = greatest(0, energy - p_energy_spent),
    total_games_played = total_games_played + 1,
    total_words_found = total_words_found + p_words_found,
     best_score = greatest(best_score, p_score),
     best_time = case
       when p_completed and (best_time is null or p_time_spent < best_time) then p_time_spent
       else best_time
     end,
     updated_at = now()
  where id = p_user_id;
  if not found then raise exception 'profile not found'; end if;

  if p_completed then
    insert into public.player_progress
      (user_id, theme, difficulty, level, stars, completed, best_time, played_at)
    values
      (p_user_id, p_theme, p_difficulty, p_level, 3, true, p_time_spent, now())
    on conflict (user_id, theme, difficulty, level) do update set
      stars = greatest(player_progress.stars, excluded.stars),
      completed = true,
      best_time = case
        when player_progress.best_time is null then excluded.best_time
        when excluded.best_time is null then player_progress.best_time
        else least(player_progress.best_time, excluded.best_time)
      end,
      played_at = now();
  end if;

  return session_id;
end;
$$;

-- Catálogo controlado pelo servidor. O preço enviado pelo navegador
-- não é usado para autorizar uma compra.
create table if not exists public.shop_items (
  item_id text primary key,
  item_type text not null,
  price integer not null check (price >= 0),
  active boolean not null default true
);

insert into public.shop_items (item_id, item_type, price) values
  ('theme_dark', 'theme', 100),
  ('theme_neon', 'theme', 200),
  ('theme_ocean', 'theme', 150),
  ('hint_pack', 'consumable', 50),
  ('energy_refill', 'consumable', 30),
  ('xp_boost', 'consumable', 80),
  ('avatar_gold', 'avatar', 500),
  ('avatar_ninja', 'avatar', 300)
on conflict (item_id) do update set
  item_type = excluded.item_type,
  price = excluded.price;

alter table public.shop_items enable row level security;
drop policy if exists "shop catalog is readable" on public.shop_items;
create policy "shop catalog is readable" on public.shop_items
  for select to anon, authenticated using (active = true);

create or replace function public.purchase_item(
  p_user_id uuid,
  p_item_id text,
  p_quantity integer default 1
) returns json language plpgsql security definer set search_path = public as $$
declare
  catalog_item public.shop_items%rowtype;
  new_quantity integer;
  total_price integer;
begin
  if auth.uid() <> p_user_id or p_quantity <= 0 then
    raise exception 'invalid request';
  end if;

  select * into catalog_item
  from public.shop_items
  where item_id = p_item_id and active = true;
  if not found then raise exception 'item not found'; end if;

  total_price := catalog_item.price * p_quantity;

  update public.profiles
  set coins = coins - total_price, updated_at = now()
  where id = p_user_id and coins >= total_price;
  if not found then raise exception 'insufficient coins'; end if;

  insert into public.player_inventory (user_id, item_id, item_type, quantity)
  values (p_user_id, catalog_item.item_id, catalog_item.item_type, p_quantity)
  on conflict (user_id, item_id) do update set
    quantity = player_inventory.quantity + excluded.quantity,
    item_type = excluded.item_type
  returning quantity into new_quantity;

  return json_build_object(
    'item_id', catalog_item.item_id,
    'item_type', catalog_item.item_type,
    'quantity', new_quantity,
    'price', total_price
  );
end;
$$;

grant select on public.leaderboard to authenticated;
grant execute on function public.add_coins(uuid, integer, text) to authenticated;
grant execute on function public.add_xp(uuid, integer) to authenticated;
grant execute on function public.spend_energy(uuid, integer) to authenticated;
grant execute on function public.restore_energy(uuid, integer) to authenticated;
grant execute on function public.record_game(uuid, text, text, integer, integer, integer, integer, integer, integer, integer, integer, integer, boolean) to authenticated;
grant select on public.shop_items to anon, authenticated;
grant execute on function public.purchase_item(uuid, text, integer) to authenticated;
=======
-- Caça-Palavras Padawan: schema do Supabase
-- Execute este arquivo no SQL Editor do projeto Supabase.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  username text not null default 'Jogador',
  display_name text,
  coins integer not null default 100 check (coins >= 0),
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  energy integer not null default 5 check (energy >= 0),
  max_energy integer not null default 5 check (max_energy >= 1),
  energy_updated_at timestamptz not null default now(),
  premium boolean not null default false,
  total_games_played integer not null default 0,
  total_words_found integer not null default 0,
  best_score integer not null default 0,
  best_time integer,
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists best_time integer;
alter table public.profiles add column if not exists energy_updated_at timestamptz;
update public.profiles set energy_updated_at = coalesce(energy_updated_at, now())
  where energy_updated_at is null;
alter table public.profiles alter column energy_updated_at set default now();
alter table public.profiles alter column energy_updated_at set not null;

create table if not exists public.player_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  theme text not null,
  difficulty text not null,
  level integer not null,
  stars integer not null default 0 check (stars between 0 and 3),
  completed boolean not null default false,
  best_time integer,
  played_at timestamptz not null default now(),
  primary key (user_id, theme, difficulty, level)
);

create table if not exists public.player_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  theme text not null,
  difficulty text not null,
  level integer not null,
  score integer not null default 0,
  words_found integer not null default 0,
  total_words integer not null default 0,
  time_spent integer not null default 0,
  hints_used integer not null default 0,
  coins_earned integer not null default 0,
  xp_earned integer not null default 0,
  energy_spent integer not null default 0,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.player_inventory (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null,
  item_type text not null,
  quantity integer not null default 1 check (quantity > 0),
  purchased_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create or replace view public.leaderboard as
select username, best_score as total_score, xp as total_xp,
       total_games_played as games_played, total_words_found as words_found
from public.profiles;

alter table public.profiles enable row level security;
alter table public.player_progress enable row level security;
alter table public.player_sessions enable row level security;
alter table public.player_inventory enable row level security;

drop policy if exists "profiles are readable" on public.profiles;
drop policy if exists "users read own profile" on public.profiles;
create policy "users read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);
drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "users read own progress" on public.player_progress;
create policy "users read own progress" on public.player_progress for select to authenticated using (auth.uid() = user_id);
drop policy if exists "users write own progress" on public.player_progress;
create policy "users write own progress" on public.player_progress for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "users update own progress" on public.player_progress;
create policy "users update own progress" on public.player_progress for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "users read own inventory" on public.player_inventory;
create policy "users read own inventory" on public.player_inventory for select to authenticated using (auth.uid() = user_id);
drop policy if exists "users read own sessions" on public.player_sessions;
create policy "users read own sessions" on public.player_sessions for select to authenticated using (auth.uid() = user_id);

-- O cliente não precisa escrever diretamente no inventário: a compra
-- abaixo é feita pela função purchase_item em uma única transação.
drop policy if exists "users write own inventory" on public.player_inventory;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, username, coins, xp)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    100,
    0
  ) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.add_coins(p_user_id uuid, p_amount integer, p_reason text default 'game_reward')
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() <> p_user_id or p_amount = 0 then raise exception 'invalid request'; end if;
  update public.profiles set coins = coins + p_amount, updated_at = now() where id = p_user_id;
  if not found then raise exception 'profile not found'; end if;
end;
$$;

create or replace function public.add_xp(p_user_id uuid, p_xp integer)
returns json language plpgsql security definer set search_path = public as $$
declare old_level integer; new_total integer; new_level integer;
begin
  if auth.uid() <> p_user_id or p_xp <= 0 then raise exception 'invalid request'; end if;
  select level into old_level from public.profiles where id = p_user_id for update;
  new_total := (select xp from public.profiles where id = p_user_id) + p_xp;
  new_level := floor(new_total / 100)::integer + 1;
  update public.profiles set xp = new_total % 100, level = new_level, updated_at = now() where id = p_user_id;
  return json_build_object('new_xp', new_total % 100, 'new_level', new_level, 'leveled_up', new_level > old_level);
end;
$$;

create or replace function public.refresh_energy(p_user_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  current_energy integer;
  current_max integer;
  last_update timestamptz;
  refill_count integer;
begin
  if auth.uid() <> p_user_id then raise exception 'unauthorized'; end if;
  select energy, max_energy, energy_updated_at
    into current_energy, current_max, last_update
    from public.profiles
    where id = p_user_id
    for update;
  if not found then raise exception 'profile not found'; end if;

  refill_count := floor(extract(epoch from (now() - last_update)) / 600)::integer;
  if refill_count > 0 and current_energy < current_max then
    update public.profiles
    set energy = least(current_max, current_energy + refill_count),
        energy_updated_at = last_update + (refill_count * interval '10 minutes'),
        updated_at = now()
    where id = p_user_id;
    current_energy := least(current_max, current_energy + refill_count);
  end if;
  return current_energy;
end;
$$;

create or replace function public.spend_energy(p_user_id uuid, p_amount integer)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() <> p_user_id or p_amount <= 0 then return false; end if;
  perform public.refresh_energy(p_user_id);
  update public.profiles
  set energy = case when premium then energy else energy - p_amount end,
      energy_updated_at = now(),
      updated_at = now()
  where id = p_user_id and (premium or energy >= p_amount);
  return found;
end;
$$;

create or replace function public.restore_energy(p_user_id uuid, p_amount integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() <> p_user_id or p_amount <= 0 then raise exception 'invalid request'; end if;
  update public.profiles
  set energy = least(max_energy, energy + p_amount),
      energy_updated_at = now(),
      updated_at = now()
  where id = p_user_id;
end;
$$;

create or replace function public.record_game(
  p_user_id uuid, p_theme text, p_difficulty text, p_level integer,
  p_score integer default 0, p_words_found integer default 0, p_total_words integer default 0,
  p_time_spent integer default 0, p_hints_used integer default 0, p_coins_earned integer default 0,
  p_xp_earned integer default 0, p_energy_spent integer default 0, p_completed boolean default false
) returns uuid language plpgsql security definer set search_path = public as $$
declare session_id uuid;
begin
  if auth.uid() <> p_user_id then raise exception 'unauthorized'; end if;
  if p_level < 1
     or p_score < 0
     or p_words_found < 0
     or p_total_words < 0
     or p_words_found > p_total_words
     or p_time_spent < 0
     or p_hints_used < 0
     or p_coins_earned < 0
     or p_xp_earned < 0
     or p_energy_spent < 0
  then
    raise exception 'invalid game data';
  end if;
  insert into public.player_sessions (user_id, theme, difficulty, level, score, words_found, total_words, time_spent, hints_used, coins_earned, xp_earned, energy_spent, completed)
  values (p_user_id, p_theme, p_difficulty, p_level, p_score, p_words_found, p_total_words, p_time_spent, p_hints_used, p_coins_earned, p_xp_earned, p_energy_spent, p_completed)
  returning id into session_id;
  update public.profiles set
    coins = coins + p_coins_earned,
    xp = (xp + p_xp_earned) % 100,
    level = floor((xp + p_xp_earned) / 100)::integer + 1,
    energy = greatest(0, energy - p_energy_spent),
    total_games_played = total_games_played + 1,
    total_words_found = total_words_found + p_words_found,
     best_score = greatest(best_score, p_score),
     best_time = case
       when p_completed and (best_time is null or p_time_spent < best_time) then p_time_spent
       else best_time
     end,
     updated_at = now()
  where id = p_user_id;
  if not found then raise exception 'profile not found'; end if;

  if p_completed then
    insert into public.player_progress
      (user_id, theme, difficulty, level, stars, completed, best_time, played_at)
    values
      (p_user_id, p_theme, p_difficulty, p_level, 3, true, p_time_spent, now())
    on conflict (user_id, theme, difficulty, level) do update set
      stars = greatest(player_progress.stars, excluded.stars),
      completed = true,
      best_time = case
        when player_progress.best_time is null then excluded.best_time
        when excluded.best_time is null then player_progress.best_time
        else least(player_progress.best_time, excluded.best_time)
      end,
      played_at = now();
  end if;

  return session_id;
end;
$$;

-- Catálogo controlado pelo servidor. O preço enviado pelo navegador
-- não é usado para autorizar uma compra.
create table if not exists public.shop_items (
  item_id text primary key,
  item_type text not null,
  price integer not null check (price >= 0),
  active boolean not null default true
);

insert into public.shop_items (item_id, item_type, price) values
  ('theme_dark', 'theme', 100),
  ('theme_neon', 'theme', 200),
  ('theme_ocean', 'theme', 150),
  ('hint_pack', 'consumable', 50),
  ('energy_refill', 'consumable', 30),
  ('xp_boost', 'consumable', 80),
  ('avatar_gold', 'avatar', 500),
  ('avatar_ninja', 'avatar', 300)
on conflict (item_id) do update set
  item_type = excluded.item_type,
  price = excluded.price;

alter table public.shop_items enable row level security;
drop policy if exists "shop catalog is readable" on public.shop_items;
create policy "shop catalog is readable" on public.shop_items
  for select to anon, authenticated using (active = true);

create or replace function public.purchase_item(
  p_user_id uuid,
  p_item_id text,
  p_quantity integer default 1
) returns json language plpgsql security definer set search_path = public as $$
declare
  catalog_item public.shop_items%rowtype;
  new_quantity integer;
  total_price integer;
begin
  if auth.uid() <> p_user_id or p_quantity <= 0 then
    raise exception 'invalid request';
  end if;

  select * into catalog_item
  from public.shop_items
  where item_id = p_item_id and active = true;
  if not found then raise exception 'item not found'; end if;

  total_price := catalog_item.price * p_quantity;

  update public.profiles
  set coins = coins - total_price, updated_at = now()
  where id = p_user_id and coins >= total_price;
  if not found then raise exception 'insufficient coins'; end if;

  insert into public.player_inventory (user_id, item_id, item_type, quantity)
  values (p_user_id, catalog_item.item_id, catalog_item.item_type, p_quantity)
  on conflict (user_id, item_id) do update set
    quantity = player_inventory.quantity + excluded.quantity,
    item_type = excluded.item_type
  returning quantity into new_quantity;

  return json_build_object(
    'item_id', catalog_item.item_id,
    'item_type', catalog_item.item_type,
    'quantity', new_quantity,
    'price', total_price
  );
end;
$$;

grant select on public.leaderboard to authenticated;
grant execute on function public.add_coins(uuid, integer, text) to authenticated;
grant execute on function public.add_xp(uuid, integer) to authenticated;
grant execute on function public.spend_energy(uuid, integer) to authenticated;
grant execute on function public.restore_energy(uuid, integer) to authenticated;
grant execute on function public.record_game(uuid, text, text, integer, integer, integer, integer, integer, integer, integer, integer, integer, boolean) to authenticated;
grant select on public.shop_items to anon, authenticated;
grant execute on function public.purchase_item(uuid, text, integer) to authenticated;
>>>>>>> 64e00fc08876932b6248e3645a78629ddbddc9f1
