const endpoint = '/api';
const demo = new URLSearchParams(location.search).get('demo') === '1';
const read=(key,fallback)=>JSON.parse(localStorage.getItem(key)??'null')??fallback;
const save=(key,val)=>localStorage.setItem(key,JSON.stringify(val));
const examples=[
['Campingrucksack','Elena','Luzern','Sport','Sehr gut',false,'Robuster Rucksack mit verstellbaren Trägern. Ich würde ihn gerne gegen ein Brettspiel tauschen.'],
['Bluetooth-Kopfhörer','Noah','Zürich','Elektronik','Wie neu',false,'Kabellose Kopfhörer mit weichen Ohrpolstern. Ladekabel ist dabei.'],
['Monstera mit Topf','Mia','Kriens','Wohnen','Sehr gut',true,'Meine Monstera sucht einen hellen Platz. Den Tontopf bekommst du dazu.'],
['Analoge Kamera','Jan','Bern','Elektronik','Gut',false,'Kleinbildkamera mit 50-mm-Objektiv. Funktioniert, Film bitte selbst mitbringen.'],
['Sneaker, Grösse 40','Lea','Zug','Kleidung','Gut',false,'Ein paar Mal getragen, frisch gereinigt.'],
['Retro-Tischlampe','Noah','Zürich','Wohnen','Wie neu',false,'Orange Tischlampe mit warmem Licht für gemütliche Abende.'],
['Skateboard','Elena','Luzern','Sport','Gut',true,'Mit Gebrauchsspuren am Deck. Die Rollen laufen einwandfrei.'],
['Vier Romane','Lina','Basel','Bücher','Gut',true,'Vier spannende Geschichten für lange Abende. Gerne alle zusammen abgeben.'],
['Thermosflasche','Noah','Zürich','Sport','Wie neu',false,'Hält Getränke auch auf langen Wanderungen warm. 750 ml.'],
['Holzspielzeug','Mia','Kriens','Spiele','Sehr gut',true,'Kleiner Igel aus Holz mit vier Rollen.'],
['Brettspiel','Lukas','Luzern','Spiele','Gut',false,'Vollständig und gut erhalten. Für zwei bis vier Personen.'],
['Laufrad','Lukas','Luzern','Sport','Sehr gut',false,'Blaues Laufrad mit höhenverstellbarem Sattel.']
].map(([title,author,city,category,quality,gift,description],i)=>({id:String(i),owner:author,author,title,city,category,quality,gift,description,zip:['6003','8001','6010','3011','6300','8001','6003','4051','8001','6010','6003','6003'][i],wish:['Brettspiel','Sneaker','','Kopfhörer','Rucksack','Bücher','','','Lampe','','Rucksack','Spielzeug'][i],photo:i+'.jpg'}));
const samples=[['9','Lukas','Danke für den Tausch!'],['8','Lukas','Ist sie noch verfügbar?'],['0','Lukas','Hoi Elena, würdest du den Rucksack gegen ein Brettspiel tauschen?'],['0','Elena','Gerne! Wann passt es dir?']].map(([item,sender,body])=>({item,sender,body,guest:'Lukas',nickname:'Lukas'}));
const sessionKey = demo ? 'demoUser' : 'boerse-user-' + endpoint;
let session = demo ? read(sessionKey,{id:'Lukas',name:'Lukas'}) : null;
let items = [], messages = [];
const uid = () => session?.id;

function setSession(next) {
  session = next;
  if (demo) save(sessionKey, next || false);
}

function useSession(result) {
  const user = result.user;
  const metadata = user.user_metadata || {};
  const name = String(metadata.nickname || metadata.display_name || 'Mitglied').trim().slice(0, 25);
  setSession({
    name: name || 'Mitglied',
    id: user.id,
    expires_at: result.expires_at || Math.floor(Date.now() / 1000) + result.expires_in
  });
}

async function request(path, method, body, token, returnRow = false) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (returnRow) headers.Prefer = 'return=representation';
  let response;
  try {
    response = await fetch(endpoint + '/' + path, {
      method, headers, body: JSON.stringify(body), cache: 'no-store'
    });
  } catch {
    throw Error('Supabase ist gerade nicht erreichbar. Bitte prüfe deine Verbindung.');
  }
  const text = await response.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); }
    catch { throw Error('Der Server antwortet gerade nicht wie erwartet. Versuche es erneut.'); }
  }
  if (!response.ok) {
    let message = 'Aktion fehlgeschlagen. Prüfe deine Eingaben und die Verbindung.';
    if (path === 'functions/v1/boerse-signup' && response.status === 400 && data?.message) message = data.message;
    if (data?.error_code === 'invalid_credentials') message = 'E-Mail oder Passwort stimmt nicht.';
    if (data?.error_code === 'email_not_confirmed') message = 'Bestätige zuerst deine E-Mail-Adresse.';
    if (response.status === 429) message = 'Zu viele Versuche. Bitte warte kurz.';
    if (data?.message==='market_rate_limit') message='Zu viele Aktionen. Warte eine Minute.';
    if (data?.message==='market_duplicate') message='Diese Nachricht hast du gerade erst gesendet.';
    if (response.status === 401) message = 'Bitte melde dich erneut an.';
    const problem = Error(message);
    problem.status = response.status;
    throw problem;
  }
  return data;
}

