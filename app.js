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
const likes=()=>read('likes-'+(uid()||'guest'),[]),get=id=>items.find(i=>i.id===id);
const avatar=()=>demo&&uid()==='Lukas'&&!profile(uid())?.avatar?'<img class="avatar" src="lukas.jpg" alt="Lukas">':portrait(uid());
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
 const market=navBtn('market','market','Markt'),fav=navBtn('likes','heart','Merkliste'),chat=ic('chat')+'Chats'+countBadge(unreadChats())+(uid()==='Lukas'&&!read('seen',false)?'<span class="count">1</span>':'');
 const requests = btn('trades',ic('swap')+'Anfragen'+countBadge(requestCount()),page==='trades'?'selected':'');
 $('header').innerHTML=`<div class="bar">${btn('reset','<span class="brand-mark"></span><span class="brand-word"></span>','logo','Tauschrausch')}<nav>${market+requests+btn('chats',chat,page==='chats'?'selected':'')+fav}</nav><div class="actions row">${btn('new',ic('plus')+'Inserat erstellen','primary')}${uid()?btn('account',avatar()+ic('down'),'account','Konto'):btn('account','Anmelden','secondary')}</div>${btn('chats',chat,'mobile')}</div>`;
 $('#mobile').innerHTML=market+requests+btn('new',ic('plus')+'Inserat','plus')+fav+navBtn('account','user','Konto')
}
const badge=i=>i.hidden?'<span class="badge">Ausgeblendet</span>':i.status && i.status!=='available'?'<span class="badge">'+statuses[i.status]+'</span>':`<span class="badge ${i.gift?'gift':''}">${i.gift?ic('gift')+'Gratis':ic('swap')+'Tauschen'}</span>`;
const meta=i=>`<span class="meta">${ic('pin')}${esc(i.city)}<i></i>${esc(i.quality)}${filters.radius && isFinite(distance(filters.origin,i.zip))?' · '+Math.round(distance(filters.origin,i.zip))+' km':''}</span>`;
function cards(list,empty,action='reset',label='Zum Markt'){
 return list.map(i=>`<article class="card">${btn('show:'+i.id,`<span class="photo"><img src="${esc(i.photo)}" alt="">${badge(i)}</span><strong>${esc(i.title)}</strong>${meta(i)}`,'product')}${btn('like:'+i.id,ic('heart'),'circle heart '+(likes().includes(i.id)?'liked':''),'Merkliste für '+i.title+' ändern')}</article>`).join('')||`<div class="empty"><h3>${empty}</h3>${btn(action,label,'secondary')}</div>`
}
function feed(){
 const list=items.filter(i=>matchesSearch(i,{q,cat,filters}));
 if(order==='Älteste')list.reverse();if(order==='Titel A–Z')list.sort((a,b)=>a.title.localeCompare(b.title,'de'));
 $('#results').innerHTML = !items.length
   ? cards([], 'Noch keine Inserate', 'new', 'Erstes Inserat erstellen')
   : cards(list, 'Keine passenden Inserate', 'reset', 'Filter zurücksetzen');
 $('#heading').textContent=q.trim()||Object.values(filters).some(Boolean)?list.length+' Treffer':cat==='Alle'?'Für dich':cat
}
function market(){
 main.innerHTML=`<section class="hero"><img src="hero.jpg?v=olive1" alt=""><h1>Gute Dinge?<br><span>Zweite Runde.</span></h1><p>Tausche und verschenke Dinge in deiner Nähe. <span>Ganz ohne Geld.</span></p><form id="search" class="search row">${ic('search')}<input aria-label="Inserate suchen" type="search" placeholder="Inserate suchen" value="${esc(q)}"><button class="primary">Suchen</button></form></section>
 <div class="chips row"><div class="scroll">${cats.map((c,j)=>btn('cat:'+c,ic(icons[j])+c,'chip '+(cat===c?'on':''))).join('')}</div>${btn('filters',ic('filter')+'Filter','chip filter '+(Object.values(filters).some(Boolean)?'on':''),'Filter')}</div>
 ${toolStrip()}<div class="section spread"><h2 id="heading"></h2><label class="sort">${ic('sort')}<select aria-label="Sortieren">${options(['Neueste','Älteste','Titel A–Z'],order)}</select>${ic('down')}</label></div><div id="results" class="grid"></div>`;
 $('.search input').oninput=e=>{q=e.target.value;feed()};$('.sort select').onchange=e=>{order=e.target.value;feed()};feed()
}

