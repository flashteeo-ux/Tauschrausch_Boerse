#!/bin/sh
set -eu
cd "$(dirname "$0")"
db=$(docker run --rm -d --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)
trap 'docker stop -t 2 "$db" >/dev/null' EXIT
until docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; do sleep 1; done
sql(){ docker exec -i "$db" psql -Xq -U postgres -v ON_ERROR_STOP=1 "$@"; }
sql <<'SQL'
create role anon;
create role authenticated;
create schema auth;
create schema storage;
grant usage on schema auth,storage to authenticated,anon;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
create publication supabase_realtime;
SQL
for path in supabase.sql supabase/migrations/*.sql;do sql < "$path";done
sql <<'SQL'
insert into auth.users select md5(n::text)::uuid from generate_series(1,3)n;
select md5('1')::uuid as a,md5('2')::uuid as b,md5('3')::uuid as c,md5('4')::uuid as obj \gset
set role authenticated;
set request.jwt.claim.sub=:'a';
insert into offers(id,author,title,description,gift,city,zip,category,quality,photo,photos)
values(:'obj','Test','Test','Test',true,'Luzern','6003','Sport','Gut',:'a'||'/'||:'obj'||'.jpg',array[:'a'||'/'||:'obj'||'.jpg',:'a'||'/'||:'a'||'.jpg']);
set request.jwt.claim.sub=:'b';
update offers set title='Fehler' where id=:'obj';
select market_exchange('request',:'obj') as trade \gset
set request.jwt.claim.sub=:'c';
select market_exchange('request',:'obj') as competing \gset
do $$begin if exists(select from offers where title='Fehler') or (select count(*) from exchanges)<>1 then raise exception 'RLS';end if;end$$;
set request.jwt.claim.sub=:'a';
select market_exchange('accept',:'trade');
select market_exchange('complete',:'trade');
set request.jwt.claim.sub=:'b';
select market_exchange('complete',:'trade');
reset role;
update offers set hidden=true where id=:'obj';
do $$begin
if (select count(*) from private.market_moderation_log where action='hide')<>1 then raise exception 'Audit';end if;
if has_schema_privilege('anon','private','usage') or has_table_privilege('authenticated','private.market_moderation_log','select') then raise exception 'Audit grants';end if;
end$$;
do $$begin
if (select count(*) from exchanges where state='completed')<>1 or (select count(*) from exchanges where state='cancelled')<>1 or (select count(*) from offers where cardinality(photos)=2 and status='completed')<>1 then raise exception 'Trade state';end if;
end$$;
SQL
docker exec "$db" pg_dump -U postgres -Fc postgres | docker exec -i "$db" sh -c 'createdb -U postgres restored && pg_restore --exit-on-error -U postgres -d restored'
sql -d restored -c "select count(*) as restored_completed from exchanges where state='completed';"
