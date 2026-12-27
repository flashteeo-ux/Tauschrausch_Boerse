// Adapts the shared assistance to the existing direct Supabase client.
let smartQuery=false;
let trades=[];
let reviewer=false;
const phases={pending:'Angefragt',proposed:'Gegenvorschlag',matched:'Reserviert',completed:'Abgeschlossen',cancelled:'Zurückgezogen',rejected:'Abgelehnt'};
const memberName=id=>items.find(i=>i.owner===id)?.author||(id===uid()?session?.name:'Mitglied')||'Mitglied';
function matchesSearch(i,state){
 const {q,cat,filters:f}=state;
 if(!available(i)||f.radius&&!(distance(f.origin,i.zip)<=Number(f.radius)))return false;
 if(!(cat==='Alle'||i.category===cat||cat==='Gratis'&&i.gift))return false;
 if(f.type&&i.gift!==(f.type==='Gratis')||f.quality&&i.quality!==f.quality||f.city&&i.city!==f.city)return false;
 if(state.smart)return assist.covers(q,i).length===assist.words(q).length;
 const text=[i.title,i.description,i.category,i.city,i.zip,i.author,i.gift?'gratis':'tauschen'].join(' ').toLowerCase();
 return q.trim().toLowerCase().split(/\s+/).every(word=>text.includes(word));
}
async function resizePhoto(file){
 if(!file.type.startsWith('image/')||file.size>15*1024*1024)throw Error('Wähle ein lesbares Bild bis 15 MB.');
 const img=await createImageBitmap(file);
 const c=document.createElement('canvas'),scale=Math.min(1,900/Math.max(img.width,img.height));
 c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
 try{c.getContext('2d').drawImage(img,0,0,c.width,c.height)}finally{img.close()}
 let data=c.toDataURL('image/jpeg',.78);
 if(data.length>=1200000)data=c.toDataURL('image/jpeg',.65);
 return data;
}
async function syncGroupTrades(){
 const user=uid();
 if(!user){trades=[];return}
 const next=demo?read('demo-trades',[]).filter(t=>[t.owner,t.guest].includes(user)):await api('rest/v1/exchanges?order=changed.desc');
 if(uid()===user)trades=next;
}
async function showGroupTrades(){
 if(!uid()){pending='trades';return auth(false)}
 const user=uid();
 await syncGroupTrades();
 if(uid()!==user)return;
 modal.close();page='trades';active='';nav();showTrades();
}
function showGroupCounter(id){
 const t=trades.find(t=>t.id===id&&t.owner===uid()&&t.state==='pending');
 if(!t)return;
 const ranked=recommendations(t.guest,get(t.target)?.wish);
 const options=ranked.map(({offer,reasons})=>'<label class="row pick"><input type="checkbox" name="selection" value="'+esc(offer.id)+'">'+esc(offer.title)+(reasons.length?'<small> · '+esc(reasons.join(', '))+'</small>':'')+'</label>').join('');
 panel('Gegenangebot','<form id="counter" class="stack" data-id="'+esc(id)+'">'+
 (ranked.some(r=>r.reasons.length)?btn('suggestBundle:'+id,'Passende Gegenartikel vorauswählen','secondary'):'')+
 (options?options+submit('Gegenvorschlag senden'):'<p>Keine verfügbaren Tauschartikel.</p>')+'</form>','trades','Anfragen');
}
async function groupReview(){
 const user=uid();
 if(!user)return;
 reviewer=demo?user==='Lukas':Boolean((await api('rest/v1/market_moderators?select=member')).length);
 if(!reviewer||uid()!==user)return toast('Die Hinweise sind der Moderation vorbehalten.');
 const rows=items.filter(available).slice(0,250).map(i=>({i,notes:assist.reviewHints(i,items)})).filter(x=>x.notes.length).slice(0,25);
 panel('Hinweise für Moderation','<p>Hinweise aus den öffentlichen Inseraten. Bitte prüfe sie vor einer Entscheidung.</p>'+
 (rows.map(({i,notes})=>'<div class="deal">'+btn('show:'+i.id,esc(i.title),'link')+'<p>'+esc(notes.join(' · '))+'</p></div>').join('')||'<p>Keine Hinweise gefunden.</p>'),'account','Konto');
}
function distance(a,b) {
  if (!places[a] || !places[b]) return Infinity;
  const [lat,lon] = places[a], [otherLat,otherLon] = places[b];
  return 111.2 * Math.hypot(lat-otherLat, (lon-otherLon)*Math.cos((lat+otherLat)*Math.PI/360));
}
let gallery = [];
function setupGallery(item) {
  gallery = item.photo ? pictures(item) : [];
  const input = $('.upload input');
  const form = $('#editor');
  input.multiple = true;
  const camera = document.createElement('input');
  camera.type = 'file';
  camera.accept = 'image/*';
  camera.setAttribute('capture','environment');
  camera.hidden = true;
  const capture = document.createElement('button');
  capture.type = 'button';
  capture.className = 'secondary';
  capture.textContent = 'Foto aufnehmen';
  capture.onclick = () => camera.click();
  const count = document.createElement('small');
  count.setAttribute('role','status');
  input.closest('label').after(capture,camera,count);
  const preview = document.createElement('div');
  preview.className='thumbs';
  count.after(preview);
  function show() {
    picture = gallery[0] || '';
    form.querySelector('.upload').style.backgroundImage=picture?'url('+JSON.stringify(picture)+')':'';
    $('#recognise').disabled=!picture;$('#suggestion').replaceChildren();
    input.required = !picture;
    count.textContent = gallery.length + ' von 6 Fotos · Erstes Bild ist das Titelbild';
    input.disabled = capture.disabled = gallery.length >= 6;
    $('.upload span').textContent = input.disabled ? 'Zum Ändern ein Bild entfernen' : picture ? 'Weitere Fotos auswählen' : '+ Fotos auswählen';
    preview.innerHTML = gallery.map((src,n)=>`<button type="button" aria-label="Foto ${n+1} entfernen"><img src="${esc(src)}" alt="">×</button>`).join('');
    Array.from(preview.children).forEach((button,n)=>button.onclick=()=>{gallery.splice(n,1); show()});
  }
  show();
  input.onchange = camera.onchange = async event => {
    const source = event.currentTarget;
    const files = Array.from(source.files);
    if (!files.length || form.dataset.busy) return;
    form.dataset.busy = 'true';
    input.disabled = capture.disabled = true;
    const submit = form.querySelector('button[type=submit]');
    submit.disabled=true;
    try {
      if (gallery.length+files.length>6) throw Error('Höchstens sechs Bilder pro Artikel.');
      const batch=[];
      for (const file of files) batch.push(await resizePhoto(file));
      if (!form.isConnected) return;
      gallery = gallery.concat(batch);
    } catch (problem) { error(problem); }
    finally {
      source.value = '';
      delete form.dataset.busy;
      submit.disabled = false;
      if (form.isConnected) show();
    }
  };
}

