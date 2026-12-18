let checking = false;
function unreadChats() {
  return messages.filter(m=>m.sender!==uid() && m.created>read('seen-'+uid()+'-'+m.item+'-'+m.guest,'')).length;
}
function countBadge(n) {
  return n ? `<span class="count" aria-label="${n} ungelesen">${n}</span>` : '';
}
function requestCount() {
  return trades.filter(t=>t.actor!==uid() && t.changed>read('seen-trades-'+uid(),'')).length;
}
async function updateInbox() {
  if (demo || !uid() || checking || document.hidden) return;
  checking=true;
  try {
    const oldMessages=messages.at(-1)?.id;
    const oldTrade=trades[0]?.changed;
    await refreshSession();
    if (!uid()) { reset(); return; }
    const [next,inbox]=await Promise.all([
      api('rest/v1/exchanges?order=changed.desc'),
      api('rest/v1/offer_messages?order=created.asc,id.asc')
    ]);
    if (!uid()) return;
    const changed=oldTrade!==next[0]?.changed;
    const newMessage=oldMessages!==inbox.at(-1)?.id;
    if (!changed && !newMessage) return;
    if (changed || inbox.some(m=>!get(m.item))) await sync();
    else messages=inbox;
    if (newMessage && messages.at(-1)?.sender!==uid()) toast('Neue Chatnachricht');
    if (changed && trades[0]?.actor!==uid()) toast('Tauschanfrage aktualisiert');
    nav();
    if (modal.open) return;
    if (page==='trades') showTrades();
    if (page==='chats') {
      if (!active) return chats();
      const draft=$('#message input')?.value || '';
      const focused=document.activeElement===$('#message input');
      talk(...active.split(':').slice(1));
      const input=$('#message input');
      if (input) {
        input.value=draft;
        if (focused) input.focus({preventScroll:true});
      }
    }
  } finally { checking=false; }
}
function recoveryForm() {
  popup(`<form id="recover" class="stack"><h2>Passwort vergessen</h2>
    ${field('E-Mail','email','','type="email" required')}${submit('Link anfordern')}</form>`);
}
function newPasswordForm() {
  popup(`<form id="newpassword" class="stack"><h2>Passwort ändern</h2>
    <p>Mindestens 10 Zeichen mit Gross- und Kleinbuchstaben und einer Zahl.</p>
    ${field('Neues Passwort','password','','type="password" minlength="10" autocomplete="new-password" required')}
    ${submit('Passwort speichern')}</form>`);
}
async function updatePassword(password) {
  if (password.length<10 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) throw Error('Prüfe die Passwortregeln.');
  await api('auth/v1/user','PUT',{password});
  modal.close();
  toast('Passwort geändert');
}
async function recoverySession(fragment) {
  const next = await request('session/recovery','POST',{ refresh_token:fragment.get('refresh_token') });
  useSession(next);
  newPasswordForm();
}

function legal(kind) {
  const privacy=kind==='privacy';
  panel(privacy?'Datenschutz':'Nutzungsbedingungen',privacy?
    `<p>Supabase in Zürich speichert Kontoangaben, Inserate, Fotos, Anfragen und Chats. Railway stellt die Website bereit. E-Mail und Alter dienen dem Konto. Profil, Bilder, Bewertungen, PLZ und Ort sind öffentlich. Nachrichten sehen die jeweiligen Gesprächspartner.</p>
    <p>Die Bilderkennung läuft im Browser. Suchaufträge werden auf diesem Gerät geprüft. Ein geschütztes Cookie hält die Anmeldung aktiv. Dieses Gerät speichert Suchaufträge, Merkliste, Lesestand und die optionale Strasse. Abmelden beendet die Sitzung auf diesem Gerät. Beim Löschen eines Inserats werden dessen Chats mitgelöscht.</p>
    <p>Umkreise sind ungefähre Luftlinien zwischen PLZ-Mittelpunkten. Daten von <a href="https://www.geonames.org/">GeoNames</a>, gekürzt auf PLZ und Koordinaten, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>` :
    `<p>Tauschrausch vermittelt kostenlos zwischen Privatpersonen. Tauschen und Verschenken erfolgen ohne Geld. Beschreibe Artikel ehrlich und biete nur eigene Gegenstände an.</p>
    <p>Die Beteiligten organisieren Übergabe oder Versand selbst. Soweit gesetzlich zulässig übernimmt die Plattform keine Haftung für Zustand, Qualität, Transport, Schäden, Verluste oder Streitigkeiten.</p>
    <p>Du kannst Inserate melden und Personen über das Profil melden oder blockieren. Die Moderation kann gemeldete Artikel ausblenden.</p>`);
}
if ('serviceWorker' in navigator && location.protocol!=='file:') {
  navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
