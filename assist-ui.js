let chainIdeas=[];
function assistContent(title, body) {
 popup('<div class="assist-panel stack"><h2>'+esc(title)+'</h2>'+body+'</div>');
}
const assistResult = () => '<div class="stack" id="assistResult" aria-live="polite"></div>';
const assistMarket = () => '<div class="row wrap">'+btn('natural','Suche in Alltagssprache','secondary')+btn('similarPhoto','Mit Foto suchen','secondary')+'</div>';
const assistDetail = id => '<div class="row wrap">'+btn('offerQuestion:'+id,'Frage zum Inserat','link')
 +(globalThis.Translator?btn('translateOffer:'+id,'Übersetzen','link'):'')+'</div>';
function assistCards(rows) {
 return rows.map(row=>'<div class="deal">'+btn('show:'+row.id,esc(row.title),'link')+'</div>').join('');
}
function assistRead(form, name) {
 return String(form.elements[name]?.value||'').trim();
}
async function imageStats(src) {
 const img=new Image();
 img.src=src;
 await img.decode();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=48;
 const c=canvas.getContext('2d',{willReadFrequently:true});
 c.drawImage(img,0,0,48,48);
 const rgba=c.getImageData(0,0,48,48).data;
 const gray=[];
 for(let i=0;i<rgba.length;i+=4)gray.push((rgba[i]*.2126+rgba[i+1]*.7152+rgba[i+2]*.0722)/255);
 const mean=gray.reduce((a,b)=>a+b,0)/gray.length;
 let edges=0;
 for(let i=49;i<gray.length-49;i++)edges+=Math.abs(4*gray[i]-gray[i-1]-gray[i+1]-gray[i-48]-gray[i+48]);
 const sharpness=edges/(gray.length-98);
 let faces=null;
 if(globalThis.FaceDetector){
   try{faces=(await new FaceDetector({maxDetectedFaces:3}).detect(canvas)).length}catch{}
 }
 return {gray,mean,sharpness,faces};
}
async function reviewPhotos(button) {
 const current=gallery.slice(),result=$('#assistEditorResult');
 if(!current.length){result.textContent='Füge zuerst Fotos hinzu.';return}
 button.disabled=true;result.textContent='Fotos werden auf diesem Gerät geprüft …';
 try{
  const photos=await Promise.all(current.map(imageStats));
  if(!result.isConnected)return;
  if(current.some((src,i)=>src!==gallery[i])){result.textContent='Die Galerie hat sich geändert. Starte die Prüfung erneut.';return}
  const rows=photos.map((p,i)=>{
   const notes=[];
   if(p.mean<.24)notes.push('eher dunkel');
   if(p.mean>.85)notes.push('eher hell');
   if(p.sharpness<.022)notes.push('wenig sichtbare Konturen');
   if(p.faces)notes.push('mögliches Gesicht');
   const dupe=photos.slice(0,i).findIndex(other=>p.gray.reduce((sum,v,n)=>sum+Math.abs(v-other.gray[n]),0)/p.gray.length<.04);
   if(dupe>=0)notes.push('ähnlich zu Foto '+(dupe+1));
   return '<li>Foto '+(i+1)+' · '+esc(notes.join(', ')||'keine Auffälligkeiten bei Licht und Konturen')+'</li>';
  });
  const score=p=>Math.min(.22,p.sharpness)-Math.abs(p.mean-.53)*.25-(p.faces ? .2 : 0);
  const best=photos.reduce((a,p,i)=>score(p)>score(photos[a])?i:a,0);
  result.innerHTML='<ul>'+rows.join('')+'</ul><p>Mögliches Titelbild: Foto '+(best+1)
   +'. Prüfe vor dem Veröffentlichen auch Adressen, Kennzeichen und Dokumente selbst. '
   +(photos.every(p=>p.faces===null)?'Dieser Browser bietet hier keine automatische Gesichtsprüfung.':'Die Gesichtsprüfung kann Personen übersehen.')
   +'</p>';
 }finally{button.disabled=false}
}
function recommendations(id, want) {
 return assist.rank(want,items.filter(i=>available(i)&&!i.gift&&i.owner===id));
}
async function assistAction(key,id,button) {
 const i=get(id);
 if(key==='natural')return assistContent('Suche in Alltagssprache', '<form id="assistSearch" class="stack">'
  +field('Was suchst du?','phrase','','required maxlength="180" placeholder="Brettspiel im Umkreis von 25 km um 6003"')
  +'<label><input type="checkbox" name="remember"> Auch als Suchauftrag speichern</label>'+submit('Angebote finden')+'</form>');
 if(key==='similarPhoto')return assistContent('Mit Foto suchen', '<p>Vergleicht Bildmerkmale lokal mit bis zu zwölf verfügbaren Titelbildern. Das Suchfoto wird nicht hochgeladen.</p><form id="assistPhoto" class="stack"><label class="field">Suchfoto<input type="file" name="photo" accept="image/*" required></label>'+submit('Ähnliche Fotos finden')+'</form>'+assistResult());
 if(key==='offerQuestion'&&i)return assistContent('Frage zum Inserat','<form id="assistQuestion" class="stack" data-item="'+esc(i.id)+'">'+field('Deine Frage','question','','required maxlength="180"')+submit('Im Inserat suchen')+'</form>'+assistResult());
 if(key==='translateOffer'&&i)return assistContent('Inserat übersetzen','<form id="assistTranslate" class="stack" data-item="'+esc(i.id)+'"><p>Übersetzt den deutschen Inserattext im Browser, sofern das Sprachmodell verfügbar ist. Der Originaltext bleibt gespeichert.</p>'+select('Zielsprache','lang',['Français','Italiano','English'])+submit('Übersetzen')+'</form>'+assistResult());
 if(key==='photoCheck')return reviewPhotos(button);
 if(key==='conditionHelp'){
  const f=$('#editor').elements, kind=f.category.value;
  $('#assistEditorResult').innerHTML='<p>'+esc(assist.checklist[kind]||assist.checklist.Sonstiges)+'.</p><p>Bei einem Defekt: Schreib «zur Reparatur» in den Titel und nenne den sichtbaren Schaden, fehlende Teile und welche Funktion noch geprüft werden muss. Beschreibe ungetestete Funktionen als ungetestet.</p>';
  return;
 }
 if(key==='chain'){
  if(!uid()){pending='matches';return auth(false)}
  const offers=items.filter(i=>available(i)&&!i.gift&&assist.words(i.wish).length);
  chainIdeas=assist.cycles(offers.filter(i=>i.owner===uid()),offers);
  assistContent('Mögliche Tauschketten','<p>Diese Vorschläge vergleichen veröffentlichte Wünsche. Klärt die Übergaben gemeinsam, bevor jemand zusagt. Hier werden keine Artikel reserviert.</p>'+
   (chainIdeas.map(([a,b,c],index)=>'<div class="deal stack"><b>Du bekommst '+esc(b.title)+'</b><p>'+esc(memberName(b.owner))+' bekommt '+esc(c.title)+' · '+esc(memberName(c.owner))+' bekommt '+esc(a.title)+'</p>'+assistCards([b,c])+
     btn('chainDraft:'+index+'-1','Nachricht an '+esc(memberName(b.owner))+' vorbereiten','secondary')+
     btn('chainDraft:'+index+'-2','Nachricht an '+esc(memberName(c.owner))+' vorbereiten','secondary')+'</div>').join('')||'<p>Aktuell gibt es keine passende Dreierkette.</p>'));
  return;
 }
 if(key==='chainDraft'){
  const [index,partner]=id.split('-').map(Number);
  const suggestion=chainIdeas[index];
  if(!suggestion||![1,2].includes(partner)||suggestion[0].owner!==uid())return;
  const [a,b,c]=suggestion.map(o=>get(o.id));
  if([a,b,c].some(o=>!o||!available(o)))throw Error('Ein Artikel dieser Kette ist nicht mehr verfügbar.');
  const target=partner===1?b:c;
  go('talk:'+target.id);
  const input=$('#message input');
  if(!input)return;
  const idea='Hoi, hättest du Interesse an einem Dreiertausch? Ich würde '+a.title+
   ' abgeben und '+b.title+' erhalten. '+memberName(b.owner)+' würde '+c.title+
   ' erhalten. '+memberName(c.owner)+' würde '+a.title+
   ' erhalten. Wäre das für dich eine Option? Erst können wir gemeinsam klären, ob alle dabei sind.';
  input.value=idea.slice(0,input.maxLength);
  input.focus();
  return;
 }
 if(key==='reportRecap'&&uid()){
  const year=new Date().getFullYear(), r=assist.recap(trades,items,uid(),year);
  assistContent('Dein Rückblick '+year,'<p>'+r.total+' abgeschlossene Tausche und Übergaben · '+r.items+' eigene Artikel weitergegeben.</p>'+
   (r.categories.length?'<ul>'+r.categories.map(([cat,n])=>'<li>'+esc(cat)+' · '+n+'</li>').join('')+'</ul>':'<p>Noch keine abgeschlossenen Übergaben in diesem Jahr.</p>'));
  return;
 }
 if(key==='conflictHelp'){
  const t=trades.find(d=>d.id===id&&[d.owner,d.guest].includes(uid()));
  if(!t)return;
  return assistContent('Unstimmigkeit ordnen','<form class="stack" id="assistConflict"><p>Füge die beiden kurzen Schilderungen ein, sofern beide Personen damit einverstanden sind. Diese Zusammenfassung bleibt im Browser und wird nicht gespeichert oder verschickt.</p><label class="field">Erste Schilderung<textarea name="first" required maxlength="1000"></textarea></label><label class="field">Zweite Schilderung<textarea name="second" required maxlength="1000"></textarea></label>'+submit('Aussagen vergleichen')+'</form>'+assistResult());
 }
 if(key==='suggestBundle'){
  const t=trades.find(d=>d.id===id&&d.owner===uid()&&d.state==='pending');
  const form=$('#counter');
  if(!t||!form||form.dataset.id!==t.id)return;
  const choices=assist.bundle(recommendations(t.guest,get(t.target)?.wish));
  if(!choices.length){toast('Keine klaren Treffer. Wähle selbst.');return}
  const ids=new Set(choices.map(o=>o.id));
  for(const input of form.querySelectorAll('input[name=selection]'))input.checked=ids.has(input.value);
  toast('Vorauswahl übernommen. Prüfe sie vor dem Senden.');
 }
}
async function assistSubmit(form) {
 const result=$('#assistResult');
 if(form.id==='assistSearch'){
  const saved=assist.search(assistRead(form,'phrase'),items,places);
  if(form.elements.remember.checked){
   const entries=watches();
   if(entries.length>=30)throw Error('Entferne zuerst einen alten Suchauftrag.');
   const duplicate=entries.some(entry=>entry.smart&&watchLabel(entry)===watchLabel(saved));
   if(!duplicate)save(searchKey(),[{...saved,id:crypto.randomUUID(),news:[],seen:hitIds(items,saved)},...entries]);
  }
  smartQuery=true;q=saved.q;cat=saved.cat;filters=saved.filters;
  go('market');
  return;
 }
 if(form.id==='assistQuestion'){
  const i=get(form.dataset.item);if(!i||i.hidden)return;
  const ask=assistRead(form,'question'),answer=assist.question(ask,i);
  result.innerHTML=answer?'<p>Passende Passage aus dem Inserat</p><blockquote>'+esc(answer)+'</blockquote>':
   '<p>Im Inserat steht keine eindeutige Antwort. Frage die anbietende Person, wenn du es genauer wissen möchtest.</p>'+
   (uid()===i.owner?'':btn('talk:'+i.id,'Zum Chat','secondary'));
  return;
 }
 if(form.id==='assistConflict'){
  const groups=assist.conflict(assistRead(form,'first'),assistRead(form,'second'));
  result.innerHTML=[['Gleichlautende Aussagen',groups.shared],['Nur in der ersten Schilderung',groups.first],['Nur in der zweiten Schilderung',groups.second]].map(([label,rows])=>'<h3>'+label+'</h3>'+(rows.length?'<ul>'+rows.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p>Keine</p>')).join('');
  return;
 }
 if(form.id==='assistTranslate'){
  const i=get(form.dataset.item);
  if(!i||i.hidden||!globalThis.Translator)return;
  const targetLanguage={Français:'fr',Italiano:'it',English:'en'}[assistRead(form,'lang')];
  if(!targetLanguage)return;
  result.textContent='Übersetzung wird vorbereitet …';
  const translator=await Translator.create({sourceLanguage:'de',targetLanguage});
  try{
   const translated=await translator.translate(i.title+'\n\n'+i.description);
   if(result.isConnected)result.textContent=translated;
  }finally{translator.destroy?.()}
  return;
 }
 if(form.id==='assistPhoto'){
  const file=form.elements.photo.files[0];
  if(!file)throw Error('Wähle ein Foto.');
  result.textContent='Bilder werden lokal verglichen …';
  const query=(await imageEmbedding(await resizePhoto(file))).vector;
  const scored=[];
  for(const i of items.filter(o=>available(o)&&o.photo).slice(0,12)){
   if(!result.isConnected)return;
   try{
    const other=(await imageEmbedding(i.photo)).vector;
    const score=query.reduce((sum,x,n)=>sum+x*other[n],0);
    if(score>=.70)scored.push({offer:i,score});
   }catch{/* Ein fehlendes Titelbild überspringen. */}
  }
  if(result.isConnected)result.innerHTML=assistCards(scored.sort((a,b)=>b.score-a.score).slice(0,5).map(x=>x.offer))||'<p>Keine ausreichend ähnlichen Titelbilder gefunden.</p>';
 }
}