let refreshing;
async function refreshSession() {
  if (!session || session.expires_at > Date.now() / 1000 + 45) return;
  if (refreshing) return refreshing;
  const current = session;
  const refresh = async () => {
    if (session !== current) return;
    try {
      const next = await request('session','POST');
      if (session === current) next ? useSession(next) : setSession(null);
    } catch (error) {
      if ([400,401,403].includes(error.status) && session === current) setSession(null);
      else throw error;
    }
  };
  refreshing = (navigator.locks ? navigator.locks.request('tauschrausch-refresh',refresh) : refresh())
    .finally(() => { refreshing = undefined; });
  return refreshing;
}

async function api(path, method = 'GET', body, returnRow = false) {
  await refreshSession();
  if (!uid() && method !== 'GET') throw Error('Bitte melde dich erneut an.');
  return request(path, method, body, null, returnRow);
}

async function logout() {
  if (!demo) await refreshSession().catch(()=>{});
  const online = !demo;
  setSession(null);
  messages = [];
  if (online) {
    try { await request('auth/v1/logout?scope=local', 'POST'); }
    catch (error) {
      if (error.status !== 401) throw Error('Lokal abgemeldet. Die Abmeldung beim Server ist fehlgeschlagen.');
    }
  }
}

async function digest(pass,salt){
 const e=new TextEncoder(),key=await crypto.subtle.importKey('raw',e.encode(pass),'PBKDF2',false,['deriveBits']);
 return Array.from(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:e.encode(salt),iterations:600000,hash:'SHA-256'},key,256))).join('-')
}
async function login({email,password,nickname,age},signup){
 email=email.trim().toLowerCase();
 if(signup&&(!nickname.trim()||!/[A-Z]/.test(password)||!/[a-z]/.test(password)||!/[0-9]/.test(password)||password.length<10))throw Error('Prüfe deinen Namen und die Passwortregeln.');
 if (!demo) {
   if (signup) {
     const result = await request('functions/v1/boerse-signup', 'POST', {
       email, password, nickname: nickname.trim(), age: Number(age)
     });
     if (!result.signedIn) return false;
   }
   const result = await request('auth/v1/token?grant_type=password', 'POST', {email, password});
   useSession(result);
   return true;
 }
 const users=read('users',[]);let u=users.find(x=>x.email===email);
 if(signup){
 if(u)throw Error('Für diese E-Mail gibt es bereits ein Konto.');
 const id=crypto.randomUUID();u={email,id,name:nickname.trim(),age,hash:await digest(password,id)};save('users',[...users,u])
 }else if(!u||await digest(password,u.id)!==u.hash)throw Error('E-Mail oder Passwort stimmt nicht.');
 setSession({id:u.id,name:u.name})
}
async function syncMessages() {
  const user = uid();
  if (!user) { messages = []; return; }
  const next = demo ? read('messages', samples)
    : await api('rest/v1/offer_messages?order=created.asc,id.asc');
  if (uid() === user) messages = demo ? next.filter(m=>get(m.item)?.owner===user||m.guest===user) : next;
}

async function sync() {
  items = demo ? read('offers', examples) : await api('rest/v1/offers?order=created.desc,id.asc');
  await Promise.all([syncMessages(),syncCommunity()]);
  checkAlerts(items);
}

async function changeItem(item, action) {
  if (demo) {
    if(action!=='POST')cancelLocalPending(item.id);
    const rest = read('offers', examples).filter(x => x.id !== item.id);
    save('offers', action === 'DELETE' ? rest : [item, ...rest]);
    await sync();
    return;
  }

  const { id, title, description, photo, category, quality, city, zip, gift } = item;
  const fields = { wish:gift?'':item.wish||'', title, description, photo, photos:item.photos, category, quality, city, zip, gift };
  let payload;
  if (action === 'POST') payload = { ...fields, id, author: session.name };
  if (action === 'PATCH') payload = fields;
  const filter = action === 'POST' ? '' : '?id=eq.' + encodeURIComponent(id);
  const result = await api('rest/v1/offers' + filter, action, payload, true);
  if (!result?.length) throw Error('Das Inserat konnte nicht geändert werden.');
  items = items.filter(entry => entry.id !== id);
  if (action !== 'DELETE') {
    const saved=result[0];
    saved.photo=pictures(saved)[0];
    items.unshift(saved);
  }
  else messages = messages.filter(entry => entry.item !== id);
}

async function send(message) {
  if (demo) {
    const log=read('messages', samples);
    if (log.some(m=>m.item===message.item&&m.guest===message.guest&&m.sender===uid()&&m.body===message.body&&Date.now()-Date.parse(m.created)<10000)) throw Error('Nachricht bereits gesendet.');
    save('messages', [...log, {...message,created:new Date().toISOString()}]);
    await syncMessages();
    return;
  }
  const { item, guest, nickname, body } = message;
  const rows = await api('rest/v1/offer_messages', 'POST', { item, guest, nickname, body }, true);
  if (uid() === message.sender && !messages.some(entry => entry.id === rows[0].id)) messages.push(rows[0]);
}
