// Der Publishable Key ist für den Browser bestimmt. Schreibrechte prüft Supabase mit RLS.
const endpoint = 'https://kzucvgjvilehibnybjae.supabase.co';
const publicKey = 'sb_publishable_wXG6nuf32-peD76m85_tGA_41Egsxt5';
const demo = location.protocol==='file:' || new URLSearchParams(location.search).get('demo') === '1';
// Ohne Browserspeicher bleibt die Sitzung bis zum Neuladen in diesem Tab nutzbar.
const temporary = new Map();
function storageNotice(message) {
  const note = globalThis.document?.querySelector('#storage-note');
  if (note) {
    note.textContent = message;
    note.hidden = false;
  }
}
function storageUnavailable() {
  storageNotice('Browserspeicher nicht verfügbar. Lokale Änderungen in diesem Tab können beim Neuladen verloren gehen.');
}
function read(key, fallback) {
  if (temporary.has(key)) return temporary.get(key) ?? fallback;
  let value;
  try { value = localStorage.getItem(key); }
  catch { storageUnavailable(); return fallback; }
  if (value == null) return fallback;
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(fallback) || Array.isArray(parsed)) return parsed ?? fallback;
  } catch { /* Nur den betroffenen Eintrag ignorieren. */ }
  storageNotice('Ein gespeicherter Eintrag ist beschädigt und wurde übersprungen.');
  return fallback;
}
function save(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    temporary.delete(key);
  } catch (error) {
    if (error.name === 'QuotaExceededError' && demo && ['users','offers','messages'].includes(key)) throw error;
    temporary.set(key, value);
    storageUnavailable();
  }
}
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
].map(([title,author,city,category,quality,gift,description],i)=>({id:String(i),owner:author,author,title,city,category,quality,gift,description,zip:({Luzern:'6003',Zürich:'8001',Kriens:'6010',Bern:'3011',Zug:'6300',Basel:'4001'})[city],wish:({0:'Brettspiel',3:'Rucksack',10:'Kamera'})[i]||'',photo:i+'.jpg'}));
const samples=[['9','Lukas','Danke für den Tausch!'],['8','Lukas','Ist sie noch verfügbar?'],['0','Lukas','Hoi Elena, würdest du den Rucksack gegen ein Brettspiel tauschen?'],['0','Elena','Gerne! Wann passt es dir?']].map(([item,sender,body])=>({item,sender,body,guest:'Lukas',nickname:'Lukas'}));
const sessionKey = demo ? 'demoUser' : 'boerse-user-' + endpoint;
function readSession() {
  const stored = read(sessionKey, demo ? {id:'Lukas', name:'Lukas'} : null);
  if (!stored) return null;
  if (typeof stored.id==='string' && stored.id && typeof stored.name==='string' &&
      (demo || (stored.access_token && stored.refresh_token && Number.isFinite(stored.expires_at)))) return stored;
  storageNotice('Deine gespeicherte Sitzung ist ungültig. Bitte melde dich erneut an.');
  return null;
}
let session = readSession();
let items = [], messages = [];
const uid = () => session?.id;

function setSession(next) {
  session = next;
  save(sessionKey, next || false);
  if(!next)messages=[];
}

function useSession(result) {
  const user = result.user;
  const metadata = user.user_metadata || {};
  const name = String(metadata.nickname || metadata.display_name || 'Mitglied').trim().slice(0, 25);
  setSession({
    name: name || 'Mitglied',
    id: user.id,
    access_token: result.access_token,
    refresh_token: result.refresh_token,
    expires_at: result.expires_at || Math.floor(Date.now() / 1000) + result.expires_in
  });
}

async function request(path, method, body, token, returnRow = false) {
  const headers = { apikey: publicKey };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (returnRow) headers.Prefer = 'return=representation';
  let response,text;
  try {
    response = await fetch(endpoint + '/' + path, {
      method, headers, body: JSON.stringify(body), cache: 'no-store',
      signal: globalThis.AbortSignal?.timeout?.(15000)
    });
    text = await response.text();
  } catch {
    if ((path.startsWith('rest/v1/offers') || path==='rest/v1/rpc/archive_offer') && method!=='GET') {
      throw Error('Keine Bestätigung vom Markt erhalten. Prüfe unter «Konto», ob die Änderung gespeichert wurde.');
    }
    throw Error('Supabase ist gerade nicht erreichbar. Bitte prüfe deine Verbindung.');
  }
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
    if (response.status === 401 && token) message = 'Bitte melde dich erneut an.';
    if (response.status === 401 && !token && method==='GET') message = 'Die Marktverbindung konnte nicht bestätigt werden.';
    if (response.status === 403) message = 'Diese Aktion ist für dein Konto nicht verfügbar.';
    if (response.status === 404) message = 'Der angeforderte Marktdienst ist nicht eingerichtet.';
    if (response.status === 404 && path==='rest/v1/rpc/archive_offer') {
      message = 'Das Entfernen ist noch nicht freigeschaltet. Inserat und Chats bleiben erhalten.';
    }
    const problem = Error(message);
    problem.status = response.status;
    throw problem;
  }
  return data;
}

