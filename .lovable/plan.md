# Nächste Runde: Startauftrag, Calendly-Reste, Mitarbeiter-Portal

## Stand heute (geprüft)
- Nach der Freischaltung kann jeder Mitarbeiter unter „Termine" selbst Termine buchen (Datum + Uhrzeit, bis zu 3 im Voraus). Aufträge selbst sieht er aber nur, wenn du sie ihm zuweist. Es gibt keine Liste „freie Aufträge".
- Calendly-Reste stehen noch in: Partnerfirmen, Lead-Mailing (Texte/Platzhalter), Vermittlung, Statistiken, Landing-Funnel-Karte, Personen-Detail, Bewerbungen, Automatische Mails, Calendly-Admin-Seite, alte Seiten für Interview/Terminbuchung/Fragen.

## 1. Startauftrag (automatisch)
- Pro Firma legst du einmal einen Startauftrag fest (Auswahl aus den vorhandenen Aufträgen).
- Wenn du jemanden freischaltest, bekommt er diesen Auftrag sofort zugewiesen, nur einmal, auch wenn du mehrmals freischaltest.
- Die Freischaltungs-SMS und -Mail verlinken direkt auf diesen Auftrag.
- Ist kein Startauftrag festgelegt, läuft alles wie bisher und du bekommst einen Hinweis.

## 2. Calendly komplett entfernen
- Admin-Menüpunkt und Seite Calendly weg, Felder in Partnerfirmen und Lead-Mailing raus bzw. durch „Portal-Link" ersetzen.
- Statistiken/Funnel: Termin-/Interview-Kennzahlen durch die neuen Stufen ersetzen (Bewerbung → Portal betreten → Onboarding → Freigeschaltet → erster Auftrag).
- Alte Interview-/Termin-/Fragen-Seiten bleiben nur als Weiterleitung zum Login.
- Alte Daten in der Datenbank bleiben, nur keine Anzeige/Nutzung mehr.

## 3. Mitarbeiter-Portal – Conversion-Ideen
- Dashboard als klare Checkliste „Noch 2 Schritte bis zu deinem ersten Auftrag" mit Fortschrittsbalken.
- Vertrag: sofort sichtbar, 1 Klick unterschreiben; fehlende Firmendaten blockieren nie den Bewerber.
- Ausweis: Upload direkt vom Handy (Kamera), klare Beispielbilder.
- Nach Ausweis-Upload: Hinweis „Wir prüfen dich – meist innerhalb weniger Stunden" + SMS an dich (Admin), damit du schnell freischaltest.
- Erinnerungen per SMS/Mail: 2 h, 24 h, 72 h nach Bewerbung ohne Login; 24 h ohne Vertrag; 24 h ohne Ausweis (8–21 Uhr).
- Chat-Willkommensnachricht automatisch beim ersten Login („Hallo Max, ich bin dein Ansprechpartner …").
- Verdienst-Vorschau auf dem Dashboard („Dein erster Auftrag: ca. XX €").
- Mobile zuerst: alle Onboarding-Seiten auf Handy prüfen.

## 4. Zum Schluss
- Neue Website pro Firma mit Animation „Bewerbung wird geprüft" (eigene Runde).
- Server-Neuaufbau.

## Technische Details
- Startauftrag: Feld `start_task_id` pro Tenant, beim Freischalten `task_assignments` anlegen (idempotent), Link in Freischaltungs-SMS.
- Calendly: Spalten bleiben in der DB (additiv, nichts droppen), nur UI/Server-Code entfernen; `admin.calendly.tsx` und `calendly.functions.ts` entfernen, Typen unberührt.
- Reminder-Stufen in `src/lib/portal-reminders.ts` erweitern, Tests ergänzen.
