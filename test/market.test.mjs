import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../data.js',import.meta.url),'utf8');

// Simulate the HTTP contract from two independent browser stores. No production writes.
function client(fetch,search='',store){
  const storage=new Map();
  const context=vm.createContext({
    URLSearchParams,location:{search,protocol:'https:'},fetch,crypto,Blob,atob,
    localStorage:store||{getItem:key=>storage.get(key),setItem:(key,val)=>storage.set(key,val),removeItem:key=>storage.delete(key)}
  });
  vm.runInContext(source+'\nconst get=id=>items.find(i=>i.id===id);',context);
  return code=>vm.runInContext(code,context);
}

function market({upload,write}={}){
  let offers=[],messages=[];
  const requests=[];
  async function fetch(url,options){
    if(url.startsWith('data:'))throw TypeError('Failed to fetch');
    const {pathname,searchParams}=new URL(url);
    const action=options.method;
    const name=options.headers.Authorization?.split(' ')[1];
    const data=typeof options.body==='string'?JSON.parse(options.body):null;
    requests.push({pathname,name,action,data});
    const ok=val=>Response.json(val);
    if(pathname==='/rest/v1/market_blocks')return ok([]);
    if(pathname.startsWith('/storage/v1/object/boerse-images')){
      if(action==='POST'&&upload)return upload(options.body);
      return ok({});
    }
    if(pathname==='/rest/v1/offers'){
      if(action==='GET')return ok(offers.filter(o=>!o.hidden));
      if(write)return write(data);
      if(action==='POST'){
        const row={...data,owner:name,status:'available',hidden:false};
        offers.unshift(row);
        return ok([row]);
      }
      const row=offers.find(x=>x.id===searchParams.get('id').slice(3)&&x.owner===name);
      if(!row)return ok([]);
      if(action==='PATCH')Object.assign(row,data);
      if(action==='DELETE')throw Error('Kein direktes Löschen');
      return ok([row]);
    }
    if(pathname==='/rest/v1/rpc/archive_offer'){
      const row=offers.find(o=>o.id===data.target&&o.owner===name&&!o.hidden);
      if(!row)return Response.json({},{status:403});
      Object.assign(row,{hidden:true,status:'removed',photos:[],photo:null});
      return ok(row.id);
    }
    if(pathname==='/rest/v1/offer_messages'){
      if(action==='GET')return ok(messages.filter(m=>m.guest===name||offers.find(x=>x.id===m.item)?.owner===name)
        .map(m=>({...m,offers:offers.find(o=>o.id===m.item)})));
      const row={...data,id:messages.length+1,sender:name};
      messages.push(row);
      return ok([row]);
    }
    throw Error('Unexpected endpoint '+pathname);
  }
  function member(name){
    const run=client(fetch);
    run(`setSession({id:'${name}',name:'${name}',access_token:'${name}',expires_at:Date.now()/1000+3600})`);
    return run;
  }
  return {requests,member,guest:client(fetch)};
}

const post="changeItem({id:'1',title:'Velo',description:'Fahrbereit',zip:'6003',city:'Luzern',street:'Privat',category:'Sport',quality:'Gut',gift:false,photo:'data:image/jpeg;base64,AA=='},'POST')";

test('A publishes, B and visitors see it, only A can edit or remove it',async()=>{
  const {member,guest,requests}=market(), a=member('Alice'), b=member('Bob');
  await a(post);
  await b('syncOffers()');await guest('syncOffers()');
  assert.equal(b('items[0].title'),'Velo');
  assert.equal(guest('items[0].owner'),'Alice');
  assert.match(guest('items[0].photo'),/\/public\/boerse-images\/Alice\/.+\.jpg$/);
  const body=requests.find(r=>r.pathname==='/rest/v1/offers'&&r.action==='POST').data;
  assert.equal('owner' in body,false);
  assert.equal('street' in body,false);
  assert.equal(JSON.stringify(requests).includes('Privat'),false);
  await assert.rejects(b("changeItem(items[0],'DELETE')"));
  await a("changeItem({...items[0],title:'Kinder-Velo'},'PATCH')");
  await b('syncOffers()');assert.equal(b('items[0].title'),'Kinder-Velo');
  await a("changeItem(items[0],'DELETE')");
  await b('syncOffers()');assert.equal(b('items.length'),0);
});