let refreshing;
async function refreshSession() {
  if(demo)return;
  if (!session || session.expires_at > Date.now() / 1000 + 45) return;
  if (refreshing) return refreshing;
  const previous = session.refresh_token;
  refreshing = request('auth/v1/token?grant_type=refresh_token', 'POST', {refresh_token: previous})
    .then(next => {
      if (session?.refresh_token === previous) useSession(next);
    })
    .catch(error => {
      if ([400, 401, 403].includes(error.status)) {
        if (session?.refresh_token === previous) setSession(null);
        return;
      }
      throw error;
    })
    .finally(() => { refreshing = undefined; });
  return refreshing;
}

async function api(path, method = 'GET', body, returnRow = false) {
  await refreshSession();
  if (!uid() && method !== 'GET') throw Error('Bitte melde dich erneut an.');
  return request(path, method, body, session?.access_token, returnRow);
}

async function logout() {
  const token = session?.access_token;
  setSession(null);
  messages = [];
  if (!demo && token) {
    try { await request('auth/v1/logout?scope=local', 'POST', undefined, token); }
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
let chatRevision = 0;
function chatItem(id) {
  const archived = messages.find(m=>m.item===id && m.offers?.status==='removed');
  return archived ? {...archived.offers, id} : get(id);
}
async function syncMessages() {
  const version = ++chatRevision;
  const user = uid();
  if (!user) { messages = []; return; }
  if (demo) items = read('offers',examples);
  const next = demo ? read('messages', samples)
    : await api('rest/v1/offer_messages?select=*,offers(owner,author,title,status)&order=created.asc,id.asc');
  if (version !== chatRevision || uid() !== user) return;
  messages = next.filter(m=>{
    const item = m.offers?.status==='removed' ? m.offers : get(m.item);
    return item && (item.owner===user || m.guest===user);
  });
}

const available = item => !item.hidden && (!item.status || item.status==='available');
const storagePath='storage/v1/object/boerse-images/';

const photoUrl=path=>endpoint+'/storage/v1/object/public/boerse-images/'+path;
const pictures=item=>item.photos?.length?(demo?item.photos.slice():item.photos.map(photoUrl)):[item.photo].filter(Boolean);

function marketItem(row) {
  // Older listings contain a JPEG data URL. Newer listings store file paths.
  const first=row.photos?.[0];
  return first ? {...row,photo:endpoint+'/storage/v1/object/public/boerse-images/'+first} : row;
}

let revision=0;
async function syncOffers() {
  const version=++revision;
  if(demo){
    items=read('offers',examples);
    return true;
  }
  await refreshSession();
  const user=uid();
  const blocked=user ? await api('rest/v1/market_blocks?select=blocked') : [];
  const excluded=new Set(blocked.map(b=>b.blocked));
  const rows=[];
  const limit=200;
  let batch;
  do {
    batch=await api('rest/v1/offers?hidden=eq.false&order=created.desc,id.asc&limit='+limit+'&offset='+rows.length);
    rows.push(...batch);
  } while(batch.length===limit && version===revision);
  if(version!==revision || user!==uid())return false;
  items=rows.filter(row=>!row.hidden&&!excluded.has(row.owner)).map(marketItem);
  return true;
}

function jpegBlob(photo){
  const prefix='data:image/jpeg;base64,';
  try{
    if(!photo.startsWith(prefix))throw Error();
    const bytes=atob(photo.slice(prefix.length));
    if(!bytes.length)throw Error();
    return new Blob([Uint8Array.from(bytes,c=>c.charCodeAt(0))],{type:'image/jpeg'});
  }catch{
    throw Error('Das Foto konnte nicht gelesen werden. Bitte wähle es erneut aus.');
  }
}

async function uploadPhoto(photo,user){
  const image=jpegBlob(photo);
  await refreshSession();
  if(uid()!==user)throw Error('Bitte melde dich erneut an.');
  const key=user+'/'+crypto.randomUUID()+'.jpg';
  let result;
  try{
    result=await fetch(endpoint+'/'+storagePath+key,{
      method:'POST',headers:{apikey:publicKey,Authorization:'Bearer '+session.access_token,'Content-Type':'image/jpeg'},body:image
    });
  }catch{
    return null;
  }
  if(result.status>=500)return null;
  if(result.status===401)throw Error('Bitte melde dich für den Fotoupload erneut an.');
  if(result.status===403)throw Error('Der Fotospeicher hat den Upload für dieses Konto abgelehnt.');
  if(!result.ok)throw Error('Das Bild konnte nicht gespeichert werden. Versuche es erneut.');
  return key;
}

async function removePhotos(paths){
  if(paths.length)await api(storagePath.slice(0,-1),'DELETE',{prefixes:paths});
}

async function changeItem(item,action){
  const user=uid(),old=action==='POST'?null:get(item.id);
  if(!user || (action!=='POST' && (old?.owner!==user || !available(old)))){
    throw Error('Dieses Inserat kannst du nicht mehr ändern.');
  }
  if(demo){
    const rest=read('offers',examples).filter(x=>x.id!==item.id);
    const {album,...demoItem}=item;
    const next=action==='DELETE'
      ? {id:old.id, owner:user, author:old.author, title:old.title, status:'removed'}
      : {...demoItem,photos:album||item.photos};
    save('offers',[next,...rest]);
    await syncOffers();
    return;
  }
  if(action==='DELETE'){
    // Kein Rückfall auf DELETE. Das frühere Schema löscht dabei auch fremde Nachrichten.
    const archived = await api('rest/v1/rpc/archive_offer','POST',{target:item.id});
    if (archived!==item.id) throw Error('Das Inserat konnte nicht entfernt werden.');
    if(user!==uid())return;
    ++revision;
    ++chatRevision;
    items=items.filter(x=>x.id!==item.id);
    const summary={owner:user,author:old.author,title:old.title,status:'removed'};
    messages=messages.map(m=>m.item===item.id ? {...m,offers:summary} : m);
    if(old.photos?.length)await removePhotos(old.photos).catch(()=>toast('Alte Bilder konnten nicht entfernt werden.'));
    return;
  }
  const {id,title,description,category,quality,city,zip,gift,photo}=item;
  const fields={title,description,category,quality,city,zip,gift};
  if(gift||typeof item.wish==='string')fields.wish=gift?'':item.wish.slice(0,90);
  if(action==='POST')Object.assign(fields,{id,author:session.name});
  const previous=old?.photos||[];
  const uploads=[];
  const chosen = item.album || (photo===old?.photo ? pictures(old) : [photo,...previous.slice(1).map(photoUrl)]);
  if(chosen.length<1||chosen.length>6)throw Error('Wähle ein bis sechs Fotos.');
  const kept=[];
  try{
    for(const src of chosen){
      const same=previous.find(key=>photoUrl(key)===src);
      if(same){kept.push(same);continue}
      if(chosen.length===1 && src===old?.photo && !previous.length)continue;
      const uploaded=await uploadPhoto(src,user);
      if(!uploaded){
        if(chosen.length!==1)throw Error('Der Fotospeicher ist nicht erreichbar. Die Galerie bleibt unverändert.');
        if(src.length>=1200000)throw Error('Der Fotospeicher ist nicht erreichbar. Bitte wähle ein kleineres Foto oder versuche es später erneut.');
        fields.photo=src;
        fields.photos=[];
        break;
      }
      uploads.push(uploaded);kept.push(uploaded);
    }
    if(kept.length){fields.photo=kept[0];fields.photos=kept}
  }catch(problem){
    if(uploads.length&&uid()===user)await removePhotos(uploads).catch(()=>{});
    throw problem;
  }
  const path='rest/v1/offers'+(action==='POST'?'':'?id=eq.'+encodeURIComponent(id));
  let rows;
  try{
    if(user!==uid())throw Error('Bitte melde dich erneut an.');
    rows=await api(path,action,fields,true);
    if(!rows?.length)throw Error('Das Inserat konnte nicht geändert werden.');
  }catch(e){
    // Only clean up rejected writes. An interrupted response may already have committed.
    if(uploads.length && e.status>=400 && e.status<500 && uid()===user)await removePhotos(uploads).catch(()=>{});
    throw e;
  }
  ++revision;
  items=items.filter(x=>x.id!==id);
  items.unshift(marketItem(rows[0]));
  const removed=fields.photos?previous.filter(key=>!fields.photos.includes(key)):[];
  if(removed.length && user===uid())await removePhotos(removed).catch(()=>toast('Alte Bilder konnten nicht entfernt werden.'));
}

async function send(message) {
  if (chatItem(message.item)?.status==='removed') throw Error('Dieses Inserat wurde entfernt.');
  if (demo) {
    const log=read('messages', samples);
    if (log.some(m=>m.item===message.item&&m.guest===message.guest&&m.sender===uid()&&m.body===message.body&&Date.now()-Date.parse(m.created)<10000)) throw Error('Nachricht bereits gesendet.');
    save('messages', [...log, {...message,created:new Date().toISOString()}]);
    await syncMessages();
    return;
  }
  const { item, guest, nickname, body } = message;
  const rows = await api('rest/v1/offer_messages', 'POST', { item, guest, nickname, body }, true);
  if (uid() === message.sender && !messages.some(entry => entry.id === rows[0].id)) {
    ++chatRevision;
    messages.push(rows[0]);
  }
}
