# Tauschrausch mit zwei Agenten testen

Öffne den Ordner `Tauschrausch_Boerse` in Codex. Kopiere den folgenden Auftrag in einen neuen Chat.

> Starte genau die beiden Projektagenten `funktionstest` und `rollenpruefung` parallel. Nutze den Prüfplan aus TESTING.md. Lass beide zuerst unabhängig testen. Sende danach jedem Agenten den Bericht des anderen zur Gegenprüfung. Nutze dieselben zwei Agenten erneut. Kläre Widersprüche mit einem gezielten Wiederholungstest und lass ungeklärte Fälle offen. Fasse die Ergebnisse mit Belegen, Testumgebung und Grenzen zusammen. Ändere keinen Produktcode.

| Agent | Erste Runde | Gegenprüfung |
| --- | --- | --- |
| [funktionstest](.codex/agents/funktionstest.toml) | Unit-Tests, Bedienung, Speichern und Chat | Welche Folgen haben die Zugriffsregeln für A, B und C in der App? |
| [rollenpruefung](.codex/agents/rollenpruefung.toml) | SQL-Regeln, Eigentum und private Nachrichten | Ist ein Fehler in der Anzeige, in der Speicherung oder bei den Rechten entstanden? |

Der Hauptagent verteilt die Berichte erst nach beiden unabhängigen Prüfungen. Beide prüfen alle Abweichungen und je einen erfolgreichen Fall der anderen Seite. Ein Codevergleich und ein ausgeführter Wiederholungstest werden getrennt ausgewiesen. Bei unterschiedlichem Git-Stand zuerst den geprüften Stand klären. Keine Wiederholung doppelt zählen.

## Prüfplan

Arbeite mit fiktiven Konten und eigenen Testdaten. A bietet einen Rucksack an, B interessiert sich dafür, C ist unbeteiligt. Für echte Mehrbenutzertests braucht es getrennte Sitzungen auf einem freigegebenen TEST-System. Die Demo teilt den lokalen Browserspeicher und kann keine Vertraulichkeit zwischen Konten nachweisen.

1. **Unit-Tests** mit Node.js vom Projektordner aus ausführen.

   ```sh
   node --test --experimental-test-coverage test/trade.test.mjs
   ```

   Nur die im Bericht ausgewiesenen Quelldateien zählen. Eine leere Dateiliste liefert keine verwertbare Abdeckung.

2. **Integration** mit gültigen und ungültigen Eingaben testen. Prüfen, was beim Speichern, Nachladen und Kontowechsel erhalten bleibt. Für die Rechteprüfung das Schema in einer isolierten Testdatenbank verwenden. Bei lokal nachgebildetem `auth.uid()` diesen Umstand im Ergebnis nennen.

   | Fall | Erwartung |
   | --- | --- |
   | R1 | Gast darf gemäss aktuellem Schema Angebote lesen. Schreiben und private Chats sind gesperrt. Die öffentlichen Felder mit dem Team abstimmen. |
   | R2 | A darf eigene Angebote bearbeiten und entfernen. B darf weder das Angebot ändern noch A als Eigentümer eines neuen Angebots eintragen. |
   | R3 | B beginnt den Chat, A antwortet. Beide sehen die Nachrichten. C kann sie weder lesen noch ergänzen oder mit fremder Absender-ID senden. Der Anzeigename ist frei wählbar. |
   | R4 | Nach dem vorgesehenen Ablauf kann A ohne vorherige Anfrage von C keinen Chat zu seinem eigenen Inserat mit C beginnen. |
   | R5 | Nach dem Entfernen verschwindet das Inserat aus dem Markt. Der bisherige Verlauf bleibt für A und B lesbar. Neue Chats zum entfernten Inserat sind gesperrt. |
   | F1 | B tippt einen Entwurf. A sendet eine Nachricht. Nach dem nächsten Abruf bleibt Bs Entwurf erhalten. B leert den Entwurf. Spätestens beim folgenden Abruf ist die Nachricht ohne erneutes Öffnen sichtbar. |

