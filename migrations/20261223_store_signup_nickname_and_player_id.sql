-- Execute uma vez no Supabase SQL Editor.
-- Usa os metadados enviados pelo cadastro para criar o perfil com Nick e ID opcional.
alter table public.profiles
  add column if not exists player_id text not null default '';

alter table public.profiles
  drop constraint if exists profiles_player_id_length_check;

alter table public.profiles
  add constraint profiles_player_id_length_check
    check (char_length(player_id) <= 64);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  signup_username text := btrim(coalesce(new.raw_user_meta_data->>'username', ''));
  signup_player_id text := btrim(coalesce(new.raw_user_meta_data->>'player_id', ''));
begin
  if signup_username !~ '^[A-Za-z0-9_]{3,24}$' then
    raise exception 'Nickname must contain 3 to 24 letters, numbers, or underscores';
  end if;
  if char_length(signup_player_id) > 64 then
    raise exception 'Player ID must contain at most 64 characters';
  end if;

  begin
    insert into public.profiles (id, username, player_id)
    values (new.id, signup_username, signup_player_id);
  exception when unique_violation then
    raise exception 'This nickname is already in use';
  end;
  return new;
end;
$$;

notify pgrst, 'reload schema';
