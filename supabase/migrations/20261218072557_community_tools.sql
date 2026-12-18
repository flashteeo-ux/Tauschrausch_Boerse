-- Moderation nur über ausdrücklich durch die Projektverwaltung zugewiesene Rollen.
alter table public.market_profiles add column banner text
 check (banner is null or banner ~ ('^'||id::text||'/[a-f0-9-]{36}[.]jpg$'));
alter table public.offers add column wish text not null default '' check(length(wish)<=90),
 add column hidden boolean not null default false;
grant insert(wish),update(wish) on public.offers to authenticated;
alter table public.market_reports add column offer_id uuid references public.offers on delete set null,
 add column resolved boolean not null default false;
create index reports_offer_idx on public.market_reports(offer_id);
create index reports_member_idx on public.market_reports(reported);
create index reports_reporter_idx on public.market_reports(reporter);
grant insert(offer_id) on public.market_reports to authenticated;
create table public.market_moderators(member uuid primary key references auth.users on delete cascade);
alter table public.market_moderators enable row level security;
revoke all on public.market_moderators from public, anon, authenticated;
grant select on public.market_moderators to authenticated;
create policy own_role on public.market_moderators for select to authenticated using (member=(select auth.uid()));
grant select,update(resolved) on public.market_reports to authenticated;
create policy read_queue on public.market_reports for select to authenticated using
 ((select exists(select 1 from public.market_moderators)));
create policy close_report on public.market_reports for update to authenticated using
 ((select exists(select 1 from public.market_moderators))) with check
 ((select exists(select 1 from public.market_moderators)));
alter policy submit_report on public.market_reports with check (reporter=(select auth.uid()) and
 (offer_id is null or exists(select 1 from public.offers where id=offer_id and owner=reported)));
alter policy browse on public.offers using(not hidden);
create policy review_listing on public.offers for select to authenticated using
 (owner=(select auth.uid()) or (select exists(select 1 from public.market_moderators)));
create function private.review_offer(listing uuid, hide boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.market_moderators where member=auth.uid())
 then raise exception 'Keine Moderationsrechte'; end if;
 perform pg_advisory_xact_lock(21786109);
 update public.offers set hidden=hide where id=listing and status='available';
 if not found then raise exception 'Inserat ist nicht mehr verfügbar'; end if;
 if hide then
   update public.exchanges set state='cancelled',changed=now(),actor=auth.uid()
    where state in ('pending','proposed') and (target=listing or listing=any(chosen));
 end if;
end;
$$;
create function public.review_offer(listing uuid,hide boolean) returns void
language sql security invoker set search_path='' as $$ select private.review_offer(listing,hide) $$;
revoke all on function private.review_offer(uuid,boolean),public.review_offer(uuid,boolean) from public,anon;
grant execute on function private.review_offer(uuid,boolean),public.review_offer(uuid,boolean) to authenticated;

-- Feste Zeitfenster, ein atomarer Zähler pro Konto und Aktion.
create table private.market_limits(
 member uuid references auth.users on delete cascade, kind text, started timestamptz not null, hits int not null,
 primary key(member,kind));
alter table private.market_limits enable row level security;
revoke all on private.market_limits from public,anon,authenticated;
create function private.market_limit() returns trigger language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); n integer;
 cap integer:=case tg_table_name when 'offers' then 12 when 'market_reports' then 5 when 'exchanges' then 12 else 25 end;
begin
 if me is null then raise exception 'Anmeldung erforderlich'; end if;
 insert into private.market_limits as l values(me,tg_table_name,now(),1)
 on conflict (member,kind) do update set
   hits=case when l.started<now()-interval '1 minute' then 1 else l.hits+1 end,
   started=case when l.started<now()-interval '1 minute' then now() else l.started end
 returning hits into n;
 if n>cap then raise exception 'market_rate_limit'; end if;
 if tg_table_name='offer_messages' then
   if exists(select 1 from public.offer_messages where sender=me and item=new.item and guest=new.guest
    and lower(trim(body))=lower(trim(new.body)) and created>now()-interval '10 seconds')
   then raise exception 'market_duplicate'; end if;
 end if;
 return new;
end;
$$;
revoke all on function private.market_limit() from public,anon,authenticated;
create trigger limit_chat before insert on public.offer_messages for each row execute function private.market_limit();
create trigger limit_reports before insert on public.market_reports for each row execute function private.market_limit();
create trigger limit_offers before insert on public.offers for each row execute function private.market_limit();
create trigger limit_trades before insert on public.exchanges for each row execute function private.market_limit();

-- Wunschänderung hebt noch offene Anfragen auf.
create trigger invalidate_wish after update of wish on public.offers for each row
 when(old.wish is distinct from new.wish) execute function private.invalidate_offer();

create or replace function private.market_exchange(action text, subject uuid, selection uuid[]) returns uuid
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
   select * into strict listing from public.offers where id=subject and not hidden and status='available' for update;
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
   if listing.hidden or listing.status<>'available' or private.market_blocked(case when me=trade.owner then trade.guest else trade.owner end)
     then raise exception 'Tausch nicht verfügbar'; end if;
   if action='propose' and trade.state='pending' and me=trade.owner and not listing.gift then
     if coalesce(cardinality(selection),0) not between 1 and 20 or
       (select count(*) from public.offers where id=any(selection) and owner=trade.guest and not hidden and status='available')<>cardinality(selection)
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
     update public.offers set status='reserved' where id=any(bundle) and not hidden and status='available';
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
