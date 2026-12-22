create table if not exists public.achievement_unlocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  achievement_id text not null check (achievement_id ~ '^[a-z0-9_-]{3,160}$'),
  category text not null check (category in ('collection', 'elements', 'variants', 'quantity')),
  tier text not null default 'gold' check (tier in ('bronze', 'silver', 'gold', 'special')),
  unlocked_at timestamptz not null default now(),
  progress_at_unlock numeric not null check (progress_at_unlock >= 0),
  requirement_at_unlock numeric not null check (requirement_at_unlock > 0),
  catalog_version text not null default '',
  primary key (user_id, achievement_id)
);

create index if not exists achievement_unlocks_user_unlocked_idx
  on public.achievement_unlocks (user_id, unlocked_at desc);

create table if not exists public.achievement_catalog_entries (
  catalog_key text primary key,
  path text not null unique,
  species_id text not null,
  form_id text not null,
  elements text[] not null default '{}',
  active boolean not null default true,
  catalog_version text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists achievement_catalog_entries_active_idx
  on public.achievement_catalog_entries (active, species_id, form_id);

alter table public.achievement_catalog_entries enable row level security;
revoke all on public.achievement_catalog_entries from anon, authenticated;

alter table public.achievement_unlocks enable row level security;
drop policy if exists "Public achievement history is readable" on public.achievement_unlocks;
create policy "Public achievement history is readable"
  on public.achievement_unlocks for select using (true);

-- Inserts are intentionally available only through the function below. The
-- function binds records to auth.uid(), checks the supported identifiers and
-- independently validates the absolute quantity tiers against aniimo_copies.
revoke insert, update, delete on public.achievement_unlocks from anon, authenticated;
grant select on public.achievement_unlocks to anon, authenticated;

create or replace function public.register_achievement_unlocks(p_unlocks jsonb)
returns setof public.achievement_unlocks
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate jsonb;
  candidate_id text;
  candidate_category text;
  candidate_tier text;
  progress_value numeric;
  requirement_value numeric;
  quantity_threshold integer;
  copy_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if jsonb_typeof(coalesce(p_unlocks, '[]'::jsonb)) <> 'array' then
    raise exception 'Achievement payload must be an array';
  end if;

  for candidate in select value from jsonb_array_elements(coalesce(p_unlocks, '[]'::jsonb)) loop
    candidate_id := candidate->>'achievement_id';
    candidate_category := candidate->>'category';
    candidate_tier := coalesce(candidate->>'tier', 'gold');
    progress_value := nullif(candidate->>'progress_at_unlock', '')::numeric;
    requirement_value := nullif(candidate->>'requirement_at_unlock', '')::numeric;

    if candidate_id is null
      or candidate_id !~ '^(collection_(50|70|100)|element_[a-z0-9-]+_(50|70|100)|species_[a-z0-9-]+_complete|form_[a-z0-9-]+_complete|variants_master|quantity_(1|10|25|50|100|200|300|400|500|750|1000))$'
      or candidate_category not in ('collection', 'elements', 'variants', 'quantity')
      or candidate_tier not in ('bronze', 'silver', 'gold', 'special')
      or progress_value is null or requirement_value is null
      or progress_value < requirement_value or requirement_value <= 0 then
      raise exception 'Invalid achievement unlock';
    end if;

    if candidate_id like 'quantity_%' then
      quantity_threshold := substring(candidate_id from 'quantity_([0-9]+)$')::integer;
      select count(*) into copy_count
      from public.aniimo_copies
      where user_id = auth.uid()
        and background_mode = 'umbrais'
        and aniimo_path not ilike '%/prismana-%';
      if copy_count < quantity_threshold then
        raise exception 'Quantity requirement was not met';
      end if;
    end if;

    return query
      insert into public.achievement_unlocks (
        user_id, achievement_id, category, tier, progress_at_unlock,
        requirement_at_unlock, catalog_version
      ) values (
        auth.uid(), candidate_id, candidate_category, candidate_tier,
        progress_value, requirement_value, coalesce(candidate->>'catalog_version', '')
      ) on conflict (user_id, achievement_id) do nothing
      returning *;
  end loop;
end;
$$;

create or replace function public.sync_achievement_catalog(p_entries jsonb, p_catalog_version text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate jsonb;
  entry_key text;
  entry_path text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and is_admin
  ) then
    raise exception 'Only administrators can synchronize the achievement catalog';
  end if;
  if jsonb_typeof(coalesce(p_entries, '[]'::jsonb)) <> 'array'
    or jsonb_array_length(coalesce(p_entries, '[]'::jsonb)) = 0 then
    raise exception 'Achievement catalog cannot be empty';
  end if;

  update public.achievement_catalog_entries set active = false;
  for candidate in select value from jsonb_array_elements(p_entries) loop
    entry_key := candidate->>'catalog_key';
    entry_path := lower(candidate->>'path');
    if entry_key is null or entry_key !~ '^[a-z0-9/_-]{3,240}$'
      or entry_path is null or entry_path !~ '^/item/[0-9]+' then
      raise exception 'Invalid achievement catalog entry';
    end if;
    insert into public.achievement_catalog_entries (
      catalog_key, path, species_id, form_id, elements, active, catalog_version, updated_at
    ) values (
      entry_key,
      entry_path,
      candidate->>'species_id',
      candidate->>'form_id',
      coalesce(array(select jsonb_array_elements_text(coalesce(candidate->'elements', '[]'::jsonb))), '{}'),
      true,
      coalesce(p_catalog_version, ''),
      now()
    ) on conflict (catalog_key) do update set
      path = excluded.path,
      species_id = excluded.species_id,
      form_id = excluded.form_id,
      elements = excluded.elements,
      active = true,
      catalog_version = excluded.catalog_version,
      updated_at = now();
  end loop;
end;
$$;

create or replace function public.register_achievement_unlocks(p_unlocks jsonb)
returns setof public.achievement_unlocks
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate jsonb;
  candidate_id text;
  candidate_category text;
  candidate_tier text;
  threshold integer;
  group_id text;
  current_value numeric;
  requirement_value numeric;
  catalog_total integer;
  copy_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication is required'; end if;
  if jsonb_typeof(coalesce(p_unlocks, '[]'::jsonb)) <> 'array' then
    raise exception 'Achievement payload must be an array';
  end if;

  select count(*) into catalog_total from public.achievement_catalog_entries where active;
  if catalog_total = 0 then raise exception 'Achievement catalog is unavailable'; end if;
  for candidate in select value from jsonb_array_elements(coalesce(p_unlocks, '[]'::jsonb)) loop
    candidate_id := candidate->>'achievement_id';
    candidate_category := candidate->>'category';
    candidate_tier := coalesce(candidate->>'tier', 'gold');
    if candidate_id is null
      or candidate_id !~ '^(collection_(50|70|100)|element_[a-z0-9-]+_(50|70|100)|species_[a-z0-9-]+_complete|form_[a-z0-9-]+_complete|variants_master|quantity_(1|10|25|50|100|200|300|400|500|750|1000))$'
      or candidate_category not in ('collection', 'elements', 'variants', 'quantity')
      or candidate_tier not in ('bronze', 'silver', 'gold', 'special') then
      raise exception 'Invalid achievement unlock';
    end if;

    if candidate_id like 'collection_%' then
      threshold := substring(candidate_id from 'collection_([0-9]+)$')::integer;
      select count(distinct catalog.catalog_key) into current_value
      from public.achievement_catalog_entries catalog
      join public.aniimo_copies copy on lower(copy.aniimo_path) = catalog.path
      where catalog.active and copy.user_id = auth.uid() and copy.background_mode = 'umbrais';
      requirement_value := catalog_total * threshold / 100.0;
      if current_value * 100 < catalog_total * threshold then raise exception 'Collection requirement was not met'; end if;
    elsif candidate_id like 'element_%' then
      group_id := substring(candidate_id from '^element_([a-z0-9-]+)_(?:50|70|100)$');
      threshold := substring(candidate_id from '_(50|70|100)$')::integer;
      select count(*) into requirement_value from public.achievement_catalog_entries
      where active and group_id = any(elements);
      select count(distinct catalog.catalog_key) into current_value
      from public.achievement_catalog_entries catalog
      join public.aniimo_copies copy on lower(copy.aniimo_path) = catalog.path
      where catalog.active and group_id = any(catalog.elements)
        and copy.user_id = auth.uid() and copy.background_mode = 'umbrais';
      if requirement_value = 0 or current_value * 100 < requirement_value * threshold then raise exception 'Element requirement was not met'; end if;
      requirement_value := requirement_value * threshold / 100.0;
    elsif candidate_id like 'species_%' then
      group_id := substring(candidate_id from '^species_([a-z0-9-]+)_complete$');
      select count(*) into requirement_value from public.achievement_catalog_entries where active and species_id = group_id;
      select count(distinct catalog.catalog_key) into current_value from public.achievement_catalog_entries catalog
      join public.aniimo_copies copy on lower(copy.aniimo_path) = catalog.path
      where catalog.active and catalog.species_id = group_id and copy.user_id = auth.uid() and copy.background_mode = 'umbrais';
      if requirement_value < 2 or current_value < requirement_value then raise exception 'Species requirement was not met'; end if;
    elsif candidate_id like 'form_%' then
      group_id := substring(candidate_id from '^form_([a-z0-9-]+)_complete$');
      select count(*) into requirement_value from public.achievement_catalog_entries where active and form_id = group_id;
      select count(distinct catalog.catalog_key) into current_value from public.achievement_catalog_entries catalog
      join public.aniimo_copies copy on lower(copy.aniimo_path) = catalog.path
      where catalog.active and catalog.form_id = group_id and copy.user_id = auth.uid() and copy.background_mode = 'umbrais';
      if requirement_value = 0 or current_value < requirement_value then raise exception 'Form requirement was not met'; end if;
    elsif candidate_id = 'variants_master' then
      select count(*) into requirement_value from (
        select species_id from public.achievement_catalog_entries where active group by species_id having count(*) >= 2
        union all
        select form_id from public.achievement_catalog_entries where active group by form_id
      ) groups;
      select count(*) into current_value from (
        select catalog.species_id from public.achievement_catalog_entries catalog left join public.aniimo_copies copy
          on lower(copy.aniimo_path) = catalog.path and copy.user_id = auth.uid() and copy.background_mode = 'umbrais'
        where catalog.active group by catalog.species_id having count(*) >= 2 and count(distinct copy.id) = count(*)
        union all
        select catalog.form_id from public.achievement_catalog_entries catalog left join public.aniimo_copies copy
          on lower(copy.aniimo_path) = catalog.path and copy.user_id = auth.uid() and copy.background_mode = 'umbrais'
        where catalog.active group by catalog.form_id having count(distinct copy.id) = count(*)
      ) groups;
      if requirement_value = 0 or current_value < requirement_value then raise exception 'Variant master requirement was not met'; end if;
    else
      threshold := substring(candidate_id from 'quantity_([0-9]+)$')::integer;
      select count(*) into current_value from public.aniimo_copies
      where user_id = auth.uid() and background_mode = 'umbrais' and aniimo_path not ilike '%/prismana-%';
      requirement_value := threshold;
      if current_value < requirement_value then raise exception 'Quantity requirement was not met'; end if;
    end if;

    return query insert into public.achievement_unlocks (
      user_id, achievement_id, category, tier, progress_at_unlock, requirement_at_unlock, catalog_version
    ) values (
      auth.uid(), candidate_id, candidate_category, candidate_tier, current_value, requirement_value,
      coalesce(candidate->>'catalog_version', '')
    ) on conflict (user_id, achievement_id) do nothing returning *;
  end loop;
end;
$$;

revoke all on function public.register_achievement_unlocks(jsonb) from public;
grant execute on function public.register_achievement_unlocks(jsonb) to authenticated;
revoke all on function public.sync_achievement_catalog(jsonb, text) from public;
grant execute on function public.sync_achievement_catalog(jsonb, text) to authenticated;

notify pgrst, 'reload schema';