3. **End-to-End** im Browser bei 375 und 1280 Pixeln prüfen. A registriert sich, lädt ein Testfoto hoch und veröffentlicht den Rucksack. B findet ihn nach dem Neuladen, schreibt A und sieht die Antwort. C sieht den Chat nicht. A entfernt den Rucksack. Beide Beteiligten öffnen den bisherigen Chat erneut. Anmeldung, Abmeldung und Sitzung nach Neuladen mitprüfen.
4. **Performance** vom Klick auf «Veröffentlichen» bis zur sichtbaren Bestätigung messen. Fünf vergleichbare Durchläufe pro Umgebung mit demselben Testbild durchführen. Einzelwerte, Median und Spannweite in Millisekunden angeben. Demo und TEST getrennt auswerten.
5. **Usability** mit einer neuen Testperson prüfen. Gib ihr ohne Klickanleitung die Aufgabe «Biete den Rucksack an und finde heraus, ob er gespeichert wurde.» Nur anonymisierte Beobachtungen zu Rückfragen, Zögern und erkannten Bestätigungen festhalten.

Jeder Bericht nennt Git-Stand, Umgebung, Fall, Soll, Ist, Beleg, Gegenprüfung und Status. Verwende «bestanden», «fehlgeschlagen» oder «offen». Niemals Passwörter, Tokens oder private Nachrichten in den Bericht übernehmen.

## Erster lokaler Prüflauf auf `b0a1e17`

| Prüfung | Bestanden | Fehlgeschlagen |
| --- | ---: | ---: |
| Vorhandene Unit-Tests | 4 | 0 |
| Demo mit simuliertem DOM und Browserspeicher | 13 | 2 |
| Lokale SQL-Prüfung mit PGlite und nachgebildeten Rollen | 16 | 2 |
| **Total** | **33** | **4** |

Die 33 zusätzlichen Testfälle liefen in isolierten Testumgebungen. Die 15 Demo-Fälle wurden zweimal ausgeführt und je einmal gezählt. Der Node-Befehl wiederholt die vier Unit-Tests. Mit der ergänzten Dateizuordnung meldet Node.js 26.13.0 für `trade.js` 24 von 24 Zeilen, 24 von 24 Verzweigungen und 5 von 5 Funktionen. Für `app.js` und `data.js` wurde keine Codeabdeckung gemessen.

Die Gegenprüfung am Code ergab drei Probleme.

- **R5 ist zweimal fehlgeschlagen.** In der Demo sahen beide nach dem Entfernen 0 statt 1 Chat. Die Nachrichten blieben gespeichert, aber [die Chatliste](app.js#L121) blendete sie aus. In der SQL-Prüfung sah B 0 statt 2 Nachrichten, weil [der Fremdschlüssel](supabase.sql#L17) sie mit dem Inserat löschte.
- **R4 ist fehlgeschlagen.** Die [Schreibregel](supabase.sql#L36-L38) erlaubte A die erste Nachricht an C bei bekannter Konto-ID. C hatte keine Anfrage gestellt. C erhielt dadurch keinen Zugriff auf den Chat von A und B.
- **F1 ist fehlgeschlagen.** Nach dem Leeren des Entwurfs sah B 2 statt 3 Nachrichten. [Die Aktualisierung](app.js#L244-L249) hatte die neue Anzahl bereits übernommen. Erst nach erneutem Öffnen erschien die gespeicherte Nachricht.

Offen bleiben der Browserablauf mit echten getrennten Supabase-TEST-Sitzungen, der Foto-Upload, die Zeitmessung und der Test mit einer Person. Die lokale Prüfung ist keine Freigabe für den Produktivbetrieb.

Grundlagen sind der [Testing-Leitfaden der Schule](https://ictbz.gitbook.io/blj-artificial-intelligence/projektarbeit/testing) und die [Codex-Dokumentation zu Projektagenten](https://learn.chatgpt.com/docs/agent-configuration/subagents).
