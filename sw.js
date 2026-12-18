// Nur für Navigation einen Offline-Hinweis liefern. Private Daten verlassen den Netzpfad nie.
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Tauschrausch</title><h1>Tauschrausch</h1><p>Du bist offline. Verbinde dich mit dem Internet und lade die Seite neu.</p><a href="./">Erneut versuchen</a></html>',
    {headers:{'Content-Type':'text/html; charset=utf-8'}}
  )));
});
