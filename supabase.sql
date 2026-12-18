-- Tauschrausch_Boerse: gemeinsamer Markt und Direktchats.
-- Einmal im SQL-Editor des Projekts anwenden. Die frühere Tabelle messages bleibt separat.
begin;

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author text not null check (length(btrim(author)) between 1 and 25),
  title text not null check (length(btrim(title)) between 1 and 60),
  description text not null check (length(btrim(description)) between 1 and 1500),
  gift boolean not null,
  city text not null check (length(btrim(city)) between 1 and 60),
  zip text not null check (zip ~ '^[0-9]{4}$'),
  category text not null check (category in ('Elektronik','Wohnen','Kleidung','Sport','Bücher','Spiele','Sonstiges')),
  quality text not null check (quality in ('Wie neu','Sehr gut','Gut','Gebraucht')),
  photo text not null check (length(photo) < 1200000 and photo like 'data:image/jpeg;base64,%'),
  created timestamptz not null default now()
);

create index offers_owner_idx on public.offers(owner);
create index offers_newest_idx on public.offers(created desc, id);

-- Ein Gespräch wird durch das Paar (Inserat, interessierte Person) bestimmt.
create table public.offer_messages (
  id uuid primary key default gen_random_uuid(),
  item uuid not null references public.offers(id) on delete cascade,
  sender uuid not null default auth.uid() references auth.users(id) on delete cascade,
  guest uuid not null references auth.users(id) on delete cascade,
  nickname text not null check (length(btrim(nickname)) between 1 and 25),
  body text not null check (length(btrim(body)) between 1 and 1500),
  created timestamptz not null default now()
);

create index offer_messages_thread_idx on public.offer_messages(item, guest, created, id);
create index offer_messages_guest_idx on public.offer_messages(guest);
create index offer_messages_sender_idx on public.offer_messages(sender);

alter table public.offers enable row level security;
alter table public.offer_messages enable row level security;
revoke all on public.offers, public.offer_messages from public, anon, authenticated;

grant select on public.offers to anon, authenticated;
grant insert (id, author, title, description, gift, city, zip, category, quality, photo)
  on public.offers to authenticated;
grant update (title, description, gift, city, zip, category, quality, photo)
  on public.offers to authenticated;
grant delete on public.offers to authenticated;
grant select on public.offer_messages to authenticated;
grant insert (item, guest, nickname, body) on public.offer_messages to authenticated;

create policy browse on public.offers for select to anon, authenticated using (true);
create policy create_own on public.offers for insert to authenticated
  with check (owner = (select auth.uid()));
create policy update_own on public.offers for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy delete_own on public.offers for delete to authenticated
  using (owner = (select auth.uid()));

create policy chat_participants on public.offer_messages for select to authenticated
  using (guest = (select auth.uid()) or exists (
    select 1 from public.offers o where o.id = item and o.owner = (select auth.uid())
  ));

-- Der Anbieter antwortet nur in einem bereits von der interessierten Person eröffneten Chat.
-- Eigene SELECT-Policies gelten auch in dieser Funktion.
create schema if not exists private;
grant usage on schema private to authenticated;
create function private.offer_chat_started(target uuid, visitor uuid)
returns boolean language plpgsql stable security invoker set search_path = ''
as $$
begin
  return exists (
    select 1 from public.offer_messages
    where item = target and guest = visitor and sender = visitor
  );
end;
$$;
revoke all on function private.offer_chat_started(uuid, uuid) from public, anon;
grant execute on function private.offer_chat_started(uuid, uuid) to authenticated;

create policy write_chat on public.offer_messages for insert to authenticated
  with check (
    sender = (select auth.uid()) and exists (
      select 1 from public.offers o
      where o.id = item and o.owner <> guest
        and (sender = guest or (sender = o.owner and private.offer_chat_started(item, guest)))
    )
  );

commit;