test('Messages are routed to the right offer and conversation',async()=>{
  const {member,guest}=market(), a=member('Alice'), b=member('Bob'),c=member('Carol');
  await a(post);await b('syncOffers()');
  await b("send({item:'1',guest:'Bob',nickname:'Bob',sender:'Bob',body:'Noch da?'})");
  await a('syncMessages()');assert.equal(a('messages[0].body'),'Noch da?');
  await a("send({item:'1',guest:'Bob',nickname:'Bob',sender:'Alice',body:'Ja'})");
  await b('syncMessages()');assert.equal(b('messages[1].body'),'Ja');
  await c('syncOffers()');await c('syncMessages()');await guest('syncMessages()');
  assert.equal(c('messages.length'),0);assert.equal(guest('messages.length'),0);
  await a("changeItem(items[0],'DELETE')");
  for (const user of [member('Alice'),member('Bob')]) {
    await user('syncOffers()');await user('syncMessages()');
    assert.equal(user('items.length'),0);
    assert.equal(user('messages.length'),2);
    assert.equal(user("chatItem('1').title"),'Velo');
    await assert.rejects(user("send({item:'1',guest:'Bob',body:'Neu'})"),/entfernt/);
  }
  await c('syncMessages()');assert.equal(c('messages.length'),0);
});

test('Demo storage is isolated and the live market never falls back to examples',async()=>{
  const demo=client(()=>{throw Error('Network in demo')},'?demo=1');
  await demo('syncOffers()');assert.equal(demo('items.length'),12);
  await demo(post);assert.equal(demo("get('1').title"),'Velo');
  const {guest}=market();
  guest("save('offers',examples);save('demoUser',{id:'Lukas'})");
  await guest('syncOffers()');
  assert.equal(guest('items.length'),0);assert.equal(guest('uid()'),undefined);
  const offline=client(()=>{throw Error('Offline')});
  await assert.rejects(offline('syncOffers()'),/erreichbar/);
  assert.equal(offline('items.length'),0);
});

test('Confirmation required before login and expired sessions cleared',async()=>{
  const run=client(async url=>url.includes('boerse-signup')?Response.json({signedIn:false}):Response.json({},{status:400}));
  assert.equal(await run("login({email:'test@example.org',nickname:'Test',age:21,password:'Example0000'},true)"),false);
  assert.equal(run('uid()'),undefined);
  run("setSession({id:'Test',expires_at:1,refresh_token:'test'});messages=[{}]");
  await run('refreshSession()');
  assert.equal(run('uid()'),undefined);assert.equal(run('messages.length'),0);
});

test('JPEG data is converted locally, with the original bytes preserved',async()=>{
  let seen;
  const {member}=market({upload:image=>{seen=image;return Response.json({})}});
  await member('Alice')(post.replace('AA==','/9j/2Q=='));
  assert.equal(seen.type,'image/jpeg');
  assert.deepEqual([...new Uint8Array(await seen.arrayBuffer())],[255,216,255,217]);
});

for(const [name,upload] of [
  ['network error',()=>{throw TypeError('Failed to fetch')}],
  ['service unavailable',()=>new Response(null,{status:503})]
]){
  test('Single JPEG remains visible to others after '+name,async()=>{
    const {member,requests,guest}=market({upload});
    const alice=member('Alice');
    await alice(post);
    await guest('syncOffers()');
    assert.equal(guest('items[0].photo'),'data:image/jpeg;base64,AA==');
    const writes=requests.filter(r=>r.pathname==='/rest/v1/offers'&&r.action==='POST');
    assert.equal(writes.length,1);
    assert.deepEqual(writes[0].data.photos,[]);
    assert.equal('street' in writes[0].data,false);
  });
}

test('Explicit upload rejection does not trigger database writes',async()=>{
  for(const status of [401,403,429]){
    const {member,requests}=market({upload:()=>new Response(null,{status})});
    await assert.rejects(member('Alice')(post));
    assert.equal(requests.some(r=>r.pathname==='/rest/v1/offers'),false);
  }
});

