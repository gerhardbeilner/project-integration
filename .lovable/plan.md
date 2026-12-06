# Mehr Bewerber zu aktiven Mitarbeitern

## Empfehlung
Bewerbung = sofort Portal-Zugang. Keine Hürde vor dem Portal (kein Calendly-Termin, kein Fragebogen davor).

```text
Bewerbung -> Konto automatisch angelegt -> Mail + SMS mit Login-Link
          -> 1 Klick: im Portal (Magic-Link, Passwort optional ändern)
          -> erster Auftrag / Ansprechpartner im Chat
          -> Telefontermin (Calendly/Anruf) nur optional für Rückfragen
```

Warum: Jeder Schritt vor dem Portal kostet 30–50 % der Bewerber. Fragen und Bedingungen klären wir im Portal (Chat, kurzer Willkommens-Schritt), wenn der Bewerber schon „drin“ ist.

Zielwerte: 1000 Bewerber -> 600+ eingeloggt -> 300 aktiv.

## Ablauf und Nachrichten
1. **Sofort nach Bewerbung** (Mail + SMS): Eingangsbestätigung, Login-Link, Hinweis „Passwort bitte direkt ändern“, Portal-Adresse.
2. **Nicht eingeloggt nach 2 h / 24 h / 72 h:** Erinnerung per Mail und SMS (SMS nur bei 2 h und 24 h).
3. **Eingeloggt, aber kein Auftrag begonnen nach 24 h / 72 h:** Erinnerung mit Link direkt zum ersten Auftrag.
4. **Zusage:** eigene Zusage-Mail + SMS (gibt es bisher nicht).
5. **Inaktiv seit 7 Tagen:** Reaktivierungs-Nachricht.
6. Calendly bleibt als optionaler Knopf „Rückfragen? Termin buchen“. Bestehende Calendly-Erinnerungen (kein Termin / nicht erschienen) laufen nur noch für Firmen, die Calendly ausdrücklich als Pflicht eingestellt haben.

Alle Nachrichten haben die jeweilige Firma als Absender (Mail wie bisher, SMS mit dem Firmennamen).

## SMS über seven.io
- Pro Firma im Admin einstellbar: SMS an/aus, Absendername (max. 11 Zeichen).
- Jede SMS wird protokolliert und ist im SMS-Bereich sichtbar. Abmeldung per „STOP“ wird beachtet.
- Nachts (21–8 Uhr) gehen keine SMS raus, sie werden morgens verschickt.

## Messung
In der Statistik ein Trichter pro Firma: Bewerbung -> Login -> erster Auftrag -> aktiv. So sehen wir, wo Bewerber hängen bleiben.

## Technische Details
- Prüfen, wie applications.ts heute Konten anlegt (Mail-Weg) und das pro Firma zum Standard machen; Magic-Link-Token für den Ein-Klick-Login.
- Neue Erinnerungsstufen in send-application-reminders (not_logged_in_2h/24h/72h, no_task_started_24h/72h, inactive_7d, offer_sent); Calendly-Stufen hinter einer Firmeneinstellung.
- SMS-Versand serverseitig über die seven.io-API, Schlüssel als Server-Geheimnis; Tabellen: sms_outbound (Protokoll), Firmenfelder sms_enabled, sms_sender_name; Opt-out-Liste.
- Additive SQL-Migration in supabase/manual-migrations (eigener Server).
- Tests für Erinnerungs-Zeitpunkte, Ruhezeiten und Opt-out.

## Offen
- Sie legen ein seven.io-Konto an und geben den API-Schlüssel frei.
