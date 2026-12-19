alter table public.profiles
  add column if not exists nationality text;

update public.profiles
set nationality = case nationality
  when 'br' then '🇧🇷'
  when 'us' then '🇺🇸'
  when '🇧🇷' then '🇧🇷'
  when '🇺🇸' then '🇺🇸'
  else null
end
where nationality is not null;

alter table public.profiles
  drop constraint if exists profiles_nationality_check;

alter table public.profiles
  add constraint profiles_nationality_check
    check (nationality in ('🇧🇷', '🇺🇸'));