const select=(label,key,list,value,first='')=>`<label class="field">${label}<select name="${key}">${first?'<option value="">'+first+'</option>':''}${options(list,value)}</select></label>`;
const field=(label,key,value='',attrs='required maxlength="60"')=>`<label class="field">${label}<input name="${key}" value="${esc(value)}" ${attrs}></label>`;
const submit=t=>`<button class="primary">${t}</button>`;
function filterBox(){
 popup(`<form class="stack" id="filters"><h2>Filter</h2>${select('Angebot','type',['Tauschen','Gratis'],filters.type,'Alle Angebote')}${select('Zustand','quality',qualities,filters.quality,'Jeder Zustand')}${select('Abholort','city',[...new Set(items.map(i=>i.city))].sort(),filters.city,'Alle Orte')}
 <div class="pair">${field('Deine PLZ','origin',filters.origin,'inputmode="numeric" maxlength="4" pattern="[0-9]{4}"')}
 ${select('Umkreis in km','radius',['5','10','25','50','100'],filters.radius,'Beliebig')}</div><div class="pair">${btn('clear','Zurücksetzen','secondary')}${submit('Anwenden')}</div></form>`)
}
function auth(reg){
 const pass=(key,title)=>`<label class="field">${title}<span><input name="${key}" type="password" required autocomplete="${reg?'new':'current'}-password">${btn('eye',ic('eye'),'','Passwort anzeigen oder verbergen')}</span></label>`;
 popup(`<form class="stack" id="${reg?'signup':'login'}"><h2>${reg?'Konto erstellen':'Anmelden'}</h2><img src="hero.jpg?v=olive1" class="authpic" alt="">${demo?'<p class="note">Lokale Demo auf diesem Gerät. Verwende zum Testen eine erfundene E-Mail und ein eigenes Testpasswort.</p>':''}${field('E-Mail','email','','type="email" autocomplete="email" required')}${reg?'<div class="pair">'+field('Anzeigename','nickname','','required maxlength="25"')+field('Alter','age','','type="number" min="1" max="120" required')+'</div>':''}${pass('password','Passwort')}${reg?'<small>Mindestens 10 Zeichen mit Gross- und Kleinbuchstaben und einer Zahl.</small>'+pass('repeat','Passwort bestätigen'):''}${submit(reg?'Konto erstellen':'Anmelden')}${reg?btn('login','Schon ein Konto? Anmelden','link'):btn('signup','Konto erstellen','link')}${!demo&&!reg?btn('forgot','Passwort vergessen?','link'):''}${demo?btn('demo','Als Lukas ausprobieren','secondary'):''}</form>`)
}
// Keep the original in focus and use its colours only in the unused space.
modal.addEventListener('load',({target:photo})=>{
 if(!photo.matches('.listing-frame > img.detail'))return;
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

function detail(i){
 if(!i)return toast('Dieses Inserat ist nicht mehr verfügbar.');
 const own=i.owner===uid();
 showDetail(i,own);
}
function panel(title,content,back='market',label='Markt'){
 main.innerHTML=`<section class="panel stack">${btn(back,'‹ '+label,'back')}<h1>${esc(title)}</h1>${content}<p class="error" role="alert"></p></section>`
}
function editor(i={}){
 picture=i.photo||'';
 panel(i.id?'Inserat bearbeiten':'Inserat erstellen',`<form id="editor" class="stack" data-id="${i.id||''}"><label class="upload"><input aria-label="Foto auswählen" type="file" accept="image/*" ${picture?'':'required'}><span>${picture?'Foto ändern':'+ Foto auswählen'}</span></label>
 <button type="button" id="recognise" class="secondary" data-action="recognise">✧ Foto mit KI erkennen</button><div id="suggestion" aria-live="polite"></div>
 ${field('Titel','title',i.title)}<label class="field">Beschreibung<textarea name="description" rows="3" required maxlength="1500" placeholder="Was sollte man über den Artikel wissen?">${esc(i.description)}</textarea></label>
 ${select('Angebot','type',['Tauschen','Gratis'],i.gift?'Gratis':'Tauschen')}<div class="pair">${select('Kategorie','category',cats.slice(1,-1).concat('Sonstiges'),i.category)}${select('Zustand','quality',qualities,i.quality)}</div>
 <div id="wish">${field('Tauschwunsch','wish',i.wish,'maxlength="90" placeholder="Optional, z. B. Brettspiel oder Bücher"')}</div>
 <h3>Abholort</h3><div class="pair">${field('PLZ','zip',i.zip,'required inputmode="numeric" pattern="[0-9]{4}" maxlength="4"')}${field('Ort','city',i.city)}</div>
 ${field('Strasse und Hausnummer','street',read('address-'+uid()+'-'+i.id,''),'placeholder="Optional · nur auf diesem Gerät" maxlength="120"')}${submit(i.id?'Änderungen speichern':'Veröffentlichen')}</form>`);
 setupGallery(i);
 const type=$('#editor [name=type]');
 type.onchange=()=>{ $('#wish').hidden=type.value==='Gratis';$('#wish input').disabled=$('#wish').hidden };
 type.onchange();
}
function account(){
 const mine=items.filter(i=>i.owner===uid());
 panel('Konto',`<div class="spread profile"><div class="row">${avatar()}<div><h3>${esc(memberName(uid()))}</h3><small>${esc(mine[0]?.city||'')} · ${mine.length} Inserat${mine.length===1?'':'e'}</small></div></div>${btn('logout','Abmelden','secondary')}</div>${demo?'<p class="note">Lokale Demo · Inserate, Konten und Chats bleiben in diesem Browser.</p>':''}${dashboard(mine)}<div class="spread"><h2>Meine Inserate</h2>${btn('new',ic('plus')+'Inserat','primary')}</div><div class="grid">${cards(mine,'Noch keine Inserate','new','Inserat erstellen')}</div>`)
}
const threadRow=(i,a,name,sub)=>btn(a,`<img src="${esc(i.photo)}" alt=""><span><strong>${esc(name)}</strong><small>${esc(i.title)}</small><small class="note">${esc(sub)}</small></span>`,'row thread');
function chats(){
 const rows=new Map();
 for(const m of messages){
 const i=get(m.item);if(!i||![i.owner,m.guest].includes(uid()))continue;
 const key='talk:'+i.id+':'+m.guest;rows.delete(key);rows.set(key,threadRow(i,key,i.owner===uid()?m.nickname:i.author,m.body))
 }
 panel('Chats','<div class="stack threads">'+([...rows.values()].reverse().join('')||'<p>Öffne ein Inserat und wähle „Nachricht senden“, um einen Chat zu starten.</p>')+'</div>')
}
function talk(id,guest=uid()){
 const i=get(id);if(!i)return go('chats');
 const log=messages.filter(m=>m.item===id&&m.guest===guest);
 const partner=i.owner===uid()?guest:i.owner;
 const name=i.owner===uid()?profile(guest)?.name||log[0]?.nickname||memberName(guest):i.author;
 if(log.length){
   save('seen-'+uid()+'-'+id+'-'+guest,log.at(-1).created);
   nav();
 }
 if(id==='0'&&uid()==='Lukas'){save('seen',true);nav()}
 active='talk:'+id+':'+guest;
 const memberLink=btn('profile:'+partner,'Profil ansehen','link');
 const match=trades.find(t=>t.target===id && t.guest===guest && t.state==='matched');
 const agreed=match?'<div class="note">Reserviert: '+esc([i.title,...match.chosen.map(key=>get(key)?.title)].join(', '))+'. Wählt einen öffentlichen Treffpunkt.</div>':'';
 panel(name,memberLink+agreed+threadRow(i,'show:'+id,i.author,i.city)+`<div class="messages" aria-live="polite">${log.map(m=>`<div class="bubble desc ${m.sender===uid()?'mine':''}">${esc(m.body)}</div>`).join('')||'<p class="note">'+(i.gift?'Frag nach einem Abholtermin.':'Frag nach einem Tausch oder schlage einen Gegenstand vor.')+'</p>'}</div><form id="message" class="row"><input name="body" required maxlength="1500" aria-label="Nachricht" placeholder="Nachricht schreiben"><button class="primary" aria-label="Senden">${ic('send')}</button></form>${demo?'<small class="note">Demo-Chat · Nachrichten bleiben auf diesem Gerät.</small>':''}`,'chats','Chats');
 $('.messages').scrollTop=$('.messages').scrollHeight
}

function go(a){
 const [k,id,guest]=a.split(':');modal.close();active='';
 if(['account','new','chats','talk','edit','trades','ask'].includes(k)&&!uid()){pending=a;auth(false);return}
 page=k==='talk'?'chats':k;nav();
 switch(k){
 case 'market':market();break;
 case 'likes':main.innerHTML='<h1 class="section">Merkliste</h1><div class="grid">'+cards(items.filter(i=>likes().includes(i.id)),'Noch nichts gemerkt')+'</div>';break;
 case 'account':account();break;
 case 'matches':matchList();break;
 case 'trades':showTrades();break;
 case 'profile':showProfile(id,guest);break;
 case 'ask':detail(get(id));break;
 case 'privacy':case 'terms':legal(k);break;
 case 'edit':case 'new':editor(get(id));break;
 case 'chats':chats();break;
 case 'talk':talk(id,guest);break;
 }
 window.scrollTo(0,0)
}
function reset(){cat='Alle';q='';filters={};order='Neueste';go('market')}
function error(e){const el=$(modal.open?'dialog .error':'main .error');const msg=e.status===403?'Diese Aktion ist für dein Konto nicht verfügbar.':e.name==='QuotaExceededError'?'Speicher voll. Lösche ein altes Inserat oder wähle ein kleineres Bild.':e.message;if(el)el.textContent=msg;else toast(msg)}
async function signed(){await sync();go(pending||'account');pending=''}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 const a=b.dataset.action,[k,id]=a.split(':'),i=get(id);
 try{switch(k){
 case 'theme':case 'map':case 'matches':case 'searches':case 'watch':case 'useWatch':case 'deleteWatch':
 case 'demoMember':case 'demoChooser':case 'reviewQueue':case 'moderate':case 'resolve':case 'flag':
 case 'pickup':case 'recognise':case 'applyAI':case 'mapCity':
   await communityAction(k,id,b);break;
 case 'close':modal.close();break;
 case 'forgot':recoveryForm();break;
 case 'profileEdit':profileForm();break;
 case 'report':feedbackForm(id);break;
 case 'rate':feedbackForm(id,a.split(':')[2]);break;
 case 'block':await block(id);break;
 case 'photo':$('.gallery').children[Number(id)].scrollIntoView({behavior:'smooth',block:'nearest',inline:'start'});break;
 case 'ask':
   if(!uid())go(a);
   else {
     b.disabled=true;
     try {await exchange('request',id)} finally {b.disabled=false}
   }
   break;
 case 'exchange':{
   const step = a.split(':')[2];
   if(step==='complete' && !confirm('Habt ihr die Artikel bereits übergeben?')) break;
   await exchange(step,id);
   break;
 }
 case 'show':detail(i);break;
 case 'reset':reset();break;
 case 'cat':cat=id;if(cat==='Gratis')filters.type='';$('.scroll .on')?.classList.remove('on');b.classList.add('on');feed();break;
 case 'filters':filterBox();break;
 case 'clear':filters={};modal.close();market();break;
 case 'like':{
 const l=likes(),on=!l.includes(id);save('likes-'+(uid()||'guest'),on?[...l,id]:l.filter(v=>v!==id));
 document.querySelectorAll('[data-action="like:'+id+'"]').forEach(el=>{
   el.classList.toggle('liked',on);
   if(el.hasAttribute('aria-pressed'))el.setAttribute('aria-pressed',String(on));
 });
 if(page==='likes'&&!on)main.querySelector('.grid').innerHTML=cards(items.filter(n=>likes().includes(n.id)),'Noch nichts gemerkt');break}
 case 'delete':popup(`<div class="stack"><h2>Inserat löschen?</h2><p class="desc">„${esc(i.title)}“ und die zugehörigen Chats werden entfernt.</p><div class="pair">${btn('show:'+id,'Abbrechen','secondary')}${btn('remove:'+id,'Löschen','danger')}</div></div>`);break;
 case 'remove':if(i.owner===uid()){await changeItem(i,'DELETE');if(!demo)await removePhotos(i.photos).catch(()=>{});localStorage.removeItem('address-'+uid()+'-'+id);go('account');toast('Inserat gelöscht')}break;
 case 'logout':try {
   await logout();
   toast('Du bist abgemeldet');
 } finally {
   pending = '';
   trades=[];blocks=[];messages=[];
   moderator=false;reset();
 }
 break;
 case 'signup':case 'login':auth(k==='signup');break;
 case 'demo':if(!demo)return;setSession({id:'Lukas',name:'Lukas'});await signed();break;
 case 'eye':{const input=b.previousElementSibling;input.type=input.type==='password'?'text':'password';break}
 default:await sync();go(a)
 }}catch(err){error(err)}
});
document.addEventListener('submit',async e=>{
 e.preventDefault();
 const f=e.target;
 if (f.dataset.busy) return;
 const d=Object.fromEntries(new FormData(f)),submitter=e.submitter;if(submitter)submitter.disabled=true;
 try{switch(f.id){
 case 'recover':
   await request('auth/v1/recover?redirect_to='+encodeURIComponent(location.origin+location.pathname),'POST',{email:d.email.trim()});
   modal.close();toast('Prüfe dein E-Mail-Postfach.');break;
 case 'newpassword':await updatePassword(d.password);break;
 case 'profile':await saveProfile(d);break;
 case 'counter':{
   const selected=new FormData(f).getAll('selection');
   if(!selected.length)throw Error('Wähle mindestens einen Gegenartikel.');
   await exchange('propose',f.dataset.id,selected);break;
 }
 case 'feedback':await saveFeedback(f,d);break;
 case 'search':feed();$('#heading').scrollIntoView({behavior:'smooth',block:'nearest'});break;
 case 'filters':if(d.radius&&!places[d.origin])throw Error('Gib eine gültige Schweizer PLZ ein.');filters=d;if(cat==='Gratis'&&d.type==='Tauschen')cat='Alle';modal.close();market();break;
 case 'login':case 'signup':if(f.id==='signup'&&d.password!==d.repeat)throw Error('Die Passwörter stimmen nicht überein.');if (await login(d,f.id==='signup') === false) {
   auth(false);
   $('#login [name=email]').value = d.email;
   const hint = document.createElement('p');
   hint.className = 'note';
   hint.textContent = 'Bestätige deine E-Mail-Adresse über den Link im Postfach. Melde dich danach hier an.';
   $('#login h2').after(hint);
   break;
 }
 await signed();
 break;
 case 'editor':{
 if (demo && gallery.some(src=>src.length >= 1200000)) throw Error('Wähle ein kleineres Foto.');
 if(!picture||!d.title.trim()||!d.description.trim()||!d.city.trim())throw Error('Bitte ergänze Foto, Titel, Beschreibung und Ort.');
 const id=f.dataset.id||crypto.randomUUID(),{type,street,...rest}=d;
 const offer = {...rest,id,photo:picture,gift:type==='Gratis',owner:uid(),author:session.name};
 if (demo) offer.photos = gallery.slice();
 f.dataset.busy='true';
 const fields = [...f.querySelectorAll('input:not(:disabled),button:not(:disabled)')];
 fields.forEach(field=>field.disabled=true);
 try {
   await (demo?changeItem:storeOffer)(offer,f.dataset.id?'PATCH':'POST');
 } catch (problem) {
   if (problem.name==='QuotaExceededError') throw Error('Browser-Speicher voll. Bitte weniger oder kleinere Fotos verwenden.');
   throw problem;
 } finally {
   delete f.dataset.busy;
   fields.forEach(field=>field.disabled=false);
 }
 save('address-'+uid()+'-'+id,street);reset();toast(f.dataset.id?'Änderungen gespeichert':'Inserat veröffentlicht');break}
 case 'message':{
 if(!d.body.trim())return;
 const [,item,guest]=active.split(':');
 const nickname=guest===uid()?session.name:messages.find(m=>m.item===item&&m.guest===guest)?.nickname||memberName(guest);
 await send({item,guest,nickname,sender:uid(),body:d.body.trim()});if(active==='talk:'+item+':'+guest){talk(item,guest);$('#message input').focus()}break}
 }}catch(err){error(err)}finally{if(submitter)submitter.disabled=false}
});
async function refreshChat(){
 if(page!=='chats'||modal.open||document.hidden)return;
 const old = messages.length;
 await syncMessages();
 if (!uid()) { reset(); return; }
 if(page!=='chats'||messages.length===old)return;
 if(!active)return chats();
 const draft=$('#message input').value;if(!draft)talk(...active.split(':').slice(1))
}
async function start() {
  if (!demo && location.hash) {
    const confirmation = new URLSearchParams(location.hash.slice(1));
    if (confirmation.has('access_token') || confirmation.has('error')) {
      history.replaceState(null, '', location.pathname + location.search);
      if (confirmation.get('type')==='recovery' && confirmation.has('access_token')) {
        try { await recoverySession(confirmation); } catch { toast('Link abgelaufen. Fordere einen neuen an.'); }
      } else {
      pending = 'account';
      auth(false);
      $('dialog .error').textContent = confirmation.has('error')
        ? 'Der Bestätigungslink ist abgelaufen oder ungültig.'
        : 'E-Mail bestätigt. Melde dich jetzt an.';
      }
    }
  }
  nav();
  main.innerHTML='<div class="loading" role="status">Inserate werden geladen …</div>';
  try {
    if (!demo && !uid()) {
      const next = await request('session','POST');
      if (next) useSession(next);
    }
    await sync();
    page = 'market';
    nav();
    market();
  } catch (problem) {
    nav();
    main.innerHTML = '<div class="empty"><p class="error" role="alert"></p>' + btn('market','Erneut versuchen','secondary') + '</div>';
    error(problem);
  }
}

window.addEventListener('storage', event => {
  if (!demo || event.key !== sessionKey) return;
  const before = uid();
  session = read(sessionKey, null);
  if (before !== uid()) {
    trades=[]; blocks=[];
    modal.close();
    messages = [];
    pending = '';
    active = '';
    start();
  }
});

window.addEventListener('hashchange',()=>{if(!demo&&/access_token=|error=/.test(location.hash))start()});
start();
setInterval(()=>(demo?refreshChat():updateInbox()).catch(error),8000);
