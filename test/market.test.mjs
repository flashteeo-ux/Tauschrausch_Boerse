import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../data.js',import.meta.url),'utf8');

// Simulate the HTTP contract from two independent browser stores. No production writes.
function client(fetch,search=''){
  const storage=new Map();
  const context=vm.createContext({
    URLSearchParams,location:{search,protocol:'https:'},fetch,crypto,
    localStorage:{getItem:key=>storage.get(key),setItem:(key,val)=>storage.set(key,val)}
  });
  vm.runInContext(source+'\nconst get=id=>items.find(i=>i.id===id);',context);
  return code=>vm.runInContext(code,context);
}

function market(){
  let offers=[],messages=[];
  const requests=[];
  async function fetch(url,options){
    if(url.startsWith('data:'))return new Response('image');
    const {pathname,searchParams}=new URL(url);
    const action=options.method;
    const name=options.headers.Authorization?.split(' ')[1];
    const data=typeof options.body==='string'?JSON.parse(options.body):null;
    requests.push({pathname,name,action,data});
    const ok=val=>Response.json(val);
    if(pathname==='/rest/v1/market_blocks')return ok([]);
    if(pathname.startsWith('/storage/v1/object/boerse-images'))return ok({});
    if(pathname==='/rest/v1/offers'){
      if(action==='GET')return ok(offers);
      if(action==='POST'){
        const row={...data,owner:name,status:'available',hidden:false};
        offers.unshift(row);
        return ok([row]);
      }
      const row=offers.find(x=>x.id===searchParams.get('id').slice(3)&&x.owner===name);
      if(!row)return ok([]);
      if(action==='PATCH')Object.assign(row,data);
      if(action==='DELETE')offers=offers.filter(x=>x!==row);
      return ok([row]);
    }
    if(pathname==='/rest/v1/offer_messages'){
      if(action==='GET')return ok(messages.filter(m=>m.guest===name||offers.find(x=>x.id===m.item)?.owner===name));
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
  await b('sync()');await guest('sync()');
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
  await a(post);await b('sync()');
  await b("send({item:'1',guest:'Bob',nickname:'Bob',sender:'Bob',body:'Noch da?'})");
  await a('syncMessages()');assert.equal(a('messages[0].body'),'Noch da?');
  await a("send({item:'1',guest:'Bob',nickname:'Bob',sender:'Alice',body:'Ja'})");
  await b('syncMessages()');assert.equal(b('messages[1].body'),'Ja');
  await c('sync()');await guest('sync()');
  assert.equal(c('messages.length'),0);assert.equal(guest('messages.length'),0);
});

test('Demo storage is isolated and the live market never falls back to examples',async()=>{
  const demo=client(()=>{throw Error('Network in demo')},'?demo=1');
  await demo('sync()');assert.equal(demo('items.length'),12);
  await demo(post);assert.equal(demo("get('1').title"),'Velo');
  const {guest}=market();
  guest("save('offers',examples);save('demoUser',{id:'Lukas'})");
  await guest('sync()');
  assert.equal(guest('items.length'),0);assert.equal(guest('uid()'),undefined);
  const offline=client(()=>{throw Error('Offline')});
  await assert.rejects(offline('sync()'),/erreichbar/);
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
