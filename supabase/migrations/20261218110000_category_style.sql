-- EVT-1, EVT-2: a category belongs to a dance style (Breaking, Hip-hop, or one the organizer types).
-- The format stays the base format, so a custom category still gets a bracket, judging and results.
-- Null means no style was set (events made before this change, and audience tickets).

alter table public.categories
  add column style text,
  add constraint categories_style_check
    check (style is null or (char_length(btrim(style)) between 2 and 40));

-- The organizer team writes categories directly (RLS policies already limit who), so the new column
-- gets the same column grants as the rest of the editable fields.
grant insert (style) on public.categories to authenticated;
grant update (style) on public.categories to authenticated;
