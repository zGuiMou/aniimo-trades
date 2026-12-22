alter table public.profiles
  add column if not exists nationality text;

alter table public.profiles
  add column if not exists country_code text default null;

update public.profiles
set country_code = case nationality
  when 'br' then 'br' when '🇧🇷' then 'br'
  when 'us' then 'us' when '🇺🇸' then 'us'
  else country_code
end
where country_code is null;

alter table public.profiles
  drop constraint if exists profiles_country_code_check;
alter table public.profiles
  add constraint profiles_country_code_check
    check (country_code is null or country_code ~ '^[a-z]{2}$');

notify pgrst, 'reload schema';
