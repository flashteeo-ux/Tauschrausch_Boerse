begin;
create table private.market_moderation_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor uuid,
  subject uuid not null,
  action text not null check(action in ('hide','restore','resolve','reopen'))
);
alter table private.market_moderation_log enable row level security;
revoke all on private.market_moderation_log from public, anon, authenticated;

create function private.record_market_moderation() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name = 'offers' then
    insert into private.market_moderation_log(actor,subject,action)
    values(auth.uid(), new.id, case when new.hidden then 'hide' else 'restore' end);
  elsif tg_table_name = 'market_reports' then
    insert into private.market_moderation_log(actor,subject,action)
    values(auth.uid(), new.id, case when new.resolved then 'resolve' else 'reopen' end);
  end if;
  return new;
end;
$$;
revoke all on function private.record_market_moderation() from public, anon, authenticated;

create trigger market_log_visibility after update of hidden on public.offers
for each row when (old.hidden is distinct from new.hidden)
execute function private.record_market_moderation();

create trigger market_log_report_status after update of resolved on public.market_reports
for each row when (old.resolved is distinct from new.resolved)
execute function private.record_market_moderation();
commit;
