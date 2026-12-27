// Deterministic helpers that work without sending data off the device.
const assist = (() => {
 const synonyms = {
   velo:'fahrrad', velos:'fahrrad', fahrräder:'fahrrad', fahrrad:'fahrrad',
   kindervelo:'kinderfahrrad', kinderfahrräder:'kinderfahrrad',
   brettspiele:'brettspiel', gesellschaftsspiel:'brettspiel', gesellschaftsspiele:'brettspiel',
   notebook:'laptop', notebooks:'laptop', bücher:'buch', romane:'roman',
   taschenlampe:'taschenlampe', tischleuchte:'tischlampe', rucksäcke:'rucksack',
   campingrucksack:'rucksack', kopfhörer:'kopfhörer', headset:'kopfhörer'
 };
 const stop = new Set('ich suche einen eine ein brauche wünsche möchte mir möchtest mein meine dein deine oder sowie und mit von für beim ist sind der die das dem den etwas bitte zeige mir ab gib nach zu möglichst am im in um nahe bis leute personen jahre'.split(' '));
 const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('de-CH');
 const words = value => [...new Set((normalize(value).match(/[\p{L}\p{N}]+/gu)||[]).filter(w=>w.length>2&&!stop.has(w)).map(w=>Object.hasOwn(synonyms,w)?synonyms[w]:w))];
 const textOf = (i) => [i.title,i.category,i.description].filter(Boolean).join(' ');
 function covers(wanted, offer) {
  const hay = words(textOf(offer));
  return words(wanted).filter(w=>hay.some(h=>h===w || (w.length>=5 && h.includes(w))));
 }
 function search(raw, catalogue, postcodes) {
  let phrase = normalize(raw).trim().slice(0,180);
  const options = {};
  const cityNames = [...new Set(catalogue.map(i=>i.city).filter(Boolean))].sort((a,b)=>b.length-a.length);
  const region = /(?:in der nähe von|in der naehe von|in der nähe|umkreis(?: von)?|rund um|bei)\s*/u;
  const near = region.test(phrase);
  const numberKm = phrase.match(/(?:bis\s+)?(\d{1,3})\s*km\b/u);
  const zip = phrase.match(/(?:plz\s*)?\b\d{4}\b/u)?.[0].match(/\d{4}/u)?.[0];
  const city = cityNames.find(n=>phrase.includes(' '+normalize(n)));
  const cityZip = catalogue.find(i=>i.city===city && postcodes[i.zip])?.zip;
  if (zip && postcodes[zip] || near && cityZip) {
   options.origin = zip && postcodes[zip]?zip:cityZip;
   options.radius = String(Math.min(100,Math.max(1,Number(numberKm?.[1]||25))));
  } else if(city) options.city=city;
  if((near||zip)&&!options.origin&&!options.city) throw Error('Den Ort konnte ich nicht zuordnen. Ergänze eine Schweizer PLZ oder wähle den Ort im Filter.');
  if(/\b(gratis|kostenlos|verschenkt)\b/u.test(phrase)) options.type='Gratis';
  if(city) phrase=phrase.replace(' '+normalize(city),' ');
  phrase=phrase.replace(region,' ').replace(numberKm?.[0]||'\u0000',' ').replace(zip||'\u0000',' ')
   .replace(/\b(plz|gratis|kostenlos|verschenkt|umkreis|in der nähe|rund um)\b/gu,' ');
  return {q:words(phrase).join(' '), filters:options, cat:'Alle', smart:true};
 }
 function rank(wanted, availableOffers) {
  return availableOffers.map(offer=>({offer, reasons:covers(wanted,offer)}))
   .sort((a,b)=>b.reasons.length-a.reasons.length);
 }
 function bundle(ranked) {
  if(!ranked[0]?.reasons.length)return [];
  const first=ranked[0];
  const second=ranked.slice(1).find(r=>r.reasons.some(reason=>!first.reasons.includes(reason)));
  return second?[first.offer,second.offer]:[first.offer];
 }
 function cycles(mine, catalogue, limit=6) {
  const offers=catalogue.slice(0,100);
  const match=new Map(offers.map(i=>[i.id,new Set(rank(i.wish,offers).filter(r=>r.reasons.length).map(r=>r.offer.id))]));
  const answer=[];
  for(const a of mine.slice(0,25)){
   for(const b of offers){
    if(a.owner===b.owner||!(match.get(a.id)?.has(b.id)??covers(a.wish,b).length))continue;
    for(const c of offers) {
     if(c.owner===a.owner||c.owner===b.owner||!match.get(b.id)?.has(c.id)||!covers(c.wish,a).length)continue;
     answer.push([a,b,c]);
     if(answer.length>=limit)return answer;
    }
   }
  }
  return answer;
 }
 function question(value, offer) {
  const needed=words(value);
  if(!needed.length)return '';
  const lines=String(offer.description||'').trim().split(/[\n]+|(?<=[.!?])\s+/u);
  let result='',score=0;
  for(const line of lines){
   const found=covers(value,{description:line}).length;
   if(found>score){result=line;score=found}
  }
  return score >= Math.ceil(needed.length*.6)?result:'';
 }
 const checklist = {
  Elektronik:'Funktion, Akku, Anschlüsse und Zubehör prüfen',
  Sport:'Grösse, Befestigungen und sichtbare Abnutzung prüfen',
  Wohnen:'Masse, Stabilität und fehlende Teile prüfen',
  Kleidung:'Grösse, Flecken, Nähte und Verschlüsse prüfen',
  Bücher:'Ausgabe, Notizen und fehlende Seiten prüfen',
  Spiele:'Vollständigkeit, Spielanleitung und beschädigte Teile prüfen',
  Sonstiges:'Funktion, Masse, Schäden und Lieferumfang prüfen'
 };
 function recap(trades, offers, user, year) {
  const closed=trades.filter(x=>x.state==='completed'&&(x.owner===user||x.guest===user)&&new Date(x.changed).getFullYear()===year);
  const ids=new Set(closed.flatMap(x=>[x.target,...(x.chosen||[])]));
  const own=offers.filter(i=>i.owner===user&&ids.has(i.id));
  const categories={};
  for(const i of own)categories[i.category]=(categories[i.category]||0)+1;
  return {total:closed.length, items:own.length,categories:Object.entries(categories).sort((a,b)=>b[1]-a[1])};
 }
 function reviewHints(offer, others) {
  if(!offer)return [];
  const hints=[];
  if(others.some(b=>b.id!==offer.id && b.owner===offer.owner && normalize(b.title).trim()===normalize(offer.title).trim()))
   hints.push('Gleicher Titel bei einem weiteren Inserat dieses Kontos');
  if(/\b(?:iban|vorkasse|überweisen|twint)\b/iu.test(textOf(offer)))hints.push('Im Text wird eine Zahlung erwähnt');
  return hints;
 }
 function conflict(first,second) {
  const sentences=t=>String(t).split(/\n|(?<=[.!?])\s+/u).map(s=>s.trim()).filter(Boolean).slice(0,8);
  const a=sentences(first), b=sentences(second), matching=new Set(b.map(normalize));
  const shared=a.filter(s=>matching.has(normalize(s)));
  const different=list=>list.filter(s=>!shared.some(x=>normalize(x)===normalize(s)));
  return {shared,first:different(a),second:different(b)};
 }
 return {normalize,words,textOf,covers,search,rank,bundle,cycles,question,checklist,recap,reviewHints,conflict};
})();
