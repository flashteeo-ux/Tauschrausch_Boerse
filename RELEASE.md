# Tauschrausch · Release und Betrieb

## Stand

Der Release verwendet Supabase in Zürich über einen Server unter derselben Domain. Browser-Skripte erhalten keine API-Schlüssel und die Anmeldetoken bleiben in HttpOnly-Cookies. Bei HTTPS sind die Cookies zusätzlich Secure. Schreibanfragen prüfen die Herkunft. Der Server lässt bekannte Pfade zu und ruft Supabase mit dem jeweiligen Nutzerkontext auf, damit RLS wirksam bleibt. Der Chat wird alle acht Sekunden bei sichtbarem Tab aktualisiert. Der Fotodialog nimmt bis zu sechs Bilder auf und zeigt das Titelbild an.

Die Migration 20261218134000_moderation_audit.sql wurde im bestehenden Supabase-Projekt angewendet. Sie erfasst künftige Statuswechsel von Meldungen und Sichtbarkeitsänderungen in einer privaten Tabelle. Beide Trigger sind aktiv. Reguläre Nutzer und Gäste haben kein Leserecht. Es wurden keine Bestandszeilen geändert. Bei unerwarteten Verzögerungen die beiden Trigger in einer neuen Migration deaktivieren und den Audit-Verlauf behalten.

## Railway

Node.js 24 LTS verwenden. Anmelde- und Recovery-Weiterleitungen müssen auf die tatsächliche HTTPS-Domain zeigen. Den fest hinterlegten Signup-Redirect in supabase/functions/boerse-signup/index.ts beim Wechsel der Domain mitaktualisieren. Unter Supabase Auth auch diese Domain als erlaubtes Weiterleitungsziel eintragen.

Railway verwendet npm start und /healthz. SUPABASE_URL und SUPABASE_PUBLISHABLE_KEY als Diensteinstellungen hinterlegen. APP_ORIGIN ist bei einer eigenen Domain explizit zu setzen. Bei lokaler Prüfung mit Unternehmensproxy kann node --use-env-proxy server.mjs verwendet werden. Für den Host ist kein privilegierter Supabase-Schlüssel nötig. /healthz überwacht den Node-Prozess. Ein zweiter Check auf /api/rest/v1/offers?select=id&limit=1 überwacht die lesende Supabase-Verbindung. Serverfehler erscheinen als JSON mit Status und Request-ID ohne Nutzerdaten.

Vor einer Freigabe npm run check und sh db-test.sh ausführen. In der HTTPS-Umgebung danach Anmeldung, Galerie, Rechte, Kontowiederherstellung und Chat mit getrennten Testkonten prüfen. Bei einer fehlerhaften Auslieferung das zuvor geprüfte App-Deployment wieder aktivieren. Die additive Audit-Migration ist mit der bisherigen App kompatibel.

## Backups und Datenschutz

backup.sh erstellt eine verschlüsselte Sicherung des fachlichen Schemas public und private. Es benötigt PostgreSQL-17-Clientwerkzeuge, age, einen TLS-verifizierten PGSERVICE und ein geschütztes Ziel. Die Sicherung enthält personenbezogene Daten. Der private Entschlüsselungsschlüssel gehört getrennt vom Speicher in die Verwaltung der Projektverantwortlichen.

Als eigener Sicherungsschritt gehören Supabase Auth, Konfiguration, Edge Functions und die Storage-Objekte dazu. Datenbank-Dumps enthalten keine Objektdateien. Für Vollständigkeit die verfügbaren Plattformbackups und die Objektkopie im selben Zeitfenster sichern. Einen täglichen Zeitplan und 14 Tagesstände als Ausgangspunkt verwenden. Monatlich in einer isolierten Umgebung wiederherstellen und IDs, referenzierte Medien, RLS, Anmeldung und abgeschlossene Tausche prüfen. Für den Test-Container wurde eine Wiederherstellung geprüft. Das Skript ist für die Zielumgebung vorbereitet, der Produktionsjob und ein vollständiger Storage-Restore sind offen.

Öffentlich hochgeladene Inseratbilder dürfen keine privaten Dokumente enthalten. Bereits verteilte Bild-URLs können nach dem Ausblenden eines Inserats weiter abrufbar sein. Für private Belege braucht es einen separaten Bucket mit strengen Zugriffsregeln. Freigaben und Löschfristen sind mit den Projektverantwortlichen abzugleichen. Die E-Mail für Datenschutzanfragen und die vollständigen Aufbewahrungsfristen gehören vor der allgemeinen Freigabe in die Website.

## Sicherheitsprüfung und Grenzen

Die Codex-Security-Scan-Skill ist verfügbar. Die Werkzeuge und der Startkontext für einen verwalteten Standard-Scan fehlen in dieser Sitzung. Die erfolgte Prüfung war ein defensiver Quellcode- und Rechtecheck mit Supabase-Abfragen und lokalen Tests. Die neue Cookie-Schicht setzt RLS voraus. Vorher öffentlich benutzte Zugriffspfade bestehen für die bisherige App weiter. Geprüft wurden Browser-Schlüssel, Cookie-Schutz, Pfadbegrenzung, Schreibherkunft, private Audit-Rechte und das Weiterreichen der Nutzerrolle. Vollständige Freigabe erfordert HTTPS-Browserläufe, kontrollierte Lasttests und eine Prüfung des alten Clients. Der Produktionsstand in Railway war über das verbundene Konto nicht erreichbar. GitHub-Schreibzugriff war nicht verfügbar.


## Durchgeführte Prüfungen

Live-Supabase über den neuen Server geprüft. Anmeldung mit bestehendem Testkonto, anschliessendes Neuladen des Browsers und Abmeldung bei 390 px. Abruf erlaubter Tausch- und Nachrichtenlisten, Upload eines kleinen JPEG, Abruf und anschliessendes Löschen im Storage. Galerie mit sechs Bildern, Entfernen, Speichern, Neuladen und Bearbeiten in der Demo geprüft. Auf der isolierten Datenbank wurden alle Migrationen, zwei Anfragen zum selben Artikel, der Moderationstrigger und die Wiederherstellung eines Dumps ausgeführt.
