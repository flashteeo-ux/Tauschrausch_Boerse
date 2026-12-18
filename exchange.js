let trades = [], profiles = [], reviews = [], blocks = [];
const profile = id => profiles.find(p => p.id === id);
const memberName = id => profile(id)?.name || items.find(i => i.owner === id)?.author || (id === uid() ? session.name : 'Mitglied');
const statuses = {available:'Verfügbar', reserved:'Reserviert', completed:'Weitergegeben'};
const phases = {pending:'Angefragt', proposed:'Gegenvorschlag', matched:'Reserviert', completed:'Abgeschlossen', cancelled:'Zurückgezogen', rejected:'Abgelehnt'};
const storagePath = 'storage/v1/object/boerse-images/';
const photoUrl = path => endpoint + '/storage/v1/object/public/boerse-images/' + path;
const pictures = item => item.photos?.length ? (demo ? item.photos.slice() : item.photos.map(photoUrl)) : [item.photo];
const blocked = id => blocks.some(row => row.blocked === id);
const available = item => !item.hidden && !blocked(item.owner) && (!item.status || item.status === 'available');

function distance(a,b) {
  if (!places[a] || !places[b]) return Infinity;
  const [lat,lon] = places[a], [otherLat,otherLon] = places[b];
  return 111.2 * Math.hypot(lat-otherLat, (lon-otherLon)*Math.cos((lat+otherLat)*Math.PI/360));
}
function inRange(item) {
  return !filters.radius || distance(filters.origin, item.zip) <= Number(filters.radius);
}

async function syncCommunity() {
  if (demo) return loadDemo();
  const user = uid();
  moderator=false;
  const rows = await Promise.all([
    api('rest/v1/market_profiles'),
    api('rest/v1/market_reviews'),
    user ? api('rest/v1/market_blocks') : [],
    user ? api('rest/v1/exchanges?order=changed.desc') : [],
    user ? api('rest/v1/market_moderators?select=member') : []
  ]);
  if (user !== uid()) return;
  [profiles, reviews, blocks, trades] = rows;
  moderator=!!rows[4].length;
  if (user && !profile(user)) {
    const response = await fetch(endpoint+'/rest/v1/market_profiles', {
      method:'POST',
      headers:{

        'Content-Type':'application/json', Prefer:'resolution=ignore-duplicates'
      },
      body:JSON.stringify({id:user,name:session.name})
    });
    if (response.ok && uid()===user) profiles.push({id:user,name:session.name});
  }
  if (user && uid()===user && profile(user)) session.name = profile(user).name;
  for (const item of items) {
    item.photo = pictures(item)[0];
    item.author = memberName(item.owner);
  }
}

async function resizePhoto(file) {
  if (!file.type.startsWith('image/') || file.size > 15*1024*1024) throw Error('Wähle ein Bild bis 15 MB.');
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const ratio = Math.min(1, (demo?840:1280)/Math.max(image.width,image.height));
  canvas.width = Math.max(1, Math.round(image.width*ratio));
  canvas.height = Math.max(1, Math.round(image.height*ratio));
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
  image.close();
  return canvas.toDataURL('image/jpeg',.8);
}

async function uploadPhoto(data) {
  await refreshSession();
  if (!uid()) throw Error('Melde dich erneut an.');
  const key = uid() + '/' + crypto.randomUUID() + '.jpg';
  const blob = await (await fetch(data)).blob();
  const result = await fetch(endpoint+'/'+storagePath+key, {
    method:'POST', headers:{ 'Content-Type':'image/jpeg'}, body:blob
  });
  if (!result.ok) throw Error('Bild konnte nicht gespeichert werden.');
  return key;
}

