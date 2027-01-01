-- Comet sync. Paste all of this into Supabase > SQL Editor and press Run. Running it again changes nothing.

-- One row per thing logged: an entry, a habit, a setting. Every row belongs to one user.
create table if not exists public.items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  store text not null check (length(store) between 1 and 40),
  id text not null check (length(id) between 1 and 200),
  data jsonb check (pg_column_size(data) < 300000),
  deleted boolean not null default false,
  -- When it was last edited, in ms. The newest edit wins.
  changed bigint not null,
  -- Counts up with every saved change, so a device can ask for what is new to it.
  seq bigint not null,
  primary key (user_id, store, id)
);
create index if not exists items_new on public.items (user_id, seq);
create sequence if not exists public.items_seq;

create or replace function public.items_stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- A device with a wrong clock can't block later edits.
  new.changed := least(new.changed, (extract(epoch from clock_timestamp()) * 1000)::bigint + 60000);
  if tg_op = 'UPDATE' and new.changed < old.changed then
    return null;
  end if;
  -- One save at a time for each user, so numbers become visible in order and none is missed.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 0));
  new.seq := nextval('public.items_seq');
  return new;
end $$;
revoke all on function public.items_stamp() from public;

drop trigger if exists items_stamp on public.items;
create trigger items_stamp before insert or update on public.items
  for each row execute function public.items_stamp();

-- Only signed-in users get in, and only to their own rows.
alter table public.items enable row level security;
revoke all on public.items from anon, authenticated;
revoke all on sequence public.items_seq from anon, authenticated;
grant select, insert, update, delete on public.items to authenticated;

drop policy if exists "own rows" on public.items;
create policy "own rows" on public.items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