const searchKey=()=> 'gruppe2-watch-v1-'+(demo?'local-':'live-')+(uid()||'guest');
const watches=()=>read(searchKey(),[]);
const alertCount=()=>watches().reduce((n,w)=>n+w.news.length,0);
const watchLabel=s=>[s.q,s.cat!=='Alle'&&s.cat,s.filters.city,s.filters.type,s.filters.quality,s.filters.radius&&s.filters.radius+' km um '+s.filters.origin].filter(Boolean).join(' · ')||'Alle Inserate';
function hitIds(list,s){return list.filter(i=>i.owner!==uid()&&matchesSearch(i,s)).map(i=>i.id)}
function checkAlerts(list){
 const rows=watches();if(!rows.length)return;
 let fresh=0;
 for(const s of rows){
  const hits=hitIds(list,s);
  const added=hits.filter(id=>!s.seen.includes(id));fresh+=added.length;
  s.news=[...s.news.filter(id=>hits.includes(id)),...added];
  s.seen=hits;
 }
 save(searchKey(),rows);
 if(fresh)toast('Neue Treffer für deine Suchaufträge · '+fresh);

}
function searchPanel(){
 const rows=watches();
 panel('Suchaufträge',`<div class="deal stack"><small>Aktuelle Suche</small><h3>${esc(watchLabel({q,filters,cat,smart:smartQuery}))}</h3>${btn('watch','Suche speichern','primary')}</div>
 <p class="note">Gespeichert in diesem Browser. Neue Treffer erscheinen beim Öffnen und solange die Seite aktiv ist.</p>${rows.map(s=>`<div class="spread deal">${btn('useWatch:'+s.id,esc(watchLabel(s))+(s.news.length?' · '+s.news.length+' neu':''),'link')+btn('deleteWatch:'+s.id,'Löschen','link')}</div>`).join('')}`)
}
async function pollSearches(){
 if(document.hidden||!watches().length||modal.open)return;
 const key=searchKey();
 const list=demo?read('offers',examples):await (await syncOffers(),items);
 if(key===searchKey()){checkAlerts(list);if(page==='searches')searchPanel()}
}
setInterval(()=>pollSearches().catch(()=>{}),45000);
function matchList(){
 const mine=items.filter(i=>available(i)&&!i.gift&&i.owner===uid());
 const score=(a,b)=>assist.covers(a.wish,b);
 const choices=[];
 for(const b of items.filter(i=>available(i)&&!i.gift&&i.owner!==uid())){
   const pairs=mine.map(a=>{
    const d=distance(a.zip,b.zip),wants=score(a,b),wanted=score(b,a);
    const reasons=[wants.length&&'Dein Wunsch: '+wants.join(', '),wanted.length&&'Gegenseite sucht: '+wanted.join(', '),a.category===b.category&&'Gleiche Kategorie',d<=50&&'ca. '+Math.round(d)+' km'].filter(Boolean);
    return {a,b,reasons,value:4*Number(wants.length>0)+4*Number(wanted.length>0)+Number(a.category===b.category)+(d<=50?1-d/51:0)};
   }).sort((a,b)=>b.value-a.value);
   if(pairs[0]?.value>0)choices.push(pairs[0]);
 }
 const rows=choices.sort((a,b)=>b.value-a.value).slice(0,20);
 panel('Deine Matches',mine.length?'<p>Wir vergleichen eure Tauschwünsche, Kategorien und die Entfernung. Ihr entscheidet, was ihr tatsächlich tauscht.</p>'+
 (rows.map(({a,b,reasons})=>`<section class="deal stack"><small>${esc(reasons.join(' · '))}</small><div class="swap-pair">
 ${[a,b].map(i=>btn('show:'+i.id,`<img src="${esc(i.photo)}" alt=""><span>${esc(i.title)}</span>`)).join(ic('swap'))}</div>
 ${btn('show:'+b.id,'Angebot von '+esc(memberName(b.owner))+' ansehen','primary')}</section>`).join('')||'<p>Aktuell keine passenden Angebote. Ergänze deinen Tauschwunsch oder speichere eine Suche.</p>'):
 '<p>Erstelle zuerst ein Tauschinserat mit deinem Wunsch.</p>'+btn('new','Inserat erstellen','primary'));
}
function tradeCard(trade) {
  const own = trade.owner===uid();
  const other = own ? trade.guest : trade.owner;
  const item = get(trade.target);
  if (!item) return '';
  const actions = [];
  const action = (step,label,style='primary') => btn('exchange:'+trade.id+':'+step,label,style);
  if (trade.state==='pending' && own) {
    actions.push(item.gift ? action('accept','Geschenk zusagen') : btn('groupCounter:'+trade.id,'Gegenartikel wählen','primary'));
  }
  if (trade.state==='proposed' && !own) actions.push(action('accept','Tausch bestätigen'));
  if (['pending','proposed'].includes(trade.state)) actions.push(own ? action('reject','Ablehnen','secondary') : action('cancel','Zurückziehen','secondary'));
  if (trade.state==='matched') actions.push(btn('conflictHelp:'+trade.id,'Unstimmigkeit ordnen','secondary'),(own?trade.owner_done:trade.guest_done) ? 'Warte auf die zweite Bestätigung.' : action('complete','Übergabe bestätigen'));
  if (!own || !['cancelled','rejected'].includes(trade.state) || messages.some(m=>m.item===item.id && m.guest===other)) actions.push(btn('talk:'+item.id+':'+trade.guest,'Zum Chat','secondary'));
  const summary=trade.chosen.map(id=>get(id)?.title || 'Entfernt').join(', ');
  return `<section class="deal stack"><small>${own?'Erhalten':'Gesendet'} · ${phases[trade.state]}</small>
    <h3>${esc(item.title)}</h3>${esc(memberName(other))}
    ${summary ? '<p>Im Gegenzug: '+esc(summary)+'</p>':''}
    ${trade.state==='matched'?'<p>Vereinbart die Übergabe an einem öffentlichen Treffpunkt.</p><p>'+esc(assist.checklist[item.category]||assist.checklist.Sonstiges)+'.</p>':''}
    <div class="row wrap">${actions.join('')}</div></section>`;
}
function showTrades() {
  save('seen-trades-'+uid(),trades[0]?.changed || '');
  panel('Meine Tauschanfragen',trades.map(tradeCard).join('') || '<p>Noch keine Anfragen.</p>');
}
async function exchange(action,subject,selection=[]) {
  if(demo) return demoExchange(action,subject,selection);
  await api('rest/v1/rpc/market_exchange','POST',{action,subject,selection});
  await syncOffers();
  await showGroupTrades();
}
function requestButton(i) {
  if (i.owner===uid() || !available(i)) return '';
  const sent = trades.some(t=>t.target===i.id && t.guest===uid() && ['pending','proposed'].includes(t.state));
  return sent ? btn('trades','Anfrage ansehen','secondary') : btn('ask:'+i.id,i.gift?'Gratis anfragen':'Tausch anfragen','primary');
}
async function demoExchange(action,id,selection){
 const all=read('demo-trades',[]),offers=read('offers',examples);
 const me=uid(),finding=key=>offers.find(i=>i.id===key);
 const invalid=()=>{throw Error('Diese Anfrage ist nicht mehr verfügbar.')};
 let t=all.find(t=>t.id===id);
 if(action==='request'){
  const i=finding(id);
  if(!me||!i||!available(i)||i.owner===me||read('demo-blocks-'+i.owner,[]).some(b=>b.blocked===me)||all.some(a=>a.guest===me&&a.target===id&&['pending','proposed','matched'].includes(a.state)))invalid();
  t={id:crypto.randomUUID(),owner:i.owner,guest:me,target:id,state:'pending',chosen:[]};
 }else{
  if(!t||![t.owner,t.guest].includes(me))invalid();
  const own=t.owner===me,item=finding(t.target);
  if(!item)invalid();
  if(['pending','proposed'].includes(t.state)&&['cancel','reject'].includes(action))t.state=action==='cancel'?'cancelled':'rejected';
  else if(action==='propose'&&own&&t.state==='pending'&&!item.gift&&selection.length&&selection.every(k=>finding(k)?.owner===t.guest&&available(finding(k)))){
    t.chosen=selection;t.state='proposed';
  }else if(action==='accept'&&(own&&item.gift&&t.state==='pending'||!own&&t.state==='proposed')){
    const ids=[t.target,...t.chosen];
    if(!ids.every(k=>finding(k)&&available(finding(k))))invalid();
    t.state='matched';ids.forEach(k=>finding(k).status='reserved');
    all.filter(a=>a.id!==id&&['pending','proposed'].includes(a.state)&&[a.target,...a.chosen].some(k=>ids.includes(k))).forEach(a=>a.state='cancelled');
  }else if(action==='complete'&&t.state==='matched'){
    t[own?'owner_done':'guest_done']=true;
    if(t.owner_done&&t.guest_done){
      t.state='completed';[t.target,...t.chosen].forEach(k=>finding(k).status='completed');
    }
  }else invalid();
 }
 t.actor=me;t.changed=new Date().toISOString();
 save('offers',offers);save('demo-trades',[t,...all.filter(a=>a.id!==t.id)]);
 await syncOffers();await showGroupTrades();
}
// MobileNet läuft erst nach einem Klick. Keine Bilder an einen KI-Dienst senden.
const imageLabels={
 Elektronik:{482:'Kassettenspieler',485:'CD-Player',487:'Smartphone',508:'Tastatur',527:'Computer',528:'Telefon',530:'Digitaluhr',531:'Armbanduhr',545:'Ventilator',550:'Kaffeemaschine',590:'Handheld',592:'Festplatte',605:'Musikplayer',613:'Joystick',620:'Laptop',632:'Lautsprecher',650:'Mikrofon',662:'Modem',664:'Bildschirm',673:'Maus',681:'Notebook',732:'Sofortbildkamera',742:'Drucker',745:'Beamer',754:'Radio',759:'Kamera',761:'Fernbedienung',782:'Bildschirm',846:'Tischlampe',851:'Fernseher'},
 Sport:{414:'Rucksack',422:'Hantel',429:'Baseball',430:'Basketball',444:'Tandem',450:'Schlitten',472:'Kanu',518:'Helm',543:'Hantel',574:'Golfball',671:'Mountainbike',672:'Zelt',693:'Paddel',722:'Tischtennisball',747:'Boxsack',752:'Schläger',768:'Rugbyball',795:'Ski',797:'Schlafsack',805:'Fussball',870:'Fahrrad',898:'Trinkflasche'},
 Kleidung:{411:'Schürze',474:'Strickjacke',502:'Schuhe',514:'Stiefel',515:'Hut',608:'Jeans',610:'Trikot',630:'Schuhe',655:'Rock',658:'Handschuhe',697:'Pyjama',735:'Poncho',748:'Handtasche',770:'Sportschuhe',774:'Sandalen',806:'Socken',841:'Sweatshirt',893:'Portemonnaie'},
 Wohnen:{409:'Wanduhr',434:'Handtuch',453:'Bücherregal',470:'Kerze',492:'Truhe',493:'Kommode',495:'Vitrine',504:'Tasse',505:'Kaffeekanne',520:'Kinderbett',526:'Schreibtisch',532:'Esstisch',559:'Klappstuhl',567:'Bratpfanne',619:'Lampe',651:'Mikrowelle',659:'Schüssel',721:'Kissen',738:'Pflanztopf',750:'Decke',765:'Schaukelstuhl',883:'Vase'},
 Bücher:{917:'Comic',921:'Buch'},Spiele:{611:'Puzzle',850:'Teddybär'},
 Sonstiges:{401:'Akkordeon',402:'Gitarre',447:'Fernglas',486:'Cello',541:'Trommel',546:'E-Gitarre',579:'Klavier',587:'Hammer',740:'Bohrmaschine',776:'Saxofon',784:'Schraubenzieher',786:'Nähmaschine'}
};
let visionModel,aiSuggestion;
function visionScript(name){
 return new Promise((resolve,reject)=>{
   const el=document.createElement('script');el.onload=resolve;el.onerror=reject;el.src=name+'.js';document.head.append(el);
 });
}
async function loadVision(){
 if(!window.tf)await visionScript('tensorflow');
 if(!window.mobileParams)await visionScript('mobilenet');
 const {modelTopology,weightSpecs,bytes,refs}=window.mobileParams;
 await tf.setBackend('cpu');
 const weightData=Uint8Array.from(atob(bytes),x=>x.charCodeAt(0)).buffer;
 const model=await tf.loadLayersModel(tf.io.fromMemory({modelTopology,weightSpecs,weightData}));
 const net=tf.model({inputs:model.inputs,outputs:[model.outputs[0],model.getLayer('global_average_pooling2d_1').output]});
 return {net,refs};
}
async function imageEmbedding(src){
 const img=new Image();img.crossOrigin='anonymous';img.src=src;await img.decode();
 if(!visionModel)visionModel=loadVision().catch(e=>{visionModel=null;throw e});
 const {net,refs}=await visionModel;
 const cv=document.createElement('canvas');cv.width=cv.height=224;
 cv.getContext('2d').drawImage(img,0,0,224,224);
 const [prob,v]=tf.tidy(()=>{
  const tensor=tf.browser.fromPixels(cv).toFloat().div(127.5).sub(1).expandDims();
  return net.predict(tensor).map(t=>Array.from(t.dataSync()));
 });
 const length=Math.hypot(...v);
 if(!length)throw Error('Das Bild enthält keine unterscheidbaren Merkmale.');
 return {prob,vector:v.map(x=>x/length),refs};
}
async function inspectImage(src){
 const {prob,vector,refs}=await imageEmbedding(src);
 const sims=refs.map(r=>r.reduce((a,x,i)=>a+vector[i]*x,0)/10000);
 const nearest=Math.max(...sims),best=sims.indexOf(nearest);
 if(nearest>.79)return {title:['Rucksack','Kopfhörer','Zimmerpflanze','Kamera','Sneaker','Tischlampe','Skateboard','Bücher','Trinkflasche','Holzspielzeug','Brettspiel','Laufrad'][best],category:examples[best].category};
 const index=prob.indexOf(Math.max(...prob));
 for(const [category,labels] of Object.entries(imageLabels)){
   if(prob[index]>.16&&labels[index])return {title:labels[index],category};
 }
 return null;
}
async function recognise(button){
 if(!picture)return toast('Bitte wähle zuerst ein Foto.');
 const el=$('#suggestion'),src=picture;button.disabled=true;
 el.innerHTML='<p class="loading">Erkenne dein Foto auf diesem Gerät …</p>';
 try{
   const item=await inspectImage(src);
   if(src!==picture||!el.isConnected)return;
   if(!item){el.textContent='Kein eindeutiger Treffer. Probiere ein Foto vor einem ruhigen Hintergrund.';return}
   const form=$('#editor').elements;
   const gift=form.type.value==='Gratis',place=form.city.value.trim(),wish=form.wish.value.trim();
   const notes=$('#assistKeywords').value.trim();
   const description=(gift?'Zu verschenken':'Zum Tauschen')+' · '+item.title+'. '+(place?'Abholung in '+place+'. ':'')+
   (notes?'Angaben: '+notes+'. ':'')+(!gift&&wish?'Ich suche im Gegenzug '+wish+'. ':'')+'Schreib mir bei Interesse, dann vereinbaren wir die Übergabe.';
   aiSuggestion={...item,description,src};
   el.innerHTML=`<div class="deal stack"><small>KI-Vorschlag · Bitte prüfen</small><b>${esc(item.title)} · ${esc(item.category)}</b>
    <p>${esc(description)}</p>${btn('applyAI','Vorschlag übernehmen','secondary')}</div>`;
 }catch{el.textContent='Bilderkennung nicht verfügbar. Du kannst die Felder selbst ausfüllen.'}
 finally{button.disabled=!picture}
}
function useSuggestion(){
 const f=$('#editor').elements;
 if(!aiSuggestion||picture!==aiSuggestion.src)return;
 if((f.title.value||f.description.value)&&!confirm('Titel, Beschreibung und Kategorie durch den Vorschlag ersetzen?'))return;
 for(const k of ['title','description','category'])f[k].value=aiSuggestion[k];
 $('#suggestion').replaceChildren();
}
