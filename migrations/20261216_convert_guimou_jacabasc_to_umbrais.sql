-- Execute uma vez no Supabase SQL Editor.
-- Corrige os Jacabasc de @guimou que foram salvos como cards normais.
begin;

update public.aniimo_copies as copy
set
  background_mode = 'umbrais',
  aniimo_key = copy.aniimo_path || '|umbrais'
from public.profiles as profile
where copy.user_id = profile.id
  and lower(profile.username) = 'guimou'
  and copy.aniimo_path = '/item/018/basic-form/300301'
  and copy.background_mode = 'normal';

commit;
