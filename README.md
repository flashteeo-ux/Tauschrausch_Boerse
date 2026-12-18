# Release mit serverseitiger Anmeldung

Starte die Web-App über `npm start` mit Node.js 24 und konfiguriere die Variablen aus .env.example. Für Railway, Tests und Backup siehe [RELEASE.md](RELEASE.md). Die folgende Projektdokumentation beschreibt den bisherigen Client und das Datenmodell.

# Tauschrausch

Responsive Tauschbörse zum Tauschen und Verschenken ohne Geld. Die Standardansicht verwendet das gemeinsame Supabase-Projekt in Zürich. Auf dem Markt sind Inserate mit Foto, Anzeigename, PLZ und Ort öffentlich sichtbar. Für das Einstellen und den Direktchat ist ein Konto nötig.

## App starten

Starte im Projektordner einen statischen Webserver, beispielsweise mit `python -m http.server 3000`, und öffne [die lokale App](http://localhost:3000/). Die Website braucht keinen Build. Die öffentliche Supabase-URL und der Publishable Key stehen in `data.js`. Die Datenbank entscheidet mit Row Level Security, wer Daten ändern und Chats lesen darf.

Die Variante [mit lokalen Beispielartikeln](http://localhost:3000/?demo=1) startet als Lukas. Ihre Testkonten, Inserate und Chats bleiben im Browser. Verwende dort nur erfundene Angaben. Im gemeinsamen Markt erscheinen ausschliesslich Inserate aus Supabase.

## Supabase

Im Projekt **Tauschrausch** in Zürich sind die Tabellen und die Funktion eingerichtet. Die folgenden Schritte sind für ein neues Projekt gedacht.

1. Lege ein Projekt in **Central Europe (Zurich)** an. Aktiviere E-Mail und Passwort unter **Authentication → Sign In / Providers**. Stelle als Passwortregel mindestens 10 Zeichen, Gross- und Kleinbuchstaben sowie eine Ziffer ein. Die Edge Function prüft diese Vorgaben bei der Registrierung über die Website.
2. Führe [supabase.sql](supabase.sql) einmal im SQL Editor aus. Führe danach die Skripte in [supabase/migrations](supabase/migrations) in der Reihenfolge der Zeitstempel aus. Die App nutzt `offers` und `offer_messages`. Eine Anfrage oder die erste Nachricht der interessierten Person eröffnet den Chat. Die anbietende Person darf anschliessend antworten. Beim Löschen des Inserats werden seine Chats mitgelöscht.
3. Veröffentliche die Edge Function [boerse-signup](supabase/functions/boerse-signup/index.ts) mit der Konfiguration aus `supabase/config.toml`. Sie prüft den öffentlichen Standard-Key vor der Registrierung. Passe bei einem Domainwechsel die Zieladresse für die Bestätigung in der Funktion an.
4. Trage unter **Authentication → URL Configuration** die Website als Site URL und erlaubte Redirect URL ein. Für das Teamprojekt ist das [die Railway-Domain](https://tauschrauschboerse-production.up.railway.app/). Bei aktiver E-Mail-Bestätigung öffnest du den Link im Postfach und meldest dich anschliessend auf dem Markt an.
5. Setze in `data.js` die Projekt-URL und den öffentlichen Publishable Key aus **Connect** ein. Geheime Schlüssel gehören ausschliesslich auf den Server.

## Test mit zwei Konten

Melde dich in zwei getrennten Browserprofilen an. Veröffentliche mit Konto A ein Inserat und öffne es mit Konto B. Schreibe über **Nachricht senden** eine Anfrage und antworte mit A unter **Chats**. Der Chat nutzt Supabase Realtime. Alle acht Sekunden prüft die App zusätzlich den Stand. Ungelesene Nachrichten und Anfragen werden auf dem jeweiligen Gerät markiert. Nur A darf das Inserat bearbeiten oder löschen.

Die Merkliste und die optionale Strasse verbleiben auf dem jeweiligen Gerät. Pro Inserat können bis zu sechs verkleinerte Fotos im öffentlichen Supabase-Bucket `boerse-images` gespeichert werden. Zum Blättern über die Bilder wischen oder die Bildnummer anklicken.

## Tauschen und verschenken

1. A stellt zwei Gegenstände ein, B einen dritten. A öffnet das Inserat von B und wählt **Tausch anfragen**.
2. B öffnet **Anfragen → Gegenartikel wählen**, wählt beide Gegenstände bei A aus und sendet den Gegenvorschlag.
3. A bestätigt den Tausch. Supabase reserviert die drei Artikel und beendet konkurrierende Anfragen. Beim Verschenken kann B die Anfrage unmittelbar annehmen.
4. Beide klären den Treffpunkt im Chat und bestätigen anschliessend die Übergabe. Danach können beide eine Bewertung abgeben. Im Konto erscheinen die Anzahl verfügbarer, getauschter und verschenkter Artikel.
5. Das öffentliche Profil ist über das Inserat oder den Chat erreichbar. Blockieren verhindert neue Nachrichten und Tauschanfragen. Meldungen werden in `market_reports` zur Prüfung durch die Projektverantwortlichen gespeichert.

Die Filter verwenden die ungefähre Luftlinie zwischen Schweizer PLZ-Mittelpunkten. [GeoNames](https://download.geonames.org/export/zip/CH.zip) unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), auf Postleitzahl und Koordinaten reduziert. Für die Installation über das Browsermenü die HTTPS-Seite öffnen. Zum Laden und Bearbeiten der Daten ist eine Internetverbindung erforderlich.

Für **Passwort vergessen** muss Supabase den Zielort in den Redirect URLs erlauben. Öffne den Link aus der E-Mail auf dem Gerät, auf dem du das Passwort ändern möchtest.

## GitHub und Railway

Entwicklung auf `develop`, geprüfte Änderungen per Pull Request nach `main`.

Der Dienst **Tauschrausch_Boerse** im Projekt **unique-hope** liefert die statischen Dateien aus dem Hauptverzeichnis aus. Bei aktiviertem Auto-Deploy übernimmt Railway Änderungen am verbundenen Branch `main`. Datenbankänderungen und Edge Functions werden separat in Supabase veröffentlicht.
