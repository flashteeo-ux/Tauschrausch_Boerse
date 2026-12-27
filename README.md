# Tauschrausch

Responsive Tauschbörse zum Tauschen und Verschenken ohne Geld. Die Website benötigt keinen Build.

Öffne `index.html` im Browser. Auf der Startseite führt «Zur Tauschrausch-Website» zum Markt unter `markt.html`. «Flyer ansehen» öffnet das Poster im Querformat, «Posts ansehen» den Instagram-Beitrag im Hochformat. «Video abspielen» und das Vorschaubild starten den 24 Sekunden langen Werbespot. Mit dem Kreuz, Escape oder einem Klick neben das Bild oder Video schliesst du die Ansicht und stoppst die Wiedergabe.

## Gemeinsamer Markt

Über HTTP oder HTTPS zeigt [markt.html](markt.html) öffentliche Inserate aus dem konfigurierten Supabase-Projekt. Zum Einstellen und für Direktnachrichten ist ein eigenes Konto nötig. Wenn die E-Mail-Bestätigung aktiv ist, den Link im Postfach öffnen und danach anmelden. Anzeigename, Foto, Beschreibung, PLZ und Ort sind öffentlich. Die optionale Strasse und die Merkliste bleiben auf diesem Gerät.

Der sichtbare Markt aktualisiert sich alle 30 Sekunden und bei der Rückkehr zum Tab. Die App lädt Nachrichten erst beim Aufruf der Chats und prüft sie dort alle acht Sekunden. Eingehende Nachrichten lassen den Entwurf im Eingabefeld stehen. Der Klick auf einen Namen im Produktfenster zeigt weitere verfügbare Inserate desselben Kontos.

Bei gesperrtem Browserspeicher bleibt die Seite in diesem Tab nutzbar. Beim Neuladen können die Sitzung und lokale Änderungen verloren gehen. Ist nur ein gespeicherter Eintrag beschädigt, überspringt die App diesen Eintrag. Das Anmeldefenster öffnet sich auch bei ausgefallener Angebotsabfrage. Zum Anmelden selbst braucht es eine Verbindung zu Supabase.

[Lokale Demo](markt.html?demo=1) startet als Lukas. Sie verwendet nur den Browserspeicher. Bestehende Demo-Inserate, Nachrichten und Konten werden nicht hochgeladen. Verwende in der Demo ausschliesslich Testdaten. Auch beim direkten Öffnen per Datei startet die Demo.

## Entwicklung und Tests

Mit `python -m http.server 3000` im Projektordner läuft die Seite lokal. Auch der lokale Server nutzt ohne `?demo=1` die konfigurierte Datenbank.

Für die Tests im Projektordner mit Node.js und npm ausführen

```sh
npm ci --prefix test
npm test --prefix test
```

Die Tests verwenden simulierte HTTP-Antworten und eine leere PGlite-Datenbank im Arbeitsspeicher. Der SQL-Test lädt das Schema und die bisherigen Migrationen, legt fiktive Unterhaltungen an und prüft anschliessend die Archivierung mit unterschiedlichen Rollen. Auth und Storage sind dort nachgebildet. Für die reinen JavaScript-Tests reicht `node --test test/market.test.mjs`.

## Bestehender Markt – Übergabe an INP

Die Website verwendet zum Entfernen eines Inserats die Funktion `archive_offer`. **Vor der Migration bleiben die bestehenden Inserate und Chats beim Klick auf «Entfernen» unverändert.** Ein GitHub-Push spielt die SQL-Datei nicht ein.

1. Auf TEST prüfen, dass das Schema bis einschliesslich `20261218072557_community_tools.sql` eingerichtet ist. Bei abweichendem Schema zuerst die Unterschiede klären. Das Grundschema und bereits verwendete Migrationen nicht erneut ausführen.
2. Mit zwei fiktiven Konten ein Inserat mit Foto und einen Chat mit Antwort anlegen. Dann auf TEST einmal [20261218140000_archive_offer.sql](supabase/migrations/20261218140000_archive_offer.sql) im SQL-Editor ausführen.
3. Als Anbieter das Inserat entfernen. Nach dem Neuladen müssen der Markt und die eigenen Angebote den Artikel ausblenden. Beide Beteiligten sollen Titel und Verlauf weiterhin sehen, aber keine Nachricht mehr senden können. Ein drittes Konto darf weder den Verlauf lesen noch einen neuen Chat dazu beginnen. Prüfen, dass das zugehörige Foto aus dem Speicher entfernt wurde.
4. Erst nach erfolgreicher Prüfung und Freigabe durch INP dieselbe Migration einmal auf PROD anwenden. Die Migration sperrt auch direkte Löschversuche alter Website-Versionen. Früher bereits gelöschte Nachrichten kann sie nicht wiederherstellen.

## Supabase für eine neue Installation

Der vorhandene Markt nutzt die Projekt-URL und den öffentlichen Publishable Key in `data.js`. Keine privaten Schlüssel im Frontend hinterlegen. Die SQL-Dateien beschreiben die Einrichtung eines leeren Projekts. Sie sind kein Update für bereits eingerichtete Tabellen.

1. In einem neuen Projekt `supabase.sql` einmal und danach die Dateien unter `supabase/migrations/` in zeitlicher Reihenfolge ausführen. Die Zugriffsregeln liegen in der Datenbank. Die App nutzt `offers`, `offer_messages`, `market_blocks` und den Bildspeicher `boerse-images`.
2. E-Mail und Passwort aktivieren. In Supabase Auth die Site-URL, erlaubte Weiterleitungen und die Passwortanforderungen einrichten. Die Registrierung erwartet mindestens zehn Zeichen, Gross- und Kleinbuchstaben sowie eine Ziffer.
3. Die Zieladresse in `supabase/functions/boerse-signup/index.ts` auf die eigene Startseite setzen und die Funktion mit der Konfiguration aus `supabase/config.toml` veröffentlichen.
4. Die neue Projekt-URL und den Publishable Key in `data.js` eintragen. Ein Git-Push der Website führt keine SQL-Skripte aus und veröffentlicht keine Edge Functions.

## Assistenzfunktionen für Gruppe 2

Unter **Suche in Alltagssprache** funktionieren einfache Synonyme und PLZ-Umkreise. Die Suche kann auf dem eigenen Gerät gespeichert werden. Die **Bildsuche** vergleicht das Suchfoto lokal mit bis zu zwölf aktuellen Titelbildern. Beim Erstellen eines Inserats kann man bis zu sechs Fotos hinzufügen, den Entwurf aus Foto und Stichworten übernehmen und die Fotoqualität prüfen.

Die Such- und Tauschvorschläge basieren auf Inseraten und Tauschwünschen. Die App zeigt Gegenartikel, Dreierketten mit Chatentwürfen, Übergabehinweise, einen lokalen Vergleich von zwei Schilderungen und einen Jahresrückblick an. Die Vorschläge lösen keine automatische Nachricht oder Dreierreservierung aus. Der zweiseitige Tausch nutzt weiterhin Supabase mit den vorhandenen Berechtigungen.

Übersetzungen und mögliche Gesichtshinweise benötigen passende Browserfunktionen. Fotos und private Chattexte werden nicht an externe KI-Dienste gesendet. Für diese Erweiterung ist keine neue Datenbankmigration nötig. Die bisherige Anmeldung, Inserate und Chats bleiben in ihrem Supabase-Projekt.

`node --test test/*.test.mjs` startet die bestehenden Markt- und Archivtests sowie die Assistenztests.
