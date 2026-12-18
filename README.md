# Tauschrausch

Responsive Tauschbörse zum Tauschen und Verschenken ohne Geld. Zum Ausprobieren das Repository herunterladen, entpacken und die Demo öffnen.

Öffne `index.html` im Browser. Auf der Startseite führt «Zur Tauschrausch-Website» zum bisherigen Markt unter `markt.html`. «Flyer ansehen» öffnet das Poster im Querformat, «Posts ansehen» den Instagram-Beitrag im Hochformat. «Video abspielen» und das Vorschaubild starten den 24 Sekunden langen Werbespot. Mit dem Kreuz, Escape oder einem Klick neben das Bild oder Video schliesst du die Ansicht und stoppst die Wiedergabe.

Im Markt startet die Demo als Lukas. Unter Konto kannst du dich abmelden und ein lokales Testkonto erstellen. Verwende ausschliesslich Testdaten. Über Konto und „Als Lukas ausprobieren“ kommst du zurück. Lokale Konten und Chats sind für alle mit Zugriff auf diesen Browser einsehbar.

## Supabase für einen gemeinsamen Test

1. Ein leeres Supabase-Projekt in Zürich einrichten. supabase.sql einmal im SQL-Editor ausführen.
2. Bei Supabase Auth E-Mail und Passwort aktivieren. Serverseitig mindestens 10 Zeichen, Gross- und Kleinbuchstaben und Ziffern verlangen. Die Site-URL für Bestätigungsmails eintragen.
3. In data.js oben endpoint mit der Projekt-URL ohne abschliessenden Schrägstrich und publicKey mit dem Publishable Key befüllen. Keine geheimen Schlüssel einsetzen.
4. Die Website auf einem HTTPS-Host bereitstellen. Der Markt ist dann leer. Mit zwei Testkonten Inserate erstellen, gegenseitig schreiben und die Zugriffsrechte testen. Ein neuer Chat entsteht mit der ersten Nachricht. Der Chat aktualisiert sich alle acht Sekunden, wenn kein Entwurf offen ist.

Die Merkliste und die private Strasse verbleiben im Browser. Fotos liegen für den Prototyp verkleinert beim Inserat. Vor grösserem Einsatz sind Speicher für Bilder, Seitennavigation, Moderation und eine Prüfung von Datenschutz und Nutzungsbedingungen nötig. Getauscht wird per Absprache im Chat.
