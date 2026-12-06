# Mehr Bewerber zu aktiven Mitarbeitern

## Hauptweg (neu, Standard für alle Firmen)
```text
Bewerbung auf Landing Page
  -> Konto wird sofort angelegt
  -> Danke-Seite zeigt: Portal-Link (/login), E-Mail, generiertes Passwort,
     Hinweis "Bitte Passwort nach dem ersten Login ändern", Knopf "Jetzt einloggen"
  -> gleiche Zugangsdaten sofort per Mail + SMS (auch abends/nachts)
  -> im Portal: Onboarding (Arbeitsvertrag, Ausweis/WebID)
  -> Freischaltung durch Admin -> erste Aufträge
  -> Rückfragen und Telefonate werden im Portal-Chat geklärt
```
- Fragebogenstrecke bleibt als zweiter Weg erhalten, pro Firma einstellbar, damit wir beide Wege vergleichen können.
- Calendly bleibt technisch unverändert, wird aber standardmäßig nicht genutzt.

## Nachrichten (Mail + SMS, Absender immer die jeweilige Firma)
1. **Eingangsbestätigung mit Zugangsdaten**: sofort, rund um die Uhr.
2. **Nicht eingeloggt** nach 2 h, 24 h und 72 h.
3. **Eingeloggt, Onboarding offen** (Vertrag nicht unterschrieben oder Ausweis fehlt) nach 24 h und 72 h, mit Link direkt zum offenen Schritt.
4. **Freigeschaltet ("Zusage")**, sobald der Admin den Mitarbeiter auf „Angenommen“ setzt: „Willkommen im Team, Ihr erster Auftrag wartet“ plus Link.
5. **Freigeschaltet, aber kein Auftrag begonnen** nach 24 h und 72 h.
6. **Inaktiv seit 7 Tagen**: Reaktivierung.
- Sofortnachrichten (1 und 4) gehen immer raus. Erinnerungen (2, 3, 5, 6) gehen zwischen 8 und 21 Uhr raus, damit keine Beschwerden entstehen. Was nachts fällig wird, geht um 8 Uhr raus.
- Abmeldung per „STOP“ wird beachtet.

## Vertrag darf den Ablauf nicht mehr stoppen
Wenn heute bei der Firma Angaben fehlen (Unterschrift, Handelsregister, Adresse, Geschäftsführer), sieht der Bewerber „Vertrag wird vorbereitet“ und steckt fest.
Neu:
- Der Mitarbeiter sieht und unterschreibt den Vertrag trotzdem sofort. Fehlende Firmenangaben werden nachgetragen, die Unterschrift der Firma folgt später und wird dann automatisch eingefügt.
- Der Admin bekommt einen roten To-Do-Eintrag „Firma X: Vertragsdaten fehlen“ mit den fehlenden Feldern.
- Beim Anlegen oder Veröffentlichen einer Landing Page warnt das System, wenn Vertragsdaten der Firma fehlen.
- Ausweis/WebID kann parallel erledigt werden.

## SMS über seven.io
- Pro Firma einstellbar: SMS an/aus und Absendername (max. 11 Zeichen).
- Jede gesendete SMS erscheint im SMS-Bereich.

## Messung
Trichter pro Firma und Weg: Bewerbung -> Login -> Onboarding fertig -> freigeschaltet -> erster Auftrag -> aktiv.

## WebID/Post-Ident-PDF in Aufträgen
Der pro Auftrag hochgeladene PDF-Anhang hat beim Mitarbeiter bereits einen Download-Knopf. Im Bau prüfe ich, dass er auch auf der WebID-Seite des Auftrags sichtbar ist, und ergänze ihn dort, falls er fehlt.

## Technische Details
- applications.ts: Kontoanlage für den Hauptweg pro Firma als Standard; die Antwort liefert Login-URL und Einmal-Passwort an die Danke-Seite (data-lv-apply-Themes und Standard-Formular). Passwort-Hinweis wird bis zur Änderung im Portal-Kopf angezeigt.
- send-application-reminders: neue Stufen not_logged_in_2h/24h/72h, onboarding_open_24h/72h, offer_accepted, no_task_started_24h/72h, inactive_7d; bestehende Calendly-Stufen nur aktiv, wenn die Firma diesen Weg nutzt. Ruhezeit-Regel in einer gemeinsamen Hilfsfunktion.
- evaluateContractReadiness: der Zustand "blocked" wird zu "pending_company_data", der Mitarbeiter darf trotzdem unterschreiben; die Firmenunterschrift wird beim Erzeugen des Vertrags-PDFs später eingesetzt.
- SMS-Versand serverseitig über die seven.io-API, Schlüssel als Server-Geheimnis; neue Tabellen sms_outbound und sms_optout, Firmenfelder sms_enabled, sms_sender_name, onboarding_flow.
- Additive SQL-Migration in supabase/manual-migrations.
- Tests: Erinnerungszeitpunkte, Ruhezeiten, Opt-out, Vertrags-Readiness.

## Offen
- seven.io-Konto anlegen, mit E-Mail-Adresse der Firmendomain verifizieren lassen und den API-Schlüssel hinterlegen.
