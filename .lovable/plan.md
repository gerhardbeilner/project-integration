# Aufräumen: Landing Pages, To-Do, Postfach, SMS, Automatische Mails

## 1. Landing Pages zeigen „Die Seite ist gerade nicht erreichbar“
Diese Seite kommt vom Landing-Server selbst. Er zeigt sie nur, wenn er die Seitendaten nicht vom Backend laden kann (Zugangsdaten zum Backend fehlen in seiner Konfiguration, oder das Backend ist für ihn gesperrt/nicht erreichbar). Der Server läuft also, findet aber keine Daten. Die genaue Ursache kann ich von hier nicht sehen.

Schritte:
- Zuerst Diagnose: ich gebe dir 3 Befehle für den Landing-Server (Log ansehen, Konfiguration prüfen, Test-Abruf zum Backend). Die Ausgabe schickst du mir.
- Im Portal-Deploy wird der Sync so angepasst, dass er die Backend-Zugangsdaten immer mitschickt und danach selbst prüft, ob eine Seite ausgeliefert wird (sonst klare Warnung statt „live“).
- Die Statusspalte „live“ in der Landing-Liste prüft künftig, ob die Seite wirklich Inhalt zeigt, nicht nur, ob der Server antwortet.

## 2. To-Do-Seite
Empfehlung: nicht löschen, aber stark verkürzen.
- Nur noch Punkte, die wirklich etwas blockieren (rot), gruppiert pro Firma: eine Zeile pro Firma mit „3 offene Punkte“, aufklappbar.
- Hinweise (Logo, Foto, eigener Absender) standardmäßig ausgeblendet, per Schalter „Hinweise anzeigen“.
- Archivierte Firmen erscheinen nicht.
- Menüpunkt rutscht von ganz oben nach unten unter „Einstellungen“.

## 3. Postfach
- Oben nur noch drei Reiter: Alle / Gesendet / Empfangen. „E-Mails, Kontaktanfragen, Leads, Mitarbeiter, Ungelesen“ fallen weg (Ungelesen bleibt als Punkt an der Nachricht sichtbar).
- Alle Fächer lassen sich löschen, auch die vorhandenen (Keine Antwort, Call, Arbeitsvertrag erhalten, Tot). Vor dem Löschen kommt eine Rückfrage; die Mails selbst bleiben erhalten, nur die Zuordnung zum Fach fällt weg.

## 4. SMS
Dein altes SIM-Modul (Nummern, Zuweisung an Mitarbeiter, Codes empfangen) ist noch da. Es steht nur unter der langen neuen Firmenliste und ist deshalb kaum zu finden.

Neuer Aufbau der SMS-Seite mit drei Reitern:
- **Nachrichten**: ein Posteingang wie ein Chat. Links Liste der Gespräche (Nummer/Name, Firma, letzte Nachricht), rechts Verlauf mit gesendeten und empfangenen SMS, unten Eingabefeld zum Senden. Oben Knopf „Neue SMS“.
- **SIM-Modul**: das alte Modul unverändert in der Funktion (Nummern, Zuweisung, Codes), nur aufgeräumt.
- **Einstellungen**: pro Firma eine kompakte Tabellenzeile (Firma · Absendername · Empfangsnummer · an/aus) mit einem gemeinsamen Speichern, statt zwei Karten pro Firma. Klar beschriftet, ob SMS für die Firma an oder aus ist.

## 5. Automatische Mails und Fragen-Strecke trennen
- Fragen-Strecke bekommt einen eigenen Menüpunkt unter „Bewerbungen“, weil es ein Bewerbungsweg ist.
- „Automatische Nachrichten“ (Mail + SMS) zeigt pro Nachricht eine Karte: Name, wann sie rausgeht, Kanal (Mail/SMS), Status als deutliches Etikett „Aktiv“ (grün) oder „Aus“ (grau) plus Schalter, und „Vorlage ansehen“ öffnet den Text als Vorschau.
- Die Calendly-Erinnerungen (kein Termin, vor Interview) stehen in einem eingeklappten Bereich „Calendly (derzeit nicht genutzt)“.
- Der Verlauf bleibt unten.

## 6. Neue Server: meine Einschätzung (kein Bau in diesem Schritt)
Mit 50 Credits ist das machbar, weil die Einrichtung über fertige Skripte läuft, die du auf den Servern ausführst; ich muss dafür kaum Code schreiben. Aufwand für mich: Befehle zusammenstellen und Fehler auswerten.
Wichtig: Die Daten (Konten, Bewerber, Chats) müssen vom alten Backend umgezogen werden, das ist der riskante Teil. Empfehlung: erst Punkt 1 reparieren und die Änderungen hier testen, danach in einem eigenen Schritt umziehen. Der 4. Server eignet sich als Backup-Server (ist in der Planung ohnehin vorgesehen und darf nie von den anderen erreichbar sein).

## Technische Details
- Landing-Fehler: `landing-server/server.js` `sendUnavailable(degraded=true)` → `loadLandingState` findet kein `SUPABASE_URL`/`SUPABASE_PUBLISHABLE_KEY` oder der Abruf scheitert. Prüfen: `journalctl -u landing* -n 50`, Env-Datei des Dienstes, `curl` auf `$SUPABASE_URL/rest/v1/` vom Landing-Server (Port-Guard erlaubt evtl. nur die Portal-IP auf 8000/8443). `scripts/sync-landing-server.sh` um Env-Übergabe und Smoke-Test erweitern.
- To-Do: `src/routes/admin.todo.tsx` Gruppierung pro Tenant, Filter `severity`, archivierte ausschließen; Sidebar-Reihenfolge in AdminLayout.
- Postfach: `src/routes/admin.postfach.tsx` Reiter auf all/sent/received; Löschen der Standard-Fächer erlauben (Schutz-Flag entfernen), Zuordnungen per Kaskade/Update löschen, Nachrichten unberührt.
- SMS: `src/routes/admin.sms.tsx` in Tabs aufteilen; neue Komponente Gesprächsansicht aus `sms_outbound` + `sms_inbound`, gruppiert per `phoneTail`; Senden über neue Server-Funktion mit Admin-Check, Absender wie bisher; `CompanySmsSettings` als Tabelle.
- Automatische Mails: Fragen-Strecke in eigene Route `admin.fragen-strecke.tsx`; Vorlagen-Vorschau aus den vorhandenen Texten in `src/lib/portal-reminders.ts`/Mail-Templates, keine Logikänderung.
- Keine Datenbank-Schemaänderung außer evtl. Entfernen eines Schutzes für Standard-Fächer (additive manuelle Migration).
