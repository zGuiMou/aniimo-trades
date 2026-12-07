-- Execute uma vez no Supabase SQL Editor.
-- Converte os cards já marcados por @broto para a variante Umbral.
begin;

update public.aniimo_copies as copy
set
  background_mode = 'umbrais',
  aniimo_key = copy.aniimo_path || '|umbrais'
from public.profiles as profile
where copy.user_id = profile.id
  and lower(profile.username) = 'broto'
  and copy.background_mode = 'normal';

commit;
