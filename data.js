// Supabase project settings. Leave blank for the self-contained demo.
const endpoint='', publicKey='', demo=!endpoint;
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
].map(([title,author,city,category,quality,gift,description],i)=>({id:String(i),owner:author,author,title,city,category,quality,gift,description,photo:i+'.jpg'}));
const samples=[['9','Lukas','Danke für den Tausch!'],['8','Lukas','Ist sie noch verfügbar?'],['0','Lukas','Hoi Elena, würdest du den Rucksack gegen ein Brettspiel tauschen?'],['0','Elena','Gerne! Wann passt es dir?']].map(([item,sender,body])=>({item,sender,body,guest:'Lukas',nickname:'Lukas'}));
let session=read(demo?'demoUser':'session',demo?{id:'Lukas',name:'Lukas'}:null), items=[],messages=[];
const uid=()=>session?.id;
function setSession(s){session=s;save(demo?'demoUser':'session',s||false)}
async function api(path,method='GET',body){
 if(session?.expires_at<Date.now()/1000+45&&!path.startsWith('auth/')){
  const s=await api('auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token});
  useSession(s)
 }
 const r=await fetch(endpoint+'/'+path,{method,headers:{apikey:publicKey,...(session?.access_token?{Authorization:'Bearer '+session.access_token}:{}),'Content-Type':'application/json'},body:JSON.stringify(body)});
 const result=await r.text();if(!r.ok)throw Error('Aktion fehlgeschlagen. Prüfe deine Eingaben und die Verbindung.');
 return result?JSON.parse(result):null
}
function useSession(s){setSession({...s,id:s.user.id,name:s.user.user_metadata.nickname||'Mitglied'})}
async function digest(pass,salt){
 const e=new TextEncoder(),key=await crypto.subtle.importKey('raw',e.encode(pass),'PBKDF2',false,['deriveBits']);
 return Array.from(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:e.encode(salt),iterations:600000,hash:'SHA-256'},key,256))).join('-')
}
async function login({email,password,nickname,age},signup){
 email=email.trim().toLowerCase();
 if(signup&&(!nickname.trim()||!/[A-Z]/.test(password)||!/[a-z]/.test(password)||!/[0-9]/.test(password)||password.length<10))throw Error('Prüfe deinen Namen und die Passwortregeln.');
 if(!demo){
 const s=await api('auth/v1/'+(signup?'signup':'token?grant_type=password'),'POST',{email,password,...(signup?{data:{nickname,age}}:{})});
 if(!s.access_token)throw Error('Bestätige deine E-Mail und melde dich danach an.');
 useSession(s);return
 }
 const users=read('users',[]);let u=users.find(x=>x.email===email);
 if(signup){
 if(u)throw Error('Für diese E-Mail gibt es bereits ein Konto.');
 const id=crypto.randomUUID();u={email,id,name:nickname.trim(),age,hash:await digest(password,id)};save('users',[...users,u])
 }else if(!u||await digest(password,u.id)!==u.hash)throw Error('E-Mail oder Passwort stimmt nicht.');
 setSession({id:u.id,name:u.name})
}
async function sync(){
 items=demo?read('offers',examples):await api('rest/v1/offers?order=created.desc');
 messages=demo?read('messages',samples):uid()?await api('rest/v1/messages?order=created.asc'):[]
}
async function changeItem(item,action){
 if(demo){
 const rest=read('offers',examples).filter(x=>x.id!==item.id);
 save('offers',action==='DELETE'?rest:[item,...rest])
 }else await api('rest/v1/offers'+(action==='POST'?'':'?id=eq.'+item.id),action,action==='DELETE'?undefined:item);
 await sync()
}
async function send(m){
 if(demo)save('messages',[...read('messages',samples),m]);
 else await api('rest/v1/messages','POST',m);
 await sync()
}