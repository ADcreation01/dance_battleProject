-- PRO-3: not every artist is a judge. At profile creation the artist says whether they have been a
-- judge. Only then does the public page show judge details: the Judge tag, the number of events they
-- joined as a judge and the top events they judged. Without the declaration none of that shows,
-- even if an organizer added them as a judge of an event.
--
-- It is public (the page shows it), and only the owner can change it, the same as the rest of the
-- profile: the update right below is limited to named columns, and the owner policy on profiles
-- already limits the row.

alter table public.profiles
  add column judge_declared boolean not null default false;

grant update (judge_declared) on public.profiles to authenticated;
