-- Episode Club · migration 0010
-- Avatars are now original illustrations (no photos of real people). Move every stored avatar onto one:
-- each old TV-character id maps to its own illustration, and old emojis / anything unknown get the retro TV.
-- The app maps old values the same way on the fly (src/lib/avatars.ts), so it's safe to run any time.

update public.profiles p
set avatar_emoji = coalesce(m.new_id, 'retro-tv')
from public.profiles src
left join (values
  ('sop-tony', 'directors-chair'), ('st-eleven', 'retro-tv'), ('succ-kendall', 'trophy'),
  ('hacks-deborah', 'spotlight'), ('got-dany', 'moon'), ('bear-carmy', 'soda'), ('probst', 'megaphone'),
  ('wed-wednesday', 'masks'), ('sham-fiona', 'couch'), ('got-tyrion', 'film-reel'), ('euph-rue', '3d-glasses'),
  ('chern-legasov', 'projector'), ('succ-shiv', 'star'), ('hand-june', 'film-strip'), ('keoghan', 'movie-camera'),
  ('girls-hannah', 'popcorn'), ('andor-cassian', 'remote'), ('wl-tanya', 'ticket'), ('adults-samir', 'vhs'),
  ('dwts-carrieann', 'clapper')
) as m (old_id, new_id) on m.old_id = src.avatar_emoji
where p.id = src.id
  and src.avatar_emoji not in (
    'popcorn', 'film-reel', 'retro-tv', 'clapper', 'ticket', '3d-glasses', 'directors-chair', 'spotlight',
    'remote', 'vhs', 'projector', 'megaphone', 'movie-camera', 'soda', 'masks', 'couch', 'trophy', 'moon',
    'star', 'film-strip'
  );

-- New profiles start on the retro TV instead of the 📺 emoji.
alter table public.profiles alter column avatar_emoji set default 'retro-tv';
