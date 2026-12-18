# Tauschrausch

Responsive Tauschbörse zum Tauschen und Verschenken ohne Geld. Zum Ausprobieren das Repository herunterladen, entpacken und die Demo öffnen.

Öffne index.html im Browser. Die Demo startet als Lukas. Unter Konto kannst du dich abmelden und ein lokales Testkonto erstellen. Verwende ausschliesslich Testdaten. Über Konto und „Als Lukas ausprobieren“ kommst du zurück. Lokale Konten und Chats sind für alle mit Zugriff auf diesen Browser einsehbar.

## Weitere Inserate und Tauschvorschläge

Öffne den Campingrucksack und klappe «Weitere Inserate von Elena» auf. Du kannst ihr Skateboard ansehen und zum Rucksack zurückkehren. Die Liste verwendet die Konto-ID, damit gleichnamige Personen getrennt bleiben.

Öffne «Nachricht senden» und wähle «Tausch vorschlagen». Als Lukas kannst du zum Beispiel das Brettspiel auswählen. Als Anbieter kannst du in einem bestehenden Chat ebenfalls aus den Tauschangeboten der anfragenden Person wählen. Gratisartikel sind ausgeschlossen. Die Auswahl ergänzt den vorhandenen Nachrichtenentwurf. Erst «Senden» übermittelt den Text. Beide Seiten vereinbaren den Tausch weiterhin im Chat.

Mit `node --test test/trade.test.mjs` prüfst du die Auswahl und die Entwürfe lokal. Die Web-App lässt sich weiterhin direkt über `index.html` starten.

## Supabase für einen gemeinsamen Test

1. Ein leeres Supabase-Projekt in Zürich einrichten. supabase.sql einmal im SQL-Editor ausführen.
2. Bei Supabase Auth E-Mail und Passwort aktivieren. Serverseitig mindestens 10 Zeichen, Gross- und Kleinbuchstaben und Ziffern verlangen. Die Site-URL für Bestätigungsmails eintragen.
3. In data.js oben endpoint mit der Projekt-URL ohne abschliessenden Schrägstrich und publicKey mit dem Publishable Key befüllen. Keine geheimen Schlüssel einsetzen.
4. Die Website auf einem HTTPS-Host bereitstellen. Der Markt ist dann leer. Mit zwei Testkonten Inserate erstellen, gegenseitig schreiben und die Zugriffsrechte testen. Ein neuer Chat entsteht mit der ersten Nachricht. Der Chat aktualisiert sich alle acht Sekunden, wenn kein Entwurf offen ist.

Die Merkliste und die private Strasse verbleiben im Browser. Fotos liegen für den Prototyp verkleinert beim Inserat. Vor grösserem Einsatz sind Speicher für Bilder, Seitennavigation, Moderation und eine Prüfung von Datenschutz und Nutzungsbedingungen nötig. Getauscht wird per Absprache im Chat.