test('Existing gallery and oversized images never fall back to a lossy write',async()=>{
  const {member,requests}=market({upload:()=>{throw TypeError('Failed to fetch')}});
  const a=member('Alice');
  a("items=[{id:'1',owner:'Alice',photos:['old.jpg','next.jpg'],photo:'old.jpg'}]");
  await assert.rejects(a("changeItem({...items[0],photo:'data:image/jpeg;base64,AA=='},'PATCH')"),/Galerie/);
  await assert.rejects(a(post.replace("id:'1'","id:'2'").replace("AA=='","'+'AAAA'.repeat(300000)")),/kleineres Foto/);
  assert.equal(requests.some(r=>r.pathname==='/rest/v1/offers'||r.action==='DELETE'),false);
});

test('Offline market never reports a successful publication',async()=>{
  const offline=()=>{throw TypeError('Failed to fetch')};
  const {member}=market({upload:offline,write:offline});
  const a=member('Alice');
  await assert.rejects(a(post),/Keine Bestätigung vom Markt/);
  assert.equal(a('items.length'),0);
});

test('Replacing a stored image removes the old file only after a confirmed save',async()=>{
  let calls=0;
  const {member,requests}=market({upload:()=>{
    if(calls++)throw TypeError('Failed to fetch');
    return Response.json({});
  }});
  const a=member('Alice');
  await a(post);
  await a("changeItem({...items[0],photo:'data:image/jpeg;base64,AQ=='},'PATCH')");
  assert.equal(a('items[0].photo'),'data:image/jpeg;base64,AQ==');
  assert.equal(requests.at(-2).action,'PATCH');
  assert.equal(requests.at(-1).action,'DELETE');
});

test('Bei gesperrtem Speicher startet der Markt und der Tab behält lokale Änderungen',async()=>{
  const blocked=()=>{throw new DOMException('Gesperrt','SecurityError')};
  const run=client(async()=>Response.json([]),'',{getItem:blocked,setItem:blocked,removeItem:blocked});
  await run('syncOffers()');
  assert.equal(run('uid()'),undefined);
  run("save('likes',['1'])");
  assert.equal(run("read('likes',[])[0]"),'1');
  run("save('likes',null)");
  assert.equal(run("read('likes',[]).length"),0);
});

test('Beschädigte Sitzung wird ignoriert, andere Einträge bleiben erhalten',async()=>{
  for(const value of ['{','{}','"ungültig"']){
    const run=client(async()=>Response.json([]),'',{getItem:k=>k==='likes'?'["1"]':value});
    await run('syncOffers()');
    assert.equal(run('uid()'),undefined);
    assert.equal(run("read('likes',[])[0]"),'1');
  }
});

test('Auch bei einem Chatfehler lädt der Markt die Angebote getrennt',async()=>{
  let attempts=0;
  const run=client(async url=>{
    if(url.includes('offer_messages')){attempts++;return Response.json({},{status:503})}
    return Response.json(url.includes('/offers?')?[{title:'Velo'}]:[]);
  });
  run("setSession({id:'A',expires_at:Date.now()/1000+3600})");
  await run('syncOffers()');
  assert.equal(attempts,0);
  await assert.rejects(run('syncMessages()'));
  assert.equal(run('items[0].title'),'Velo');
});

test('Ohne Migration versucht der Client kein direktes DELETE',async()=>{
  const calls=[];
  const run=client(async(url,options)=>{
    calls.push([new URL(url).pathname,options.method]);
    return Response.json({},{status:404});
  });
  run("setSession({id:'A',expires_at:Date.now()/1000+3600});items=[{id:'1',owner:'A'}]");
  await assert.rejects(run("changeItem(items[0],'DELETE')"),/bleiben erhalten/);
  assert.deepEqual(calls,[['/rest/v1/rpc/archive_offer','POST']]);
  assert.equal(run('items.length'),1);
});

test('Die lokale Demo erhält einen lesbaren Chat nach Entfernen des Angebots',async()=>{
  const demo=client(()=>{throw Error('Keine Netzwerkanfragen')},'?demo=1');
  await demo("setSession({id:'Elena',name:'Elena'});syncOffers()");
  await demo("changeItem(get('0'),'DELETE')");
  for(const id of ['Lukas','Elena']){
    await demo(`setSession({id:'${id}',name:'${id}'});syncMessages()`);
    assert.equal(demo("messages.filter(m=>m.item==='0').length"),2);
    assert.equal(demo("available(chatItem('0'))"),false);
    assert.equal(demo("chatItem('0').title"),'Campingrucksack');
  }
});
