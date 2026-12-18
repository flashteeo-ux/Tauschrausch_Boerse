-- INP: Zuerst auf TEST nach 20261218072557_community_tools.sql ausführen.
-- Der Artikelbezug bleibt für den bisherigen Chat erhalten.
begin;

alter table public.offers
  drop constraint offers_status_check,
  add constraint offers_status_check check (status in ('available','reserved','completed','removed')),
  alter column photo drop not null,
  add constraint archived_offer_check check (
    (status='removed' and hidden and photo is null and cardinality(photos)=0)
    or (status<>'removed' and photo is not null)
  );

-- Direkte DELETEs älterer Clients würden die Nachrichten per Fremdschlüssel löschen.
drop policy delete_own on public.offers;
revoke delete on public.offers from authenticated;

-- Die Nachrichten-Policy liest selbst offers. Diese eng begrenzte Abfrage
-- vermeidet eine rekursive Auswertung der beiden Leseregeln.
create function private.is_offer_guest(target uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.offer_messages m
    where m.item=target and m.guest=auth.uid()
  )
$$;
revoke all on function private.is_offer_guest(uuid) from public, anon;
grant execute on function private.is_offer_guest(uuid) to authenticated;

-- Eigentümer lesen über review_listing. Die bisherige Teilnehmerregel
-- für Nachrichten bleibt unverändert, auch bei mehreren Interessenten.
create policy read_archived_offer on public.offers for select to authenticated
  using (status='removed' and private.is_offer_guest(id));
create policy no_messages_after_removal on public.offer_messages
  as restrictive for insert to authenticated
  with check (exists (select 1 from public.offers o where o.id=item and o.status<>'removed'));

create function private.archive_offer(target uuid) returns uuid
language plpgsql security definer set search_path='' as $$
begin
  -- Gleiche Sperre wie bei Tauschzusagen. Der vorhandene Trigger
  -- invalidate_offer bricht durch die Fotoänderung offene Vorschläge ab.
  perform pg_advisory_xact_lock(21786109);
  update public.offers
     set status='removed', hidden=true, photo=null, photos='{}'
   where id=target and owner=auth.uid() and status='available' and not hidden;
  if not found then
    raise exception 'Inserat nicht verfügbar' using errcode='42501';
  end if;
  return target;
end;
$$;
create function public.archive_offer(target uuid) returns uuid
language sql security invoker set search_path='' as $$
  select private.archive_offer(target)
$$;
revoke all on function private.archive_offer(uuid),public.archive_offer(uuid) from public,anon;
grant execute on function private.archive_offer(uuid),public.archive_offer(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
