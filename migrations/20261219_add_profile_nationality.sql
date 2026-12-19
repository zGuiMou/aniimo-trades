alter table public.profiles
  add column if not exists nationality text;

alter table public.profiles
  drop constraint if exists profiles_nationality_check;
