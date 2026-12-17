-- Run once in a new Supabase project.
create table public.offers (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references auth.users(id) on delete cascade,
 author text not null check(length(author) between 1 and 25),
 title text not null check(length(trim(title)) between 1 and 60),
 description text not null check(length(trim(description)) between 1 and 1500),
 gift boolean not null,
 city text not null check(length(city) between 1 and 60),
 zip text not null check(zip ~ '^[0-9]{4}$'),
 category text not null, quality text not null,
 photo text not null check(length(photo)<1200000 and photo like 'data:image/jpeg;base64,%'),
 created timestamptz default now() not null
);
create table public.messages (
 id uuid primary key default gen_random_uuid(),
 item uuid not null references public.offers(id) on delete cascade,
 sender uuid not null references auth.users(id) on delete cascade,
 guest uuid not null references auth.users(id) on delete cascade,
 nickname text not null check(length(nickname) between 1 and 25),
 body text not null check(length(trim(body)) between 1 and 1500),
 created timestamptz default now() not null
);
create index messages_item on public.messages(item,guest,created);
alter table public.offers enable row level security;
alter table public.messages enable row level security;
revoke all on public.offers, public.messages from anon,authenticated;
grant select on public.offers to anon,authenticated;
grant insert,update,delete on public.offers to authenticated;
grant select,insert on public.messages to authenticated;
create policy browse on public.offers for select using(true);
create policy manage on public.offers for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
create policy participants on public.messages for select to authenticated using(
 guest=auth.uid() or exists(select 1 from public.offers o where o.id=item and o.owner=auth.uid())
);
create policy write_chat on public.messages for insert to authenticated with check(
 sender=auth.uid() and exists(select 1 from public.offers o where o.id=item and o.owner<>guest and (sender=guest or sender=o.owner))
);