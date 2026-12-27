const $=s=>document.querySelector(s),main=$('main'),modal=$('dialog');
const paths={
swap:'M3 7h17l-4-4M21 17H4l4 4',
market:'M4 12v9h16v-9M2 9l2-6h16l2 6a3.33 3.33 0 0 1-6.67 0 3.33 3.33 0 0 1-6.66 0A3.33 3.33 0 0 1 2 9M9 21v-6h6v6',
chat:'M21.5 11.5a9.5 9.5 0 0 1-14 8.4L2 22l1.8-5A9.5 9.5 0 1 1 21.5 11.5Z',
heart:'M12 21 3.7 13C-2 7 5 0 10 4.5l2 2 2-2C19 0 26 7 20.3 13Z',
down:'m6 9 6 6 6-6',plus:'M12 4v16M4 12h16',x:'M6 6l12 12M6 18 18 6',
search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-2 6 6 6',
pin:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
gift:'M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8C0 9 6-5 12 8c6-13 12 1 0 0',
tech:'M3 4h18v13H3zM12 17v3M8 20h8',
shirt:'m8 3-6 3 2 6 3-1v10h10V11l3 1 2-6-6-3a4 4 0 0 1-8 0z',
home:'M5 11V6q0-2 2-2h10q2 0 2 2v5M2 12a2 2 0 0 1 4 0v3h12v-3a2 2 0 0 1 4 0v7H2zM5 19v2M19 19v2',
sport:'m6 18 12-12M3 13l8 8M13 3l8 8M2 17l5 5M17 2l5 5',
book:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
game:'M8 6h8q4 0 5 6l1 6q-1 4-6-2H8q-5 6-6 2l1-6q1-6 5-6M6 11h4M8 9v4M16 10h.1M18 12h.1',
filter:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
sort:'M7 21V3L3 7M17 3v18l4-4',user:'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 22a9 7 0 0 1 18 0',
eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
send:'m2 10 20-8-8 20-3-9zM11 13 22 2'};
const ic=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const btn=(a,t,c='',label='')=>`<button type="button" class="${c}" data-action="${esc(a)}" ${label?'aria-label="'+esc(label)+'"':''}>${t}</button>`;
const options=(list,value)=>list.map(x=>`<option ${x===value?'selected':''}>${esc(x)}</option>`).join('');
const cats=['Alle','Elektronik','Wohnen','Kleidung','Sport','Bücher','Spiele','Gratis'],icons=['all','tech','home','shirt','sport','book','game','gift'], qualities=['Wie neu','Sehr gut','Gut','Gebraucht'];
let page='market',q='',cat='Alle',order='Neueste',filters={},pending='',picture='',timer,active='';
const likeKey=()=>(demo?'likes-':'market-likes-')+(uid()||'guest');
const likes=()=>read(likeKey(),[]),get=id=>items.find(i=>i.id===id);
const avatar=()=>uid()==='Lukas'?'<img class="avatar" src="lukas.jpg" alt="Lukas">':`<span class="avatar">${esc(session.name[0].toUpperCase())}</span>`;
function toast(s){$('#toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3200)}
function popup(html){
 modal.innerHTML=btn('close',ic('x'),'close circle','Schliessen')+html+'<p class="error" role="alert"></p>';
 const listing=modal.querySelector('.listing');
 if(listing) modal.setAttribute('aria-labelledby','listing-title');
 else modal.removeAttribute('aria-labelledby');
 modal.setAttribute('closedby',listing?'any':'closerequest');
 if(!modal.open)modal.showModal();
 else modal.querySelector('.close').focus({preventScroll:true});
 modal.scrollTop=0;
}

// Older browsers deliver backdrop clicks to the dialog itself, including its padding.
if(!('closedBy' in modal)){
 let pressedOutside=false;
 function onBackdrop(e){
  if(e.target!==modal || modal.getAttribute('closedby')!=='any')return false;
  const box=modal.getBoundingClientRect();
  return e.clientX<box.left || e.clientX>=box.right || e.clientY<box.top || e.clientY>=box.bottom;
 }
 modal.addEventListener('pointerdown',e=>{pressedOutside=e.button===0 && onBackdrop(e)});
 modal.addEventListener('pointercancel',()=>{pressedOutside=false});
 modal.addEventListener('click',e=>{
  if(pressedOutside && onBackdrop(e))modal.close();
  pressedOutside=false;
 });
}

function nav(){
 const navBtn=(p,i,s)=>btn(p,ic(i)+s,page===p?'selected':'');
 const market=navBtn('market','market','Markt'),fav=navBtn('likes','heart','Merkliste'),chat=ic('chat')+'Chats'+(uid()==='Lukas'&&!read('seen',false)?'<span class="count">1</span>':'');
 $('header').innerHTML=`<div class="bar">${btn('reset','<span class="brand-mark"></span><span class="brand-word"></span>','logo','Tauschrausch')}<nav>${market+btn('chats',chat,page==='chats'?'selected':'')+fav}</nav><div class="actions row">${btn('new',ic('plus')+'Inserat erstellen','primary')}${uid()?btn('account',avatar()+ic('down'),'account','Konto'):btn('account','Anmelden','secondary')}</div>${btn('chats',chat,'mobile')}</div>`;
 $('#mobile').innerHTML=market+btn('new',ic('plus')+'Inserat','plus')+fav+navBtn('account','user','Konto')
}
const badge=i=>`<span class="badge ${i.gift?'gift':''}">${i.gift?ic('gift')+'Gratis':ic('swap')+'Tauschen'}</span>`;
const meta=i=>`<span class="meta">${ic('pin')}${esc(i.city)}<i></i>${esc(i.quality)}</span>`;
function cards(list,empty,action='reset',label='Zum Markt'){
 return list.map(i=>`<article class="card">${btn('show:'+i.id,`<span class="photo"><img src="${esc(i.photo)}" alt="">${badge(i)}</span><strong>${esc(i.title)}</strong>${meta(i)}`,'product')}${btn('like:'+i.id,ic('heart'),'circle heart '+(likes().includes(i.id)?'liked':''),'Merkliste für '+i.title+' ändern')}</article>`).join('')||`<div class="empty"><h3>${empty}</h3>${btn(action,label,'secondary')}</div>`
}
let renderedOffers;
function feed(){
 renderedOffers=items;
 const list=items.filter(i=>matchesSearch(i,{q,cat,filters,smart:smartQuery}));
 if(smartQuery&&order==='Neueste')list.sort((a,b)=>assist.covers(q,{title:b.title}).length-assist.covers(q,{title:a.title}).length);
 if(order==='Älteste')list.reverse();if(order==='Titel A–Z')list.sort((a,b)=>a.title.localeCompare(b.title,'de'));
 $('#results').innerHTML=!items.some(available)
   ? cards([],'Noch keine Inserate im Markt','new','Erstes Inserat erstellen')
   : cards(list,'Keine passenden Inserate','reset','Filter zurücksetzen');
 $('#heading').textContent=q.trim()||Object.values(filters).some(Boolean)?list.length+' Treffer':cat==='Alle'?'Für dich':cat
}
function market(){
 main.innerHTML=`<section class="hero"><img src="hero.jpg?v=olive1" alt=""><h1>Gute Dinge?<br><span>Zweite Runde.</span></h1><p>Tausche und verschenke Dinge in deiner Nähe. <span>Ganz ohne Geld.</span></p><form id="search" class="search row">${ic('search')}<input aria-label="Inserate suchen" type="search" placeholder="Inserate suchen" value="${esc(q)}"><button class="primary">Suchen</button></form></section>
 ${demo?'<div class="market-mode spread"><span>Lokale Demo · Nur auf diesem Gerät</span><a href="markt.html">Zum gemeinsamen Markt</a></div>':''}
 <div class="chips row"><div class="scroll">${cats.map((c,j)=>btn('cat:'+c,ic(icons[j])+c,'chip '+(cat===c?'on':''))).join('')}</div>${btn('filters',ic('filter')+'Filter','chip filter '+(Object.values(filters).some(Boolean)?'on':''),'Filter')}</div>
 ${assistMarket()}<div class="row wrap market-tools">${btn('searches','Suchaufträge','secondary')}${uid()?btn('matches','Tausch-Matches','secondary')+btn('trades','Tauschanfragen','secondary'):''}</div>
 <div class="section spread"><h2 id="heading"></h2><label class="sort">${ic('sort')}<select aria-label="Sortieren">${options(['Neueste','Älteste','Titel A–Z'],order)}</select>${ic('down')}</label></div><p class="error" id="market-error" role="alert"></p><div id="results" class="grid"></div>
 ${demo?'':'<div class="market-mode spread"><span>Gemeinsamer Markt</span><a href="markt.html?demo=1">Lokale Demo öffnen</a></div>'}`;
 $('.search input').oninput=e=>{smartQuery=false;q=e.target.value;feed()};$('.sort select').onchange=e=>{order=e.target.value;feed()};feed()
}

const select=(label,key,list,value,first='')=>`<label class="field">${label}<select name="${key}">${first?'<option value="">'+first+'</option>':''}${options(list,value)}</select></label>`;
const field=(label,key,value='',attrs='required maxlength="60"')=>`<label class="field">${label}<input name="${key}" value="${esc(value)}" ${attrs}></label>`;
const submit=t=>`<button type="submit" class="primary">${t}</button>`;
function filterBox(){
 popup(`<form class="stack" id="filters"><h2>Filter</h2>${select('Angebot','type',['Tauschen','Gratis'],filters.type,'Alle Angebote')}${select('Zustand','quality',qualities,filters.quality,'Jeder Zustand')}${select('Abholort','city',[...new Set(items.filter(available).map(i=>i.city))].sort(),filters.city,'Alle Orte')}<div class="pair">${btn('clear','Zurücksetzen','secondary')}${submit('Anwenden')}</div></form>`)
}
function loginHint(message){
 const hint=document.createElement('p');
 hint.className='note';
 hint.textContent=message;
 $('#login h2').after(hint);
}
function auth(reg){
 const pass=(key,title)=>`<label class="field">${title}<span><input name="${key}" type="password" required autocomplete="${reg?'new':'current'}-password">${btn('eye',ic('eye'),'','Passwort anzeigen oder verbergen')}</span></label>`;
 popup(`<form class="stack" id="${reg?'signup':'login'}"><h2>${reg?'Konto erstellen':'Anmelden'}</h2><img src="hero.jpg?v=olive1" class="authpic" alt="">${demo?'<p class="note">Lokale Demo auf diesem Gerät. Verwende zum Testen eine erfundene E-Mail und ein eigenes Testpasswort.</p>':''}${field('E-Mail','email','','type="email" autocomplete="email" required')}${reg?'<div class="pair">'+field('Anzeigename','nickname','','required maxlength="25"')+field('Alter','age','','type="number" min="1" max="120" required')+'</div>':''}${pass('password','Passwort')}${reg?'<small>Mindestens 10 Zeichen mit Gross- und Kleinbuchstaben und einer Zahl.</small>'+pass('repeat','Passwort bestätigen'):''}${submit(reg?'Konto erstellen':'Anmelden')}${reg?btn('login','Schon ein Konto? Anmelden','link'):btn('signup','Konto erstellen','link')}${demo?btn('demo','Als Lukas ausprobieren','secondary'):''}</form>`)
}
// Keep the original in focus and use its colours only in the unused space.
modal.addEventListener('load',({target:photo})=>{
 if(!photo.matches('.group-photo > img.detail'))return;
 const {naturalWidth:w,naturalHeight:h,parentElement:frame}=photo;
 if(!w||!h||frame.querySelector('.photo-backdrop'))return;
 frame.style.setProperty('--photo-ratio',w/h);
 photo.style.maxWidth=w*1.25+'px';
 photo.style.maxHeight=h*1.25+'px';
 const backdrop=photo.cloneNode();
 backdrop.removeAttribute('style');
 backdrop.className='photo-backdrop';
 backdrop.alt='';
 backdrop.draggable=false;
 frame.prepend(backdrop);
},true);

function sellerOffers(item,origin,restore){
 const others=items.filter(o=>o.owner===item.owner&&o.id!==item.id&&available(o));
 const count=others.length;
 const label=count===1?'1 weiteres Inserat':count+' weitere Inserate';
 const seller=`<span class="avatar" aria-hidden="true">${esc(item.author?.charAt(0).toUpperCase())}</span>
   <span><strong>${esc(item.author)}</strong><small>${count?label:'Keine weiteren Inserate'}</small></span>`;
 if(!count)return `<div class="seller listing-contact">${seller}</div>`;
 const rows=others.map(o=>btn('related:'+o.id+':'+(origin||item.id),
   `<img src="${esc(o.photo)}" alt="" loading="lazy">
    <span><strong>${esc(o.title)}</strong><small>${o.gift?'Gratis':'Tauschen'} · ${esc(o.city)}</small></span>${ic('down')}`,
   'seller-item')).join('');
 return `<details class="listing-contact seller-offers" ${restore?'open':''}>
   <summary class="seller">${seller}${ic('down')}</summary>
   <div class="seller-items">${rows}</div>
 </details>`;
}
function detail(i,origin='',restore=false){
 if(!i)return toast('Dieses Inserat ist nicht mehr verfügbar.');
 const own=i.owner===uid();
 const saved=likes().includes(i.id);
 const locationText=[i.zip,i.city].filter(Boolean).join(' ');
 popup(`<div class="listing">
   <div class="listing-media">
     <div class="gallery">${pictures(i).map((photo,n)=>`<div class="group-photo"><img class="detail" src="${esc(photo)}" alt="${esc(i.title)} · Foto ${n+1}"></div>`).join('')}</div>
     ${pictures(i).length>1?'<div class="pics" aria-label="Weitere Fotos">'+pictures(i).map((photo,n)=>btn('groupPhoto:'+n,'<img src="'+esc(photo)+'" alt="Foto '+(n+1)+'">')).join('')+'</div>':''}
     <button type="button" class="circle detail-like ${saved?'liked':''}" data-action="like:${esc(i.id)}" aria-label="Merken" aria-pressed="${saved}">${ic('heart')}</button>
   </div>
   <div class="listing-info">
     ${origin?btn('return-offer:'+origin,'‹ Zurück zum Inserat','back listing-back'):''}
     <div class="listing-type">${badge(i)}<span>${esc(i.category)}</span></div>
     <div>
       <h2 id="listing-title">${esc(i.title)}</h2>
       ${meta({...i,city:locationText})}
     </div>
     ${i.description?'<p class="desc">'+esc(i.description)+'</p>':''}
     ${i.wish&&!i.gift?'<p>Gesucht · '+esc(i.wish)+'</p>':''}
     ${assistDetail(i.id)}
     ${sellerOffers(i,origin,restore)}
     <div class="listing-actions">${!available(i)?'<p class="note">Dieses Inserat ist nicht mehr verfügbar.</p>':own?btn('edit:'+i.id,'Bearbeiten','secondary')+btn('delete:'+i.id,'Löschen','danger'):requestButton(i)+btn('talk:'+i.id,ic('chat')+'Nachricht senden','secondary')}</div>
   </div>
 </div>`);
 if(restore)modal.querySelector('.seller-offers summary')?.focus();
}
function panel(title,content,back='market',label='Markt'){
 main.innerHTML=`<section class="panel stack">${btn(back,'‹ '+label,'back')}<h1>${esc(title)}</h1>${content}<p class="error" role="alert"></p></section>`
}
function editor(i={}){
 picture=i.photo||'';
 panel(i.id?'Inserat bearbeiten':'Inserat erstellen',`<form id="editor" class="stack" data-id="${i.id||''}"><label class="upload"><input aria-label="Foto auswählen" type="file" accept="image/*" ${picture?'':'required'}><span>${picture?'Foto ändern':'+ Foto auswählen'}</span></label>
 <label class="field">Stichworte für den Vorschlag<input id="assistKeywords" maxlength="160" placeholder="z. B. 24 Liter, mit Regenschutz"></label>
 <div class="row wrap">${btn('recognise','Titel und Beschreibung vorschlagen','secondary').replace('data-action=', 'id="recognise" data-action=')}${btn('photoCheck','Fotos prüfen','secondary')}${btn('conditionHelp','Zustand und Reparatur','secondary')}</div>
 <div id="suggestion" aria-live="polite"></div><div id="assistEditorResult" aria-live="polite"></div>
 ${field('Titel','title',i.title)}<label class="field">Beschreibung<textarea name="description" rows="3" required maxlength="1500" placeholder="Was sollte man über den Artikel wissen?">${esc(i.description)}</textarea></label>
 ${select('Angebot','type',['Tauschen','Gratis'],i.gift?'Gratis':'Tauschen')}<div class="pair">${select('Kategorie','category',cats.slice(1,-1).concat('Sonstiges'),i.category)}${select('Zustand','quality',qualities,i.quality)}</div>
 <div id="wish">${field('Tauschwunsch','wish',i.wish,'maxlength="90" placeholder="z. B. Brettspiel"')}</div>
 <h3>Abholort</h3><div class="pair">${field('PLZ','zip',i.zip,'required inputmode="numeric" pattern="[0-9]{4}" maxlength="4"')}${field('Ort','city',i.city)}</div>
 ${field('Strasse und Hausnummer','street',read('address-'+uid()+'-'+i.id,''),'placeholder="Optional · nur auf diesem Gerät" maxlength="120"')}${demo?'':'<p class="note">Foto, Anzeigename, PLZ, Ort und Beschreibung sind öffentlich sichtbar. Deine Strasse bleibt auf diesem Gerät.</p>'}${submit(i.id?'Änderungen speichern':'Veröffentlichen')}</form>`);
 setupGallery(i);
 const type=$('#editor [name=type]');
 const wish=$('#wish input');
 type.onchange=()=>{wish.disabled=type.value==='Gratis';$('#wish').hidden=wish.disabled};
 type.onchange();
}

function account(){
 const mine=items.filter(i=>available(i)&&i.owner===uid());
 panel('Konto',`<div class="spread profile"><div class="row">${avatar()}<div><h3>${esc(session.name)}</h3><small>${esc(mine[0]?.city||'')} · ${mine.length} Inserat${mine.length===1?'':'e'}</small></div></div>${btn('logout','Abmelden','secondary')}</div>${demo?'<p class="note">Lokale Demo · Inserate, Konten und Chats bleiben in diesem Browser.</p>':''}<div class="row wrap market-tools">${btn('chain','Tauschketten','secondary')}${btn('reportRecap','Jahresrückblick','secondary')}${btn('trades','Tauschanfragen','secondary')}${reviewer?btn('groupReview','Moderationshinweise','secondary'):''}</div><div class="spread"><h2>Meine Inserate</h2>${btn('new',ic('plus')+'Inserat','primary')}</div><div class="grid">${cards(mine,'Noch keine Inserate','new','Inserat erstellen')}</div>`)
}
const threadRow=(i,a,name,sub)=>btn(a,`${i.photo?'<img src="'+esc(i.photo)+'" alt="">':''}<span><strong>${esc(name)}</strong><small>${esc(i.title)}${i.status==='removed'?' · Entfernt':''}</small><small class="note">${esc(sub)}</small></span>`,'row thread');
function chats(){
 const rows=new Map();
 for(const m of messages){
 const i=chatItem(m.item);if(!i||![i.owner,m.guest].includes(uid()))continue;
 const key='talk:'+i.id+':'+m.guest;rows.delete(key);rows.set(key,threadRow(i,key,i.owner===uid()?m.nickname:i.author,m.body))
 }
 panel('Chats','<div class="stack threads">'+([...rows.values()].reverse().join('')||'<p>Öffne ein Inserat und wähle „Nachricht senden“, um einen Chat zu starten.</p>')+'</div>')
}
function renderMessages(id,guest){
 const box=$('.messages');
 const log=messages.filter(m=>m.item===id&&m.guest===guest);
 const item=chatItem(id);
 const html=log.map(m=>`<div class="bubble desc ${m.sender===uid()?'mine':''}">${esc(m.body)}</div>`).join('')||`<p class="note">${item?.gift?'Frag nach einem Abholtermin.':'Frag nach einem Tausch oder schlage einen Gegenstand vor.'}</p>`;
 if(box.innerHTML===html)return;
 const atBottom=!box.childElementCount||box.scrollHeight-box.clientHeight-box.scrollTop<40;
 box.innerHTML=html;
 if(atBottom)box.scrollTop=box.scrollHeight;
}
function talk(id,guest=uid()){
 const i=chatItem(id);if(!i)return go('chats');
 const log=messages.filter(m=>m.item===id&&m.guest===guest);
 const name=i.owner===uid()?log[0]?.nickname:i.author;
 if(id==='0'&&uid()==='Lukas'){save('seen',true);nav()}
 active='talk:'+id+':'+guest;
 const archived=i.status==='removed';
 const subject=archived?`<p class="note">${esc(i.title)} · Inserat entfernt. Der Verlauf bleibt lesbar.</p>`:threadRow(i,'show:'+id,i.author,i.city);
 const composer=archived?'':`<form id="message" class="row"><input name="body" required maxlength="1500" aria-label="Nachricht" placeholder="Nachricht schreiben"><button class="primary" aria-label="Senden">${ic('send')}</button></form>`;
 panel(name,subject+'<div class="messages" aria-live="polite"></div>'+composer+(demo?'<small class="note">Demo-Chat · Nachrichten bleiben auf diesem Gerät.</small>':''),'chats','Chats');
 renderMessages(id,guest);
}

let startup=0;
function go(a){
 const [k,id,guest]=a.split(':');modal.close();active='';
 if(['account','new','chats','talk','edit','trades','matches'].includes(k)&&!uid()){pending=a;auth(false);return}
 ++startup;
 page=k==='talk'?'chats':k;nav();
 switch(k){
 case 'market':market();break;
 case 'likes':main.innerHTML='<h1 class="section">Merkliste</h1><div class="grid">'+cards(items.filter(i=>available(i)&&likes().includes(i.id)),'Noch nichts gemerkt')+'</div>';break;
 case 'account':account();break;
 case 'show':detail(get(id));break;
 case 'matches':matchList();break;
 case 'edit':case 'new':if(id&&get(id)?.owner!==uid())return go('market');editor(get(id));break;
 case 'chats':chats();break;
 case 'talk':talk(id,guest);break;
 }
 window.scrollTo(0,0)
}
function reset(){smartQuery=false;cat='Alle';q='';filters={};order='Neueste';go('market')}
function error(e){const el=$(modal.open?'dialog .error':'main .error');const msg=e.name==='QuotaExceededError'?'Speicher voll. Lösche ein altes Inserat oder wähle ein kleineres Bild.':e.message;if(el)el.textContent=msg;else toast(msg)}
async function navigate(a){
 go(a);
 if(!uid()||modal.open)return;
 if(page==='chats')await refreshChat();
 if(page==='account'){
  const user=uid();
  const allowed=demo?user==='Lukas':Boolean((await api('rest/v1/market_moderators?select=member').catch(()=>[])).length);
  if(uid()===user&&page==='account'&&reviewer!==allowed){reviewer=allowed;account()}
 }
}
async function signed(){
 const destination=pending||'account';
 pending='';
 try{await syncOffers()}
 catch(err){go('market');error(err);return}
 await navigate(destination);
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 const a=b.dataset.action,[k,id]=a.split(':'),i=get(id);
 try{switch(k){
 case 'retry':await start();break;
 case 'recognise':await recognise(b);break;
 case 'applyAI':useSuggestion();break;
 case 'groupPhoto':modal.querySelector('.gallery')?.children[Number(id)]?.scrollIntoView({block:'nearest',inline:'start'});break;
 case 'natural':case 'similarPhoto':case 'offerQuestion':case 'translateOffer':case 'photoCheck':
 case 'conditionHelp':case 'chain':case 'chainDraft':case 'conflictHelp':case 'suggestBundle':
   await assistAction(k,id,b);break;
 case 'reportRecap':await syncGroupTrades();await assistAction(k,id,b);break;
 case 'trades':await showGroupTrades();break;
 case 'groupCounter':showGroupCounter(id);break;
 case 'groupReview':await groupReview();break;
 case 'searches':modal.close();page='searches';searchPanel();break;
 case 'watch':{
   const entries=watches(),s={id:crypto.randomUUID(),q,cat,filters:{...filters},smart:smartQuery,news:[]};
   if(entries.length>=30)throw Error('Entferne zuerst einen alten Suchauftrag.');
   if(entries.some(r=>watchLabel(r)===watchLabel(s)))return toast('Diese Suche ist bereits gespeichert.');
   s.seen=hitIds(items,s);save(searchKey(),[s,...entries]);searchPanel();break;
 }
 case 'deleteWatch':save(searchKey(),watches().filter(t=>t.id!==id));searchPanel();break;
 case 'useWatch':{
   const rows=watches(),s=rows.find(r=>r.id===id);if(!s)break;
   q=s.q;cat=s.cat;filters=s.filters;smartQuery=!!s.smart;s.news=[];save(searchKey(),rows);go('market');break;
 }
 case 'ask':
   if(!uid()){pending='show:'+id;return auth(false)}
   b.disabled=true;
   try{await exchange('request',id)}finally{b.disabled=false}
   break;
 case 'exchange':{
   const step=a.split(':')[2];
   if(step==='complete'&&!confirm('Habt ihr die Artikel bereits übergeben?'))break;
   b.disabled=true;
   try{await exchange(step,id)}finally{b.disabled=false}
   break;
 }
 case 'close':modal.close();break;
 case 'show':detail(i);break;
 case 'related':{
   const origin=a.split(':')[2];
   detail(i,id===origin?'':origin);
   break;
 }
 case 'return-offer':detail(i,'',true);break;
 case 'reset':reset();refreshMarket();break;
 case 'cat':cat=id;if(cat==='Gratis')filters.type='';$('.scroll .on')?.classList.remove('on');b.classList.add('on');feed();break;
 case 'filters':filterBox();break;
 case 'clear':filters={};modal.close();market();break;
 case 'like':{
 const l=likes(),on=!l.includes(id);save(likeKey(),on?[...l,id]:l.filter(v=>v!==id));
 document.querySelectorAll('[data-action="like:'+id+'"]').forEach(el=>{
   el.classList.toggle('liked',on);
   if(el.hasAttribute('aria-pressed'))el.setAttribute('aria-pressed',String(on));
 });
 if(page==='likes'&&!on)main.querySelector('.grid').innerHTML=cards(items.filter(n=>available(n)&&likes().includes(n.id)),'Noch nichts gemerkt');break}
 case 'delete':popup(`<div class="stack"><h2>Inserat entfernen?</h2><p class="desc">«${esc(i.title)}» verschwindet aus dem Markt. Bestehende Chats bleiben lesbar.</p><div class="pair">${btn('show:'+id,'Abbrechen','secondary')}${btn('remove:'+id,'Entfernen','danger')}</div></div>`);break;
 case 'remove':
   if(i?.owner!==uid())break;
   b.disabled=true;
   try{
     await changeItem(i,'DELETE');
     save('address-'+i.owner+'-'+id,null);
     go('account');toast('Inserat entfernt');
   }finally{b.disabled=false}
   break;
 case 'logout':
   try{await logout()}finally{pending='';items=[];trades=[];reviewer=false;await start()}
   toast('Du bist abgemeldet');break;
 case 'signup':case 'login':auth(k==='signup');break;
 case 'demo':if(!demo)return;setSession({id:'Lukas',name:'Lukas'});await signed();break;
 case 'eye':{const input=b.previousElementSibling;input.type=input.type==='password'?'text':'password';break}
 case 'market':go('market');await refreshMarket();break;
 default:await navigate(a)
 }}catch(err){error(err)}
});
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),submitter=e.submitter;if(submitter)submitter.disabled=true;
 if(f.dataset.busy){if(submitter)submitter.disabled=false;return}
 try{switch(f.id){
 case 'assistSearch':case 'assistQuestion':case 'assistConflict':case 'assistTranslate':case 'assistPhoto':
   await assistSubmit(f);break;
 case 'counter':{
   const selection=new FormData(f).getAll('selection');
   if(!selection.length)throw Error('Wähle mindestens einen Gegenartikel.');
   await exchange('propose',f.dataset.id,selection);break;
 }
 case 'search':feed();$('#heading').scrollIntoView({behavior:'smooth',block:'nearest'});break;
 case 'filters':filters=d;if(cat==='Gratis'&&d.type==='Tauschen')cat='Alle';modal.close();market();break;
 case 'login':case 'signup':if(f.id==='signup'&&d.password!==d.repeat)throw Error('Die Passwörter stimmen nicht überein.');if(await login(d,f.id==='signup')===false){
   auth(false);
   $('#login [name=email]').value=d.email;
   loginHint('Bitte bestätige deine E-Mail-Adresse im Postfach und melde dich danach an.');
   break;
 }
 await signed();break;
 case 'editor':{
 if(!uid())throw Error('Bitte melde dich erneut an.');
 if(!picture||!d.title.trim()||!d.description.trim()||!d.city.trim())throw Error('Bitte ergänze Foto, Titel, Beschreibung und Ort.');
 const id=f.dataset.id||crypto.randomUUID(),{type,street,...rest}=d;
 const saveButton=submitter||f.querySelector('button[type=submit]'),label=saveButton.textContent;
 f.dataset.busy='true';
 saveButton.textContent='Wird gespeichert …';
 $('.error').textContent='';
 try{
   await changeItem({...rest,id,photo:picture,album:gallery.slice(),gift:type==='Gratis',owner:uid(),author:session.name},f.dataset.id?'PATCH':'POST');
 }finally{delete f.dataset.busy;saveButton.textContent=label}
 save('address-'+uid()+'-'+id,street);reset();toast(f.dataset.id?'Änderungen gespeichert':'Inserat veröffentlicht');break}
 case 'message':{
 if(!d.body.trim())return;const [,item,guest]=active.split(':'),nickname=guest===uid()?session.name:messages.find(m=>m.item===item&&m.guest===guest).nickname;
 await send({item,guest,nickname,sender:uid(),body:d.body.trim()});
 if(f.isConnected&&active==='talk:'+item+':'+guest){
   const input=f.elements.body;
   if(input.value===d.body)input.value='';
   renderMessages(item,guest);
   $('.messages').scrollTop=$('.messages').scrollHeight;
   input.focus();
 }
 break}
 }}catch(err){error(err)}finally{if(submitter)submitter.disabled=false}
});
async function refreshChat(){
 if(page!=='chats'||modal.open||document.hidden)return;
 const current=active;
 const previous=messages;
 try{await syncMessages()}
 catch(err){
   if(page==='chats'&&current===active&&!modal.open){
     const warning=$('main .error');
     if(warning){
       warning.textContent='Chats konnten nicht geladen werden. '+err.message;
       warning.dataset.sync='true';
     }
   }
   return;
 }
 if(!uid()&&page==='chats'){go('market');return}
 if(page!=='chats'||modal.open||current!==active)return;
 const warning=$('main [data-sync]');
 if(warning){warning.textContent='';delete warning.dataset.sync}
 if(!active){
   if(JSON.stringify(previous)!==JSON.stringify(messages))chats();
   return;
 }
 const [,item,guest]=active.split(':');
 const listing=chatItem(item);
 if(!listing)return go('chats');
 if(listing.status==='removed'&&$('#message'))return talk(item,guest);
 // Die Eingabe mitsamt Entwurf und Cursor bleibt beim Nachladen bestehen.
 renderMessages(item,guest);
}
async function start(){
 const version=++startup;
 page='market';active='';
 nav();
 main.innerHTML='<div class="empty" role="status">Inserate werden geladen …</div>';
 try{
   if(!await syncOffers()||version!==startup)return;
   if(modal.open){nav();market();return}
   go('market');
 }catch(e){
   if(version!==startup)return;
   nav();
   main.innerHTML='<div class="empty"><h2>Der Markt ist gerade nicht erreichbar</h2><p class="error" role="alert"></p>'+btn('retry','Erneut versuchen','primary')+'<a href="markt.html?demo=1">Lokale Demo öffnen</a></div>';
   $('main .error').textContent=e.message;
 }
 if(!demo&&location.hash){
   const result=new URLSearchParams(location.hash.slice(1));
   if(result.has('access_token')||result.has('error')||result.has('confirmation')){
     history.replaceState(null,'',location.pathname+location.search);
     auth(false);
     loginHint(result.has('error')?'Der Bestätigungslink ist abgelaufen oder ungültig.':'E-Mail bestätigt. Du kannst dich jetzt anmelden.');
   }
 }
}
window.addEventListener('storage',e=>{
 if(e.key!==sessionKey)return;
 const before=uid();
 temporary.delete(sessionKey);
 session=readSession();
 if(before!==uid()){items=[];messages=[];modal.close();pending='';active='';start()}
});

let refreshingMarket=false;
async function refreshMarket(){
 if(demo||refreshingMarket||page!=='market'||modal.open||document.hidden||!$('#results'))return;
 refreshingMarket=true;
 const user=uid();
 try{
   if(!await syncOffers()||page!=='market'||modal.open||!$('#results'))return;
   $('#market-error').textContent='';
   if(user!==uid())nav();
   if(JSON.stringify(renderedOffers)!==JSON.stringify(items)){feed();checkAlerts(items)}
 }catch{
   if($('#market-error'))$('#market-error').textContent='Der Markt konnte nicht aktualisiert werden. Du siehst den letzten Stand.';
 }finally{refreshingMarket=false}
}
document.addEventListener('visibilitychange',refreshMarket);
setInterval(refreshMarket,30000);
start();
setInterval(()=>refreshChat().catch(error),8000);
