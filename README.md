# Tauschrausch

Responsive Tauschbörse zum Tauschen und Verschenken ohne Geld. Die Website benötigt keinen Build.

Öffne `index.html` im Browser. Auf der Startseite führt «Zur Tauschrausch-Website» zum Markt unter `markt.html`. «Flyer ansehen» öffnet das Poster im Querformat, «Posts ansehen» den Instagram-Beitrag im Hochformat. «Video abspielen» und das Vorschaubild starten den 24 Sekunden langen Werbespot. Mit dem Kreuz, Escape oder einem Klick neben das Bild oder Video schliesst du die Ansicht und stoppst die Wiedergabe.

## Gemeinsamer Markt

Über HTTP oder HTTPS zeigt [markt.html](markt.html) öffentliche Inserate aus dem konfigurierten Supabase-Projekt. Zum Einstellen und für Direktnachrichten ist ein eigenes Konto nötig. Wenn die E-Mail-Bestätigung aktiv ist, den Link im Postfach öffnen und danach anmelden. Anzeigename, Foto, Beschreibung, PLZ und Ort sind öffentlich. Die optionale Strasse und die Merkliste bleiben auf diesem Gerät.

Der sichtbare Markt aktualisiert sich alle 30 Sekunden und bei der Rückkehr zum Tab. Im Chat werden die Nachrichten alle acht Sekunden geprüft. Der Klick auf einen Namen im Produktfenster zeigt weitere verfügbare Inserate desselben Kontos.

[Lokale Demo](markt.html?demo=1) startet als Lukas. Sie verwendet nur den Browserspeicher. Bestehende Demo-Inserate, Nachrichten und Konten werden nicht hochgeladen. Verwende in der Demo ausschliesslich Testdaten. Auch beim direkten Öffnen per Datei startet die Demo.

## Entwicklung und Tests

Mit `python -m http.server 3000` im Projektordner läuft die Seite lokal. Auch der lokale Server nutzt ohne `?demo=1` die konfigurierte Datenbank. Für isolierte Tests mit simulierten Antworten `node --test test/market.test.mjs` ausführen. Sie prüfen zwei getrennte Browserzustände, die übermittelten Felder und die Trennung der Demo vom gemeinsamen Markt.

## Supabase für eine neue Installation

Der vorhandene Markt nutzt die Projekt-URL und den öffentlichen Publishable Key in `data.js`. Keine privaten Schlüssel im Frontend hinterlegen. Die SQL-Dateien beschreiben die Einrichtung eines leeren Projekts. Sie sind kein Update für bereits eingerichtete Tabellen.

1. In einem neuen Projekt `supabase.sql` einmal und danach die Dateien unter `supabase/migrations/` in zeitlicher Reihenfolge ausführen. Die Zugriffsregeln liegen in der Datenbank. Die App nutzt `offers`, `offer_messages`, `market_blocks` und den Bildspeicher `boerse-images`.
2. E-Mail und Passwort aktivieren. In Supabase Auth die Site-URL, erlaubte Weiterleitungen und die Passwortanforderungen einrichten. Die Registrierung erwartet mindestens zehn Zeichen, Gross- und Kleinbuchstaben sowie eine Ziffer.
3. Die Zieladresse in `supabase/functions/boerse-signup/index.ts` auf die eigene Startseite setzen und die Funktion mit der Konfiguration aus `supabase/config.toml` veröffentlichen.
4. Die neue Projekt-URL und den Publishable Key in `data.js` eintragen. Ein Git-Push der Website führt keine SQL-Skripte aus und veröffentlicht keine Edge Functions.
