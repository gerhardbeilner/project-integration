# Portal auf einen Bewerbungsweg umstellen (nur „Sofort ins Portal" per Mail)

## Entscheidung
Calendly und Fragen-Strecke werden für neue Bewerbungen komplett entfernt. Es gibt nur noch einen Weg:

```text
Bewerbung (3–4 Felder) → 3-Sek.-„Prüfung" → „Bewerbung angenommen" + Zugangsdaten
→ Mail + SMS sofort → Portal → Vertrag → Ausweis → Einführung
→ „Bereit zur Freischaltung" (du) → Freischaltungs-Mail/SMS → Startauftrag buchen
```

Alte Konten, Chats, Postfach, Verträge, Ausweise und alte Termin-/Interview-Stände bleiben erhalten (nur als Historie).

## 1. Calendly und Fragen-Strecke entfernen
- Landing-Generator: Auswahl des Bewerbungswegs entfällt, jede Landing nutzt fest „Sofort ins Portal".
- Bestehende Landings mit Calendly oder Fragen-Strecke werden per SQL auf den Mail-Weg umgestellt.
- Admin-Seiten „Fragen-Strecke", Calendly-Einstellungen, Interview-/Termin-Bereiche und zugehörige Erinnerungen entfernen.
- Öffentliche Fragebogen-Seite und Quiz-Schnittstelle: alte Links leiten ins Portal-Login statt Fehlerseite.
- Alle Mails, SMS und Zeitpläne mit Calendly-/Interview-Bezug entfernen; Auftragstermine bleiben unberührt.
- SQL für den Backend-Server: alte Calendly-/Interview-Zeitpläne abschalten.

## 2. Alte Landing-Page-Themes
- Alle bisherigen Themes (site-1…25, theme-…) und der Baukasten werden für neue Seiten nicht mehr angeboten.
- Zuerst wird geprüft, welche noch live geschalteten Landings ein Theme brauchen. Diese laufen weiter, bis du sie archivierst; danach werden die Theme-Dateien gelöscht.
- Neu: pro aktiver Firma eine eigene, professionelle Website (nach Vorbild testfabrik.tv / pointview) – die erste bauen wir nach dem Deploy zusammen, sobald du die Firma nennst.

## 3. Was noch fehlt (aus den bisherigen Gesprächen)
- Bewerbungsformular: 3-Sekunden-Prüfanimation und Seite „Bewerbung angenommen" mit Hinweis auf Mail/Spam-Ordner.
- Zweite Mail „Wichtige Informationen für Ihren Start" (Schritt-für-Schritt), wie bei der Konkurrenz.
- SMS direkt nach der Bewerbung (Twilio) – Test mit echtem Twilio-Konto steht noch aus.
- Startauftrag: Mitarbeiter sehen bisher nur zugewiesene Aufträge. Neu: nach Freischaltung steht ein Startauftrag oben, mit einem Klick buchbar; Freischaltungs-Mail/SMS verlinkt darauf.
- Erinnerung nach 24 Std., wenn Vertrag oder Ausweis fehlen (8–21 Uhr).
- To-Do-Seite und Anruf-Liste: sind aus dem Menü raus, Code wird nun ganz entfernt (Daten bleiben).
- Portal-Login für Bewerber: Passwortänderung beim ersten Login empfehlen, nicht erzwingen.

## 4. Komplettprüfung danach
- Testbewerbung auf einer Landing durchspielen: Mail, SMS, Login, Vertrag, Ausweis, Freischaltung, Startauftrag.
- Prüfen, dass alte Mitarbeiter und Chats unverändert funktionieren.
- Dann Deploy-Befehl und SQL-Schritte für den Backend-Server.

## Technische Details
- Entfernen: `admin.fragen-strecke.tsx`, `fragen.$token.tsx` (→ Redirect), `api/public/quiz.ts`, Quiz-Zweig in `api/public/applications.ts`, Calendly-Felder in `admin.settings.tsx`/Generator; 44 Dateien mit Calendly-Bezug durchgehen.
- Migration in `supabase/manual-migrations`: `booking_mode` → `email` für alle Landings, Calendly-Cron-Jobs deaktivieren (additiv, transaktional).
- Themes: Abfrage der live Landings mit `theme`; Theme-Assets und Tests (`premium-theme-standard.test.ts`) nur entfernen, wenn keine live Landing mehr betroffen ist.
- Startauftrag: Flag `is_starter` an Auftragsvorlagen, Selbstbuchung nur für freigeschaltete Mitarbeiter, Test für die Buchungsregel.
- AGENTS.md-Regeln zu Fragen-Strecke/Calendly/Themes anpassen.
