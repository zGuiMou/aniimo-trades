alter table public.profiles
  add column if not exists player_id text not null default '';

alter table public.profiles
  drop constraint if exists profiles_player_id_length_check;

alter table public.profiles
  add constraint profiles_player_id_length_check
    check (char_length(player_id) <= 64);

notify pgrst, 'reload schema';
