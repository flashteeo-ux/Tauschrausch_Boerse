import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const migrationDir = new URL('../supabase/migrations/', import.meta.url);
const migration = '20261218140000_archive_offer.sql';
const sql = file => readFileSync(new URL(file, migrationDir), 'utf8');

test('Archivierung erhält private Verläufe und sperrt weitere Änderungen', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  // Die Testdatenbank existiert nur im Speicher. Auth und Storage werden lokal nachgebildet.
  await db.exec(`
    create publication supabase_realtime;
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('test.uid',true),'')::uuid
    $$;
    grant usage on schema auth,public to anon,authenticated;
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean,
      file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(bucket_id text references storage.buckets(id), name text);
    create function storage.foldername(text) returns text[] language sql immutable as $$
      select string_to_array($1,'/')
    $$;
    grant usage on schema storage to authenticated;
    grant select,insert,delete on storage.objects to authenticated;
    alter table storage.objects enable row level security;
  `);
  await db.exec(sql('../../supabase.sql'));
  for (const file of readdirSync(migrationDir).sort()) {
    if (file.endsWith('.sql') && file < migration) await db.exec(sql(file));
  }

  const owner=randomUUID(), guest=randomUUID(), other=randomUUID(), outsider=randomUUID();
  for (const id of [owner,guest,other,outsider]) {
    await db.query('insert into auth.users values ($1)', [id]);
  }
  function as(user, query, ...params) {
    return db.transaction(async tx => {
      await tx.exec(user ? 'set local role authenticated' : 'set local role anon');
      await tx.query("select set_config('test.uid',$1,true)", [user || '']);
      return (await tx.query(query,params)).rows;
    });
  }
  const id=randomUUID(), file=owner+'/'+randomUUID()+'.jpg';
  const write=(sender,visitor,body)=>as(sender,
    "insert into offer_messages(item,guest,nickname,body) values($1,$2,'Test',$3)",id,visitor,body);
  const remove=user=>as(user,'select public.archive_offer($1) as id',id);
  const history=user=>as(user,`
    select o.title, o.status, m.guest from offer_messages m
    join offers o on o.id=m.item where m.item=$1`,id);
  const denied=err=>err.code==='42501';

  await as(owner,"insert into storage.objects values('boerse-images',$1)",file);
  await as(owner,`insert into offers(id, author, title, description, gift, city, zip, category, quality, photo, photos)
    values ($1,'Elena','Rucksack','Test',false,'Luzern','6000','Sport','Gut',$2,array[$2])`,id,file);
  await write(guest,guest,'Anfrage');
  await write(owner,guest,'Antwort');
  await write(other,other,'Zweite Anfrage');

  // Update eines bereits genutzten Markts mit zwei getrennten Unterhaltungen.
  await db.exec(sql(migration));
  assert.equal((await as(null,'select id from offers')).length,1);
  await assert.rejects(remove(null),denied);
  await assert.rejects(remove(guest),denied);
  await assert.rejects(as(owner,'delete from offers where id=$1',id),denied);
  assert.deepEqual(await remove(owner),[{id}]);
  await assert.rejects(remove(owner),denied);

  for (const user of [owner,guest,other,outsider,null]) {
    assert.deepEqual(await as(user,'select id from offers where not hidden'),[]);
  }
  for (const user of [null,outsider]) {
    assert.deepEqual(await as(user,'select id from offers'),[]);
  }
  assert.equal((await history(owner)).length,3);
  assert.equal((await history(other)).length,1);
  assert.deepEqual(await history(outsider),[]);
  const guestRows=await history(guest);
  assert.equal(guestRows.length,2);
  assert(guestRows.every(row=>row.guest===guest && row.title==='Rucksack' && row.status==='removed'));
  await assert.rejects(write(guest,guest,'Nachricht nach Entfernung'),denied);
  await assert.rejects(write(owner,guest,'Antwort nach Entfernung'),denied);
  await assert.rejects(write(outsider,outsider,'Neuer Chat'),denied);
  assert.deepEqual(await as(owner,"update offers set title='Geändert' where id=$1 returning id",id),[]);
  assert.deepEqual(await as(owner,'delete from storage.objects where name=$1 returning name',file),[{name:file}]);
});
