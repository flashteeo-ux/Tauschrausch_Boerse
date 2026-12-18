begin;
-- Die erste Aufnahme bleibt auch für ältere Clients lesbar.
alter table public.offers drop constraint offers_photo_check,
  add column photos text[] not null default '{}',
  add column status text not null default 'available' check(status in ('available','reserved','completed')),
  add check (cardinality(photos)<=6 and (
    (cardinality(photos)=0 and photo like 'data:image/jpeg;base64,%' and length(photo)<1200000)
    or (cardinality(photos)>0 and photo=photos[1] and length(array_to_string(photos,''))<=1500)
  ));
grant insert(photos), update(photos) on public.offers to authenticated;
alter policy update_own on public.offers using(owner=(select auth.uid()) and status='available');
alter policy delete_own on public.offers using(owner=(select auth.uid()) and status='available');

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('boerse-images','boerse-images',true,5242880,array['image/jpeg']);
create policy boerse_image_read on storage.objects for select to authenticated
using(bucket_id='boerse-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy boerse_image_upload on storage.objects for insert to authenticated
with check(bucket_id='boerse-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy boerse_image_delete on storage.objects for delete to authenticated
using(bucket_id='boerse-images' and (storage.foldername(name))[1]=(select auth.uid())::text
  and not exists(select from public.offers where storage.objects.name=any(photos)));

create function private.check_offer_gallery() returns trigger language plpgsql set search_path='' as $$
begin
  if exists(select from unnest(new.photos) p where p is null or p !~ ('^'||new.owner::text||'/[a-f0-9-]{36}[.]jpg$')) then
    raise exception 'Bild gehört nicht zum Konto';
  end if;
  return new;
end;
$$;
create trigger check_gallery before insert or update of photos on public.offers
for each row execute function private.check_offer_gallery();

create table public.market_profiles(
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null check(length(trim(name)) between 1 and 25),
  bio text not null default '' check(length(bio)<=500),
  place text not null default '' check(length(place)<=60),
  avatar text check(avatar is null or avatar ~ ('^'||id::text||'/[a-f0-9-]{36}[.]jpg$'))
);
create table public.market_blocks(
  member uuid default auth.uid() references auth.users on delete cascade,
  blocked uuid references auth.users on delete cascade,
  primary key(member,blocked), check(member<>blocked)
);
create table public.market_reports(
  id uuid primary key default gen_random_uuid(),
  reporter uuid default auth.uid() not null references auth.users on delete cascade,
  reported uuid not null references auth.users on delete cascade,
  reason text not null check(length(trim(reason)) between 1 and 1000),
  created timestamptz default now() not null, check(reporter<>reported)
);
create table public.exchanges(
  id uuid primary key default gen_random_uuid(),
  target uuid not null references public.offers on delete cascade,
  owner uuid not null references auth.users on delete cascade,
  guest uuid not null references auth.users on delete cascade,
  chosen uuid[] not null default '{}',
  state text not null default 'pending' check(state in('pending','proposed','matched','completed','rejected','cancelled')),
  owner_yes boolean not null default false, guest_yes boolean not null default false,
  owner_done boolean not null default false, guest_done boolean not null default false,
  changed timestamptz not null default now(), actor uuid not null,
  check(owner<>guest), check(state not in ('matched','completed') or (owner_yes and guest_yes)),
  check(state<>'completed' or (owner_done and guest_done))
);
create unique index one_open_exchange on public.exchanges(target,guest) where state in('pending','proposed','matched');
create index exchanges_guest on public.exchanges(guest);
create index exchanges_owner on public.exchanges(owner);
create index exchanges_target on public.exchanges(target);
create table public.market_reviews(
  exchange uuid references public.exchanges on delete cascade,
  reviewer uuid default auth.uid() references auth.users on delete cascade,
  recipient uuid not null references auth.users on delete cascade,
  stars int not null check(stars between 1 and 5),
  feedback text not null check(length(feedback)<=500),
  primary key(exchange,reviewer),check(reviewer<>recipient)
);
alter table public.market_profiles enable row level security;
alter table public.market_blocks enable row level security;
alter table public.market_reports enable row level security;
alter table public.exchanges enable row level security;
alter table public.market_reviews enable row level security;
revoke all on public.market_profiles, public.market_blocks, public.market_reports, public.exchanges, public.market_reviews from public,anon,authenticated;
grant select on public.market_profiles,public.market_reviews to anon,authenticated;
grant insert,update on public.market_profiles to authenticated;
grant insert(blocked),select,delete on public.market_blocks to authenticated;
grant insert(reported,reason) on public.market_reports to authenticated;
grant select on public.exchanges to authenticated;
grant insert(exchange,recipient,stars,feedback) on public.market_reviews to authenticated;
create policy view_members on public.market_profiles for select using(true);
create policy create_member on public.market_profiles for insert to authenticated with check(id=(select auth.uid()));
create policy edit_member on public.market_profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy manage_blocks on public.market_blocks for all to authenticated using(member=(select auth.uid())) with check(member=(select auth.uid()));
create policy submit_report on public.market_reports for insert to authenticated with check(reporter=(select auth.uid()));
create policy participants on public.exchanges for select to authenticated using((select auth.uid()) in (owner,guest));
create policy read_reviews on public.market_reviews for select using(true);
create policy review_partner on public.market_reviews for insert to authenticated with check(
 reviewer=(select auth.uid()) and exists(select from public.exchanges e where e.id=exchange and e.state='completed'
 and reviewer in(e.owner,e.guest) and recipient in(e.owner,e.guest)));

create function private.market_blocked(other uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.market_blocks where
 (member=auth.uid() and blocked=other) or (blocked=auth.uid() and member=other))
$$;
create policy respect_blocks on public.offer_messages as restrictive for insert to authenticated
with check(not private.market_blocked(case when guest=sender then (select owner from public.offers where id=item) else guest end));

-- Nur diese Funktion darf Status und Zusagen setzen. Die Sperre serialisiert konkurrierende Zusagen.
create function private.market_exchange(action text, subject uuid, selection uuid[]) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 me uuid := auth.uid();
 trade public.exchanges%rowtype;
 listing public.offers%rowtype;
 bundle uuid[];
 affected integer;
begin
 if me is null then raise exception 'Anmeldung erforderlich'; end if;
 perform pg_advisory_xact_lock(21786109);
 if action='request' then
   select * into strict listing from public.offers where id=subject and status='available' for update;
   if me=listing.owner or private.market_blocked(listing.owner) then raise exception 'Anfrage nicht möglich'; end if;
   insert into public.exchanges(target,owner,guest,guest_yes,actor)
   values(subject,listing.owner,me,listing.gift,me) returning id into subject;
   return subject;
 end if;
 select * into strict trade from public.exchanges where id=subject and me in(owner,guest) for update;
 select * into strict listing from public.offers where id=trade.target for update;
 if trade.state in ('pending','proposed') and action in ('reject','cancel') then
   if action='cancel' and me<>trade.guest then raise exception 'Nur anfragende Person'; end if;
   trade.state:=case when action='reject' then 'rejected' else 'cancelled' end;
 elsif action='complete' and trade.state='matched' then
   trade.owner_done:=trade.owner_done or me=trade.owner;
   trade.guest_done:=trade.guest_done or me=trade.guest;
   if trade.owner_done and trade.guest_done then
     trade.state:='completed';
     update public.offers set status='completed' where id=any(array_prepend(trade.target,trade.chosen));
   end if;
 else
   if listing.status<>'available' or private.market_blocked(case when me=trade.owner then trade.guest else trade.owner end)
     then raise exception 'Tausch nicht verfügbar'; end if;
   if action='propose' and trade.state='pending' and me=trade.owner and not listing.gift then
     if coalesce(cardinality(selection),0) not between 1 and 20 or
       (select count(*) from public.offers where id=any(selection) and owner=trade.guest and status='available')<>cardinality(selection)
       then raise exception 'Auswahl nicht verfügbar'; end if;
     trade.chosen:=selection;
     trade.state:='proposed';
     trade.owner_yes:=true;
     trade.guest_yes:=false;
   elsif action='accept' and trade.state='pending' and listing.gift and me=trade.owner then
     trade.owner_yes:=true;
   elsif action='accept' and trade.state='proposed' and me=trade.guest then
     trade.guest_yes:=true;
   else raise exception 'Aktion nicht erlaubt';
   end if;
   if trade.owner_yes and trade.guest_yes then
     bundle:=array_prepend(trade.target,trade.chosen);
     update public.offers set status='reserved' where id=any(bundle) and status='available';
     get diagnostics affected = row_count;
     if affected<>cardinality(bundle)
       then raise exception 'Artikel nicht verfügbar'; end if;
     trade.state:='matched';
     update public.exchanges set state='cancelled',changed=now(),actor=me
      where id<>subject and state in('pending','proposed') and (target=any(bundle) or chosen && bundle);
   end if;
 end if;
 update public.exchanges set state=trade.state,chosen=trade.chosen,owner_yes=trade.owner_yes,guest_yes=trade.guest_yes,
   owner_done=trade.owner_done,guest_done=trade.guest_done,changed=now(),actor=me where id=subject;
 return subject;
end;
$$;
create function public.market_exchange(action text, subject uuid, selection uuid[] default '{}') returns uuid
language sql security invoker set search_path='' as $$ select private.market_exchange(action,subject,selection) $$;
revoke all on function private.market_blocked(uuid),private.market_exchange(text,uuid,uuid[]),public.market_exchange(text,uuid,uuid[]) from public,anon;
grant execute on function private.market_blocked(uuid),private.market_exchange(text,uuid,uuid[]),public.market_exchange(text,uuid,uuid[]) to authenticated;

-- Bei einem geänderten Angebot müssen beide Parteien neu zustimmen.
create function private.invalidate_offer() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid()=old.owner then
   update public.exchanges set state='cancelled',changed=now(),actor=old.owner
   where state in('pending','proposed') and (target=old.id or old.id=any(chosen));
 end if;
 return old;
end;
$$;
create trigger invalidate_offer after delete or update of title,description,gift,photo,photos,category,city,zip,quality on public.offers
 for each row execute function private.invalidate_offer();
revoke all on function private.invalidate_offer(),private.check_offer_gallery() from public,anon,authenticated;
alter publication supabase_realtime add table public.offer_messages, public.exchanges;
commit;
