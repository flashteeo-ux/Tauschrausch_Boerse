// Gemeinsame Oberfläche. Demo und echter Markt halten ihre Daten getrennt.
let moderator=false;
const demoPeople=['Lukas','Elena','Noah','Mia','Jan','Lea','Lina'];
const toolsIcon={
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
 bell:'M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4zM10 21h4',
 sparkle:'M10 4l2.3 6L18 12l-5.7 2L10 20l-2.3-6L2 12l5.7-2zM19 2v6m-3-3h6',
 moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12z',
 sun:'M7 12a5 5 0 1 0 10 0 5 5 0 0 0-10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4'
};
function toolStrip(){
 Object.assign(paths,toolsIcon);
 const dark=document.documentElement.dataset.skin==='dark';
 return `<div class="toolstrip">
 ${btn('map',ic('map')+'Karte')+btn('matches',ic('sparkle')+'Matches')+btn('searches',ic('bell')+'Suchaufträge'+countBadge(alertCount()))}
 ${demo?btn('demoChooser',esc(uid()?memberName(uid()):'Demo')+ic('down'),'demo-toggle','Demoperson wechseln'):''}
 ${btn('theme',ic(dark?'sun':'moon'),'skin',dark?'Helles Design':'Dunkles Design')}</div>`;
}
function matchesSearch(i,s){
 const f=s.filters;
 if(!available(i)||f.radius&&!(distance(f.origin,i.zip)<=Number(f.radius)))return false;
 if(!(s.cat==='Alle'||i.category===s.cat||s.cat==='Gratis'&&i.gift))return false;
 if(f.type&&i.gift!==(f.type==='Gratis')||f.quality&&i.quality!==f.quality||f.city&&i.city!==f.city)return false;
 const haystack=[i.title,i.description,i.category,i.city,i.zip,i.author,i.gift?'gratis':'tauschen'].join(' ').toLowerCase();
 return s.q.trim().toLowerCase().split(/\s+/).every(w=>haystack.includes(w));
}
function showDetail(i,own){
 const photos=pictures(i),name=memberName(i.owner),rating=reviews.filter(r=>r.recipient===i.owner);
 const author=btn('profile:'+i.owner,portrait(i.owner)+'<span>'+esc(name)+'<small>'+ (rating.length?'★ '+(rating.reduce((v,r)=>v+r.stars,0)/rating.length).toFixed(1)+' · '+rating.length+' Bewertungen':'Profil ansehen')+'</small></span>','seller');
 popup(`<div class="listing"><div class="listing-media"><div class="gallery">${photos.map((src,n)=>`<div class="listing-frame"><img src="${esc(src)}" class="detail" alt="${esc(i.title)} · Bild ${n+1}"></div>`).join('')}</div>
 ${photos.length>1?'<div class="pics">'+photos.map((src,n)=>btn('photo:'+n,'<img src="'+esc(src)+'" alt="Bild '+(n+1)+'">')).join('')+'</div>':''}
 </div><div class="listing-info"><div class="row wrap">${badge(i)}${meta({...i,city:[i.zip,i.city].filter(Boolean).join(' ')})}</div>
 <div class="spread"><h2 id="listing-title">${esc(i.title)}</h2>${btn('like:'+i.id,ic('heart'),'circle heart detail-like '+(likes().includes(i.id)?'liked':''),'Merken').replace('aria-label="Merken"',`aria-label="Merken" aria-pressed="${likes().includes(i.id)}"`)}</div>
 <p class="desc">${esc(i.description)}</p>
 ${!i.gift&&i.wish?'<p class="want">'+ic('swap')+' Gesucht · '+esc(i.wish)+'</p>':''}
 <div class="spread">${author}${!own&&uid()?btn('flag:'+i.id,'Melden','link'):''}</div>
 <div class="detail-actions row wrap">
 ${i.hidden?'<p>Dieses Inserat wurde von der Moderation ausgeblendet.</p>':''}
 ${requestButton(i)}${own&&i.status&&i.status!=='available'?btn('trades','Zu den Anfragen','secondary'):own?btn('edit:'+i.id,'Bearbeiten','secondary')+btn('delete:'+i.id,'Löschen','danger'):btn('talk:'+i.id,ic('chat')+'Nachricht senden','secondary')}</div></div></div>`);
}
function profileCover(p){
 return p?.banner?'<img alt="" class="cover" src="'+esc(demo?p.banner:photoUrl(p.banner))+'">':'';
}
function milestones(count,gifts){
 const all=items.filter(i=>i.status==='completed').length;
 const awards=[[count>0,'Erste Übergabe'],[gifts>0,'Grosszügig'],[count-gifts>=3,'Tauschprofi'],[count>=10,'Kreislaufstar']];
 return `<div class="impact"><h3>Dein Beitrag</h3><p>${count} von insgesamt ${all} weitergegebenen Artikeln im Markt stammen von dir.</p>
 <small>Gezählt werden beidseitig bestätigte Übergaben.</small>
 <div class="row wrap">${awards.filter(a=>a[0]).map(a=>'<b>✦ '+a[1]+'</b>').join('')||'Deine erste Übergabe schaltet ein Abzeichen frei.'}</div></div>`;
}
function accountTools(){
 return '<div class="row wrap">'+btn('searches','Suchaufträge'+countBadge(alertCount()),'secondary')+btn('matches','Meine Matches','secondary')+
 (demo?btn('demoChooser','Demoperson wechseln','secondary'):'')+(moderator?btn('reviewQueue','Moderation','secondary'):'')+'</div>';
}
// Wechselwirkungen der Wünsche zählen stärker als örtliche Nähe.
function matchList(){
 const mine=items.filter(i=>available(i)&&!i.gift&&i.owner===uid());
 const score=(a,b)=> (a.wish||'').toLowerCase().split(/[^\p{L}\p{N}]+/u)
  .filter(w=>w.length>2&&!['oder','und','ein','eine','für','mit'].includes(w))
  .some(w=>[b.title,b.category].join(' ').toLowerCase().includes(w));
 const choices=[];
 for(const b of items.filter(i=>available(i)&&!i.gift&&i.owner!==uid())){
   const pairs=mine.map(a=>{
    const d=distance(a.zip,b.zip),wants=score(a,b),wanted=score(b,a);
    const reasons=[wants&&'Dein Wunsch',wanted&&'Dein Artikel ist gesucht',a.category===b.category&&'Gleiche Kategorie',d<=50&&'ca. '+Math.round(d)+' km'].filter(Boolean);
    return {a,b,reasons,value:4*wants+4*wanted+Number(a.category===b.category)+(d<=50?1-d/51:0)};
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
const searchKey=()=> 'watch-v1-'+(demo?'local-':'live-')+(uid()||'guest');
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
 const badge=$('[data-action="searches"]');
 if(badge){badge.querySelector('.count')?.remove();badge.insertAdjacentHTML('beforeend',countBadge(alertCount()))}
}
function searchPanel(){
 const rows=watches();
 panel('Suchaufträge',`<div class="deal stack"><small>Aktuelle Suche</small><h3>${esc(watchLabel({q,filters,cat}))}</h3>${btn('watch','Suche speichern','primary')}</div>
 <p class="note">Gespeichert in diesem Browser. Neue Treffer erscheinen beim Öffnen und solange die Seite aktiv ist.</p>${rows.map(s=>`<div class="spread deal">${btn('useWatch:'+s.id,esc(watchLabel(s))+countBadge(s.news.length),'link')+btn('deleteWatch:'+s.id,'Löschen','link')}</div>`).join('')}`)
}
async function pollSearches(){
 if(document.hidden||!watches().length||modal.open)return;
 const key=searchKey();
 const list=demo?read('offers',examples):await api('rest/v1/offers?select=id,title,description,author,zip,category,city,quality,owner,status,hidden,gift');
 if(key===searchKey()){checkAlerts(list);if(page==='searches')searchPanel()}
}
setInterval(()=>pollSearches().catch(()=>{}),45000);
document.addEventListener('visibilitychange',()=>pollSearches().catch(()=>{}));
function marketMap(){
 const groups=new Map();
 const list=items.filter(i=>matchesSearch(i,{q,cat,filters}));
 for(const i of list){
   const key=places[i.zip]?i.zip:'unknown';
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(i);
 }
 const areas=[...groups.entries()].sort((a,b)=>a[1][0].city.localeCompare(b[1][0].city,'de'));
 const coords=key=>[(places[key][1]-5.92)*20,(47.87-places[key][0])*295/650*100];
 // Punkte bei überlappenden Orten zu einem anwählbaren Gebiet bündeln.
 const groupsOnMap=[];
 const width=Math.min(660,window.innerWidth*.91)*.86;
 for (const [zip,arr] of areas){
   if(zip==='unknown')continue;
   const [x,y]=coords(zip);
   let pin=groupsOnMap.find(m=>Math.hypot(m.x-x,(m.y-y)*.65)*width/100<(window.innerWidth<=690?28:35));
   if(!pin){pin={x,y,count:0,zips:[],names:[]};groupsOnMap.push(pin)}
   pin.count+=arr.length;pin.zips.push(zip);pin.names.push(arr[0].city);
 }
 panel('Karte',`<p>${esc(watchLabel({q,cat,filters}))} · ${list.length} Angebote</p>
 <div class="map-frame"><div id="swiss"><svg viewBox="0 0 1000 650" aria-hidden="true">${swissShape.cantons.map(d=>'<path d="'+d+'"/>').join('')}<path class="lakes" d="${swissShape.lakes.join('')}"/></svg>
 ${groupsOnMap.map(pin=>`<button type="button" class="map-dot" data-action="mapCity:${pin.zips.join(',')}" aria-label="${esc(pin.names.join(', '))} · ${pin.count}" style="left:${pin.x}%;top:${pin.y}%">${pin.count}</button>`).join('')}</div></div>
 <small>Ungefähre PLZ-Mittelpunkte · GeoNames und BFS, swiss-maps 2023</small>
 <div class="row wrap places">${areas.map(([z,arr])=>btn('mapCity:'+z,esc(z==='unknown'?'Ohne Koordinaten':z+' '+arr[0].city)+' · '+arr.length,'chip')).join('')}</div>
 <div class="grid" id="inCity">${cards(list,'Keine Treffer. Ändere deine Filter.')}</div>`);
}

function loadDemo(){
 moderator=uid()==='Lukas';
 profiles=read('demo-profiles',demoPeople.map(id=>({id,name:id,place:examples.find(i=>i.owner===id)?.city})));
 reviews=read('demo-reviews',[]);
 blocks=read('demo-blocks-'+uid(),[]);
 trades=read('demo-trades',[]).filter(t=>[t.owner,t.guest].includes(uid()));
}
async function saveDemoProfile(data){
 const person={...profile(uid()),id:uid(),name:data.name.trim(),bio:data.bio.trim(),place:data.place.trim()};
 for(const key of ['avatar','banner'])if(data[key].size)person[key]=await resizePhoto(data[key]);
 save('demo-profiles',[person,...profiles.filter(p=>p.id!==uid())]);
 setSession({...session,name:person.name});await sync();go('account');
}
function demoBlock(other){
 save('demo-blocks-'+uid(),blocked(other)?blocks.filter(b=>b.blocked!==other):[...blocks,{blocked:other}]);
 loadDemo();reset();
}
function demoFeedback(form,data){
 const {id,recipient,offer}=form.dataset;
 if(recipient){
  save('demo-reviews',[...reviews,{recipient,reviewer:uid(),exchange:id,feedback:data.text,stars:Number(data.stars)}]);loadDemo();go('trades');
 }else{
  save('demo-reports',[{id:crypto.randomUUID(),offer_id:offer,reported:id,reason:data.text,resolved:false},...read('demo-reports',[])]);
  modal.close();toast('Meldung in der Demo gespeichert');
 }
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
 await sync();go('trades');
}
async function reviewQueue(){
 if(!moderator)throw Error('Keine Moderationsrechte.');
 const rows=demo?read('demo-reports',[]):await api('rest/v1/market_reports?select=id,reason,reported,offer_id,resolved&order=created.desc');
 const hidden=items.filter(i=>i.hidden);
 panel('Moderation',`<p>${demo?'Lokale Demo · ':''}${rows.filter(r=>!r.resolved).length} offene Meldungen</p>${rows.filter(r=>!r.resolved).map(r=>{
   const i=get(r.offer_id);
   return `<div class="deal stack"><h3>${esc(i?.title||memberName(r.reported))}</h3><p class="desc">${esc(r.reason)}</p>
    <div class="row wrap">${i?btn('show:'+i.id,'Ansehen','link'):btn('profile:'+r.reported,'Zum Profil','link')}
    ${i&&!i.hidden&&(!i.status||i.status==='available')?btn('moderate:'+i.id,'Ausblenden','danger'):''}
    ${btn('resolve:'+r.id,'Erledigt','secondary')}</div></div>`;
 }).join('')}<h2>Ausgeblendete Angebote</h2>${hidden.map(i=>`<div class="spread deal">${btn('show:'+i.id,esc(i.title),'link')+btn('moderate:'+i.id,'Freigeben','secondary')}</div>`).join('')||'<p>Keine ausgeblendeten Angebote</p>'}`,'account','Konto');
}
async function moderation(k,id){
 if(!moderator)return;
 if(k==='resolve'){
  if(demo)save('demo-reports',read('demo-reports',[]).map(r=>r.id===id?{...r,resolved:true}:r));
  else await api('rest/v1/market_reports?id=eq.'+id,'PATCH',{resolved:true});
 }else{
   const hide=!get(id).hidden;
   if(hide&&!confirm('Dieses Inserat ausblenden und offene Anfragen beenden?'))return;
   if(demo){
    save('offers',read('offers',examples).map(i=>i.id===id?{...i,hidden:hide}:i));
    if(hide)cancelLocalPending(id);
   }else await api('rest/v1/rpc/review_offer','POST',{listing:id,hide});
 }
 await sync();await reviewQueue();
}
function cancelLocalPending(id){
 save('demo-trades',read('demo-trades',[]).map(t=>[t.target,...t.chosen].includes(id)&&['pending','proposed'].includes(t.state)?{...t,state:'cancelled'}:t));
}
// Der QR-Code identifiziert die Anfrage. Jede Person bestätigt selbst in ihrer Sitzung.
function handoverCode(t,person){return ['Tauschrausch','1',t.id,person].join('|')}
async function pickup(id){
 const t=trades.find(t=>t.id===id&&t.state==='matched');
 if(!t)throw Error('Keine aktive Übergabe.');
 const other=t.owner===uid()?t.guest:t.owner;
 const code=await makeQR(handoverCode(t,uid()),{width:460,errorCorrectionLevel:'M',margin:4});
 const done=uid()===t.owner?t.owner_done:t.guest_done;
 popup(`<div class="stack"><h2>Übergabe</h2><p>${esc(get(t.target)?.title)} · mit ${esc(memberName(other))}</p>
 <img src="${code}" alt="Dein Übergabecode" class="qrcode">
 <p>Zeige deinen Code der anderen Person. Beide bestätigen erst nach der Übergabe.</p>
 ${done?'<p>Du hast bereits bestätigt.</p>':'<label class="field">QR-Code der anderen Person fotografieren oder laden<input type="file" accept="image/*" id="scan"></label><div id="checked"></div>'}</div>`);
 if(!done)$('#scan').onchange=async ev=>{
  const result=$('#checked');result.textContent='Prüfe Code …';
  try{
   const file=ev.target.files[0];if(!file)return;
   const img=await createImageBitmap(file);
   const cv=document.createElement('canvas'),ratio=Math.min(1,1500/Math.max(img.width,img.height));
   cv.width=img.width*ratio;cv.height=img.height*ratio;
   const c=cv.getContext('2d');c.drawImage(img,0,0,cv.width,cv.height);img.close();
   const found=scanQR(c.getImageData(0,0,cv.width,cv.height).data,cv.width,cv.height);
   if(found?.data!==handoverCode(t,other))throw Error();
   result.innerHTML=btn('exchange:'+id+':complete','Code passt · Übergabe bestätigen','primary');
  }catch{result.textContent='Kein passender Code. Prüfe Person und Anfrage und versuche es bei gutem Licht erneut.'}
 };
}
async function communityAction(k,id,b){
 if(k==='theme'){
   const skin=document.documentElement.dataset.skin==='dark'?'light':'dark';
   document.documentElement.dataset.skin=skin;localStorage.skin=skin;
   if($('.toolstrip'))$('.toolstrip').outerHTML=toolStrip();
   return;
 }
 if(k==='mapCity'){
    const on=b.getAttribute('aria-pressed')==='true';
    document.querySelectorAll('[data-action^="mapCity:"]').forEach(el=>el.setAttribute('aria-pressed',String(!on&&el.dataset.action==='mapCity:'+id)));
    document.querySelectorAll('[data-action^="mapCity:"]').forEach(el=>el.classList.toggle('selected',!on&&(el.dataset.action==='mapCity:'+id||el.classList.contains('chip')&&id.split(',').includes(el.dataset.action.split(':')[1]))));
    $('#inCity').innerHTML=cards(items.filter(i=>matchesSearch(i,{q,cat,filters})&&(on||id.split(',').includes(places[i.zip]?i.zip:'unknown'))),'Keine Angebote');
    return;
 }
 if(k==='recognise')return recognise(b);
 if(k==='applyAI')return useSuggestion();
 if(k==='flag')return feedbackForm(get(id).owner,null,id);
 if(k==='pickup')return pickup(id);
 if(k==='moderate'||k==='resolve')return moderation(k,id);
 if(k==='demoChooser'&&demo){
   popup('<div class="stack"><h2>Demoperson wechseln</h2><p>Probiere beide Seiten eines Tauschs aus. Lukas kann auch Meldungen prüfen.</p>'+demoPeople.map(n=>btn('demoMember:'+n,esc(memberName(n))+(uid()===n?' · aktiv':''),'secondary')).join('')+'</div>');
   return;
 }
 if(k==='demoMember'&&demo&&demoPeople.includes(id)){
   setSession({id,name:memberName(id)});pending='';await sync();reset();return;
 }
 if(k==='watch'){
  const rows=watches(),s={q:q.trim(),cat,filters:{...filters},id:crypto.randomUUID(),news:[]};
  if(rows.some(r=>watchLabel(s)===watchLabel(r)))return toast('Diese Suche ist schon gespeichert.');
  s.seen=hitIds(items,s);save(searchKey(),[s,...rows]);return searchPanel();
 }
 if(k==='deleteWatch'){save(searchKey(),watches().filter(s=>s.id!==id));return searchPanel()}
 if(k==='useWatch'){
    await sync();const rows=watches(),s=rows.find(r=>r.id===id);if(!s)return;
    q=s.q;cat=s.cat;filters=s.filters;s.news=[];save(searchKey(),rows);return go('market');
 }
 if(k==='matches'&&!uid()){pending='matches';return auth(false)}
 modal.close();page=k;active='';nav();window.scrollTo(0,0);
 if(k==='map')marketMap();
 if(k==='matches')matchList();
 if(k==='searches')searchPanel();
 if(k==='reviewQueue')await reviewQueue();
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
async function inspectImage(src){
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
 const sims=refs.map(r=>r.reduce((a,x,i)=>a+v[i]*x,0)/length/10000);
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
   const description=(gift?'Zu verschenken':'Zum Tauschen')+' · '+item.title+'. '+(place?'Abholung in '+place+'. ':'')+
   (!gift&&wish?'Ich suche im Gegenzug '+wish+'. ':'')+'Schreib mir bei Interesse, dann vereinbaren wir die Übergabe.';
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
