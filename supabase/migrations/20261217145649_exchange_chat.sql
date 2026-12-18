-- Eine Tauschanfrage eröffnet den Direktchat auch ohne erste Textnachricht.
create or replace function private.offer_chat_started(target uuid, visitor uuid)
returns boolean language plpgsql stable security invoker set search_path = ''
as $$
begin
  return exists (
    select 1 from public.offer_messages m
    where m.item = $1 and m.guest = visitor and m.sender = visitor
  ) or exists (
    select 1 from public.exchanges e
    where e.target = $1 and e.guest = visitor and e.owner = (select auth.uid())
      and e.state in ('pending','proposed','matched','completed')
  );
end;
$$;