async function removePhotos(paths) {
  if (paths?.length) await api(storagePath.slice(0,-1),'DELETE',{prefixes:paths});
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
    const submit = form.querySelector('.primary');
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

async function storeOffer(item, action) {
  const old = get(item.id)?.photos || [];
  const uploads = [];
  const paths = [];
  try {
    for (const src of gallery) {
      const existing = old.find(path=>photoUrl(path)===src);
      if (existing) paths.push(existing);
      else {
        const path = await uploadPhoto(src);
        uploads.push(path);
        paths.push(path);
      }
    }
    await changeItem({...item,photo:paths[0],photos:paths}, action);
  } catch (problem) {
    await removePhotos(uploads).catch(()=>{});
    throw problem;
  }
  await removePhotos(old.filter(path=>!paths.includes(path))).catch(()=>toast('Alte Bilder konnten nicht entfernt werden.'));
}

function profileForm() {
  const own = profile(uid());
  popup(`<form id="profile" class="stack"><h2>Profil bearbeiten</h2>
    ${field('Anzeigename','name',memberName(uid()),'required maxlength="25"')}
    ${field('Region','place',own?.place,'maxlength="60"')}
    <label class="field">Über mich<textarea name="bio" maxlength="500">${esc(own?.bio)}</textarea></label>
    <label class="field">Profilbild<input type="file" name="avatar" accept="image/*"></label>
    <label class="field">Titelbild<input type="file" name="banner" accept="image/*"></label>
    ${submit('Speichern')}</form>`);
}
async function saveProfile(data) {
  if (!data.name.trim()) throw Error('Gib deinen Namen ein.');
  if(demo) return saveDemoProfile(data);
  const previous = profile(uid())?.avatar;
  const oldBanner=profile(uid())?.banner;
  let banner=oldBanner;
  const avatar = data.avatar.size ? await uploadPhoto(await resizePhoto(data.avatar)) : previous;
  const payload = {name:data.name.trim(), bio:data.bio.trim(), place:data.place.trim(), avatar};
  try {
    if(data.banner.size) banner=await uploadPhoto(await resizePhoto(data.banner));
    payload.banner=banner;
    if (profile(uid())) await api('rest/v1/market_profiles?id=eq.'+uid(),'PATCH',payload);
    else await api('rest/v1/market_profiles','POST',payload);
  } catch (problem) {
    if(banner && banner!==oldBanner) await removePhotos([banner]).catch(()=>{});
    if (avatar && avatar!==previous) await removePhotos([avatar]).catch(()=>{});
    throw problem;
  }
  if(oldBanner && oldBanner!==banner) await removePhotos([oldBanner]).catch(()=>{});
  if (previous && avatar!==previous) await removePhotos([previous]).catch(()=>{});
  await sync();
  go('account');
}
function portrait(id) {
  const key = profile(id)?.avatar;
  return key ? `<img class="avatar" alt="" src="${esc(demo?key:photoUrl(key))}">` :
    `<span class="avatar">${esc(memberName(id)[0].toUpperCase())}</span>`;
}
function showProfile(id,requestId) {
  const person = profile(id);
  const offers = items.filter(i=>i.owner===id && available(i));
  const ratings = reviews.filter(r=>r.recipient===id);
  const own = uid()===id;
  const actions = uid() && !own ? btn('report:'+id,'Melden','link') + btn('block:'+id,blocked(id)?'Freigeben':'Blockieren','secondary') : '';
  const choose = requestId ? `<form class="stack" id="counter" data-id="${esc(requestId)}">
    <h3>Was möchtest du dafür?</h3>${offers.map(i=>`<label class="row pick"><input type="checkbox" name="selection" value="${i.id}"><img src="${esc(i.photo)}" alt="">${esc(i.title)}</label>`).join('')}
    ${offers.length ? submit('Gegenvorschlag senden') : '<p>Derzeit keine verfügbaren Artikel.</p>'}</form>` : '';
  panel(memberName(id),`${profileCover(person)}<div class="row wrap">${portrait(id)} ${esc(person?.place)} ${actions}</div>
    <p class="desc">${esc(person?.bio)}</p>${choose}
    <h2>Verfügbare Artikel</h2><div class="grid">${cards(offers,'Noch keine Artikel')}</div>
    <h2>Bewertungen (${ratings.length})</h2>
    ${ratings.map(r=>`<p><b>${'★'.repeat(r.stars)}</b> ${esc(r.feedback)}</p>`).join('')}`,requestId?'trades':'market',requestId?'Anfragen':'Markt');
}
function dashboard(mine) {
  const completed = mine.filter(i=>i.status==='completed');
  const gifts = completed.filter(i=>i.gift).length;
  return `${profileCover(profile(uid()))}<div class="stats"><div><strong>${mine.filter(available).length}</strong>Verfügbar</div>
    <div><strong>${completed.length-gifts}</strong>Getauscht</div><div><strong>${gifts}</strong>Verschenkt</div></div>
    ${milestones(completed.length,gifts)}
    <div class="row wrap">${btn('profileEdit','Profil bearbeiten','secondary')}${btn('profile:'+uid(),'Mein Profil','secondary')}${btn('trades','Meine Tauschanfragen','secondary')}</div>
    ${accountTools()}${blocks.map(b=>btn('block:'+b.blocked,esc(memberName(b.blocked))+' freigeben','link')).join('')}`;
}
function tradeCard(trade) {
  const own = trade.owner===uid();
  const other = own ? trade.guest : trade.owner;
  const item = get(trade.target);
  if (!item) return '';
  const actions = [];
  const action = (step,label,style='primary') => btn('exchange:'+trade.id+':'+step,label,style);
  if (trade.state==='pending' && own) {
    actions.push(item.gift ? action('accept','Geschenk zusagen') : btn('profile:'+other+':'+trade.id,'Gegenartikel wählen','primary'));
  }
  if (trade.state==='proposed' && !own) actions.push(action('accept','Tausch bestätigen'));
  if (['pending','proposed'].includes(trade.state)) actions.push(own ? action('reject','Ablehnen','secondary') : action('cancel','Zurückziehen','secondary'));
  if (trade.state==='matched') actions.push(btn('pickup:'+trade.id,'QR-Übergabe','secondary'),(own?trade.owner_done:trade.guest_done) ? 'Warte auf die zweite Bestätigung.' : action('complete','Übergabe bestätigen'));
  if (trade.state==='completed' && !reviews.some(r=>r.exchange===trade.id && r.reviewer===uid())) actions.push(btn('rate:'+trade.id+':'+other,'Bewerten','primary'));
  if (!own || !['cancelled','rejected'].includes(trade.state) || messages.some(m=>m.item===item.id && m.guest===other)) actions.push(btn('talk:'+item.id+':'+trade.guest,'Zum Chat','secondary'));
  const summary=trade.chosen.map(id=>get(id)?.title || 'Entfernt').join(', ');
  return `<section class="deal stack"><small>${own?'Erhalten':'Gesendet'} · ${phases[trade.state]}</small>
    <h3>${esc(item.title)}</h3>${btn('profile:'+other,esc(memberName(other)),'link')}
    ${summary ? '<p>Im Gegenzug: '+esc(summary)+'</p>':''}
    ${trade.state==='matched'?'<p>Vereinbart die Übergabe an einem öffentlichen Treffpunkt.</p>':''}
    <div class="row wrap">${actions.join('')}</div></section>`;
}
function showTrades() {
  save('seen-trades-'+uid(),trades[0]?.changed || '');
  panel('Meine Tauschanfragen',trades.map(tradeCard).join('') || '<p>Noch keine Anfragen.</p>');
  nav();
}
async function exchange(action,subject,selection=[]) {
  if(demo) return demoExchange(action,subject,selection);
  await api('rest/v1/rpc/market_exchange','POST',{action,subject,selection});
  await sync();
  go('trades');
}
function requestButton(i) {
  if (i.owner===uid() || !available(i)) return '';
  const sent = trades.some(t=>t.target===i.id && t.guest===uid() && ['pending','proposed'].includes(t.state));
  return sent ? btn('trades','Anfrage ansehen','secondary') : btn('ask:'+i.id,i.gift?'Gratis anfragen':'Tausch anfragen','primary');
}
async function block(id) {
  if(demo) return demoBlock(id);
  if (blocked(id)) await api('rest/v1/market_blocks?blocked=eq.'+id,'DELETE');
  else {
    if (!confirm('Neue Nachrichten und Tauschanfragen zwischen euch blockieren?')) return;
    await api('rest/v1/market_blocks','POST',{blocked:id});
  }
  await sync();
  reset();
}
function feedbackForm(id,recipient,listing='') {
  popup(`<form class="stack" id="feedback" data-offer="${esc(listing)}" data-id="${id}" data-recipient="${recipient||''}">
    <h2>${recipient?'Tausch bewerten':listing?'Inserat melden':'Profil melden'}</h2>
    ${recipient?select('Sterne','stars',['5','4','3','2','1'],'5'):''}
    <label class="field">${recipient?'Öffentliches Feedback':'Grund der Meldung'}<textarea name="text" maxlength="500" required></textarea></label>
    ${submit('Absenden')}</form>`);
}
async function saveFeedback(form,data) {
  const {id,recipient} = form.dataset;
  if(demo) return demoFeedback(form,data);
  if (recipient) {
    await api('rest/v1/market_reviews','POST',{exchange:id,recipient,stars:Number(data.stars),feedback:data.text});
    await syncCommunity();
    go('trades');
  } else {
    await api('rest/v1/market_reports','POST',{reported:id,reason:data.text,offer_id:form.dataset.offer||null});
    modal.close();
  }
  toast(recipient?'Bewertung gespeichert':'Meldung eingegangen');
}
