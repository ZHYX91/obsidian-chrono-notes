# Chrono Notes

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja-JP.md) · [한국어](README.ko-KR.md) · [Deutsch](README.de-DE.md) · [Français](README.fr-FR.md) · [Español](README.es-ES.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru-RU.md) · [Tiếng Việt](README.vi-VN.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [עברית](README.he.md) · [አማርኛ](README.am.md) · [हिन्दी](README.hi.md)

Chrono Notes ergänzt Obsidian um einen Kalender für periodische Notizen, Aufgaben, regionale Feiertage, lokale Kalendertermine und Notizen zu frei gewählten Zeiträumen.

> **Versionshinweis.** Diese Seite beschreibt die **Quellversion 0.11.0**. Wenn Sie die **veröffentlichte Version 0.10.2** installiert haben, verwenden Sie die [Anleitung für 0.10.2](https://github.com/ZHYX91/obsidian-chrono-notes/blob/0.10.2/docs/i18n/README.de-DE.md). In 0.10.2 richten Sie die erste Tagesnotiz unter **Periodische Notizen → Tagesnotizen** ein; **Fehlende periodische Notizen über Links erstellen** ist standardmäßig aktiviert. Die Quellversion 0.11.0 ergänzt **Tagesnotizen einrichten** unter dem Monatskalender und verschiebt das automatische Erstellen über Links nach **Allgemein → Klickaktionen in Obsidian**. In neuen Vaults ist es standardmäßig deaktiviert; beim Upgrade bleiben gespeicherte Einstellungen erhalten.

Dies ist eine **Kurzanleitung** für die üblichen Aufgaben. Die vollständigen Einstellungen und Grenzen finden Sie im [englischen](../../README.md) oder [chinesischen Leitfaden](README.zh-CN.md).

**Die erste Tagesnotiz öffnen** · [Installation](#installation)

1. Öffnen Sie den Kalender von Chrono Notes, wählen Sie in der Monatsansicht ein Datum und klicken Sie unter dem Kalender auf **Tagesnotizen einrichten**. Verwenden Sie den Vorschlag `[Daily]/YYYY-MM-DD` oder das Pfadmuster Ihrer vorhandenen Tagesnotizen. Prüfen Sie die Vorschau und wählen Sie **Einstellungen für Tagesnotizen speichern**.
2. Wählen Sie **Tagesnotiz erstellen** und prüfen Sie den Zielpfad, oder öffnen Sie eine vorhandene Notiz mit **Tagesnotiz öffnen**.

## Funktionen

Kalendervorschau in einem breiten und einem schmalen Bereich.

![Chrono Notes · 840 px](../assets/chrono-notes-calendar-wide-en.png)

![Chrono Notes · 340 px](../assets/chrono-notes-calendar-narrow-en.png)

- Weitere Ansichten zeigen vietnamesische und koreanische Monddaten, den japanischen Lunisolarkalender und Ärenjahre, französische Revolutionsdaten, den 260-Tage-Zyklus der K’iche’ und die Tithis bei Sonnenaufgang aus dem indischen Staatsalmanach. [Unterstützte Zeiträume](../calendar-boundaries.md#5-calendar-extension-date-support)
- Kalenderansichten für Woche, Monat, Jahr und Jahrhundert mit Notizstatus, Aufgaben, Vorschau und Statistiken.
- Tages-, Wochen-, Monats-, Quartals-, Jahres-, Jahrzehnt- und Jahrhundertnotizen mit eigenen Pfaden und Vorlagen, auch mit Templater.
- Notiznavigation, Aufgabenfortschritt, Heatmaps und Notizen für einen ausgewählten Datumsbereich.
- Erweiterbare Kalender: chinesischer Mondkalender, Ganzhi, persischer, äthiopischer, hebräischer, indischer und islamischer Kalender.
- Wählen Sie bis zu drei Kalender oder Feste. Zusätzlich können Sie bis zu drei der 22 regionalen Feiertagskalender anzeigen. [Regionen und Geltungsbereich](../holiday-data.md) Ist ein Feiertagskalender unvollständig, zeigen Monats- und Wochenansicht das Jahr und die betroffenen Regionen an. Bereits erfasste Feiertage bleiben sichtbar.
- Lokale ICS-Kalenderdateien werden ausschließlich gelesen. Datums- und Uhrzeitanzeigen von Obsidian-Eigenschaften lassen sich anpassen, ohne YAML-Werte zu verändern.

## Voraussetzungen und Kompatibilität

Obsidian 1.12.7 oder neuer auf Desktop oder Mobilgeräten. ICS-Dateien innerhalb des Vaults funktionieren plattformübergreifend; Pfade außerhalb des Vaults werden nur auf dem Desktop unterstützt. Einige Kalender, darunter die japanische Ärenzählung, nutzen Kalenderdaten der Obsidian-Laufzeitumgebung.

## Installation

### Über Community-Plugins

In Obsidian **Einstellungen → Externe Erweiterungen → Durchsuchen** öffnen, nach **Chrono Notes** suchen und **Installieren** und **Aktivieren** wählen.

### Manuell

Das Archiv `chrono-notes-<version>.zip` von [der aktuellen Version](https://github.com/ZHYX91/obsidian-chrono-notes/releases/latest) in `Vault/.obsidian/plugins/` entpacken. Darin liegt der Ordner `chrono-notes/` mit `main.js`, `manifest.json` und `styles.css`. Obsidian neu laden und das Plugin aktivieren.

### Upgrade

Eine vorhandene `data.json` sichern und behalten; nur die drei Programmdateien ersetzen. `data.json` nur löschen, wenn die Einstellungen absichtlich zurückgesetzt werden sollen.

## Verwendung

In einem Vault ohne gespeicherte Chrono-Notes-Einstellungen bestimmt die Oberflächensprache von Obsidian die Vorauswahl. Auf Japanisch werden der traditionelle japanische Lunisolarkalender und die Feiertage Japans aktiviert. Auf Chinesisch, Koreanisch und Vietnamesisch wird der jeweilige Mondkalender aktiviert. Auf Persisch, Hebräisch und Amharisch wird der persische, hebräische beziehungsweise äthiopische Kalender aktiviert, sofern die Laufzeitumgebung von Obsidian ihn unterstützt. Auf Englisch stehen die vorgeschlagenen Feiertagsregionen oben in der Liste und bleiben deaktiviert. Andere sprachabhängige Vorschläge lassen sich manuell aktivieren. Auf Deutsch stehen beispielsweise Deutschland und Österreich oben in der Regionsliste. Bei einem späteren Sprachwechsel bleiben Ihre Einstellungen erhalten, einschließlich der deaktivierten Optionen.

Hauptkalender, Monatsauswahl und Datumsdialoge verwenden immer den gregorianischen Kalender. Die Oberflächensprache ändert Monatsnamen und Ziffern, nicht das Kalendersystem. Zusätzliche Datumsinformationen wählen Sie über Kalendererweiterungen.

Um direkt zu einem Tag zu wechseln, wählen Sie **Zu Datum springen** in der Befehlspalette und geben Sie ein gregorianisches Datum wie `2026-07-19` ein.

**Vor dem Hinzufügen einer ICS-Datei:** Chrono Notes zeigt einmalige Termine aus lokalen Kalenderdateien an. Wiederkehrende Termine (`RRULE` und `RDATE`) und ihre Ausnahmen (`RECURRENCE-ID`) werden übersprungen und gezählt. Kalender mit Wiederholungsregeln können daher unvollständig erscheinen. Pfade außerhalb des Vaults sind nur am Desktop verfügbar.

Aktivieren Sie unter **Erweiterungen und Integrationen** die Option **ICS-Ereignisse anzeigen**. Tragen Sie unter **Lokale ICS-Quellen** pro Zeile einen Dateipfad ein (zum Beispiel `Calendars/team.ics`) und wählen Sie **Jetzt aktualisieren**.

Stellen Sie in Chrono Notes die gewünschten Notizarten, Pfade und Vorlagen ein und öffnen Sie den Kalender über die Seitenleiste oder mit **Kalender öffnen** in der Befehlspalette. **Ein Klick wählt ein Datum aus, erstellt aber keine Notiz.** Mit einem Doppelklick oder Enter öffnen oder erstellen Sie die Notiz. Ein Rechtsklick öffnet das Datumsmenü. Sind ICS-Termine vorhanden, können Sie dort die vollständige Terminliste öffnen. Strg/Befehl-Klick oder Mittelklick öffnet die Notiz in einem neuen Tab. Kalendererweiterungen und ICS-Quellen lassen sich bei Bedarf in den Einstellungen aktivieren.

Auf einem Touchscreen öffnet langes Drücken auf ein Datum dessen Menü. Wählen Sie dort die Aktion zum Öffnen oder Erstellen der Tagesnotiz. Erscheint kein Menü, wird die Tagesnotiz beim Loslassen geöffnet oder erstellt. Langes Drücken auf einen Wochen-, Monats- oder anderen Periodeneintrag öffnet die zugehörige Notiz direkt.

Wählen Sie in der Monatsansicht ein Datum, um darunter Notizstatus, Kalenderdetails, Feiertage und die vollständige ICS-Terminliste mit Quellen zu lesen. Bei aktivierter Erstellungsbestätigung zeigt der Dialog den Zielpfad sowie größere Periodennotizen, die erstellt oder beibehalten werden.

### Aufgaben im Kalender

Ergänzen Sie eine Aufgabe in einer Notiz um ein Datumszeichen:

```markdown
- [ ] Wochenbericht abgeben 📅 2026-10-20
- [ ] Unterlagen vorbereiten 🛫 2026-10-18 ⏳ 2026-10-19 📅 2026-10-20
- [ ] Bericht prüfen ⏳ 2026-10-20 📅 2026-10-20
```

`🛫` steht für das Startdatum, `⏳` für das geplante Datum und `📅` für das Fälligkeitsdatum. Verwenden Sie das Format `YYYY-MM-DD`. Die Wochenansicht zeigt Aufgaben, deren Start-, Plan- oder Fälligkeitsdatum in die angezeigte Woche fällt. Eine Aufgabe erscheint an jedem ihrer unterschiedlichen Termine; mehrere Datumszeichen für denselben Tag ergeben nur einen Eintrag. Die letzte Beispielaufgabe erscheint also am 20. Oktober nur einmal. Aufgaben ohne Datum zählen weiterhin zum Aufgabenfortschritt ihrer Notiz.

Über die Auswahl des Fälligkeitsdatums in der Wochenansicht können Sie eine Frist auf einen anderen Tag derselben Woche verschieben. Auf dem Desktop können Sie eine Aufgabe mit Fälligkeitsdatum auch auf einen Tag ziehen. Beide Aktionen ändern das bereits vorhandene Fälligkeitsdatum in der ursprünglichen Notiz.

Mit dem Kontrollkästchen in der Wochenansicht ändern Sie den Aufgabenstatus in der Quellnotiz. Während der Aktualisierung sind Kontrollkästchen, Fälligkeitsauswahl und Ziehen für diese Aufgabe gesperrt; Fehler oder Speicherwarnungen erscheinen daneben. Prüfen Sie bei unklarem Ergebnis die Quellnotiz vor einem erneuten Versuch. Über 100 Einträge werden mit „Vorherige Aufgaben“ und „Nächste Aufgaben“ seitenweise angezeigt; die Gesamtzahl bleibt vollständig.

### Jahrzehnt- und Jahrhundertnotizen

Die Jahrhundertansicht beginnt beim ausgewählten Jahr. Mit **Dieses Jahrhundert** kehren Sie zum aktuellen Jahrzehnt zurück.

Aktivieren Sie die entsprechenden Notiztypen in den Einstellungen und wechseln Sie in der Seitenleiste zur Jahrhundertansicht. Jahrzehnt und Jahrhundert haben eigene Zellen. Ein Klick wählt aus; Doppelklick oder Enter öffnet oder erstellt die Notiz. Strg/Befehl-Klick bzw. Mittelklick öffnet einen neuen Tab, auf Touchgeräten können Sie lange drücken. Die Zellen verwenden dieselben Statuspunkte, Aufgabenfortschritte und Vorschauen wie die Jahresansicht. Standardpfade sind `[diary]/DEC[s]` (2020s) für Jahrzehnte und `[diary]/[C]CEN` (C21) für Jahrhunderte.

Ein Jahrzehnt umfasst zum Beispiel 2020–2029, das 21. Jahrhundert die Jahre 2001–2100. `DEC` und `CEN` geben sprachunabhängige Ziffern aus. Verwenden Sie am besten entweder Jahrhundert- oder Jahrzehntordner: Die 2000er Jahre reichen über C20 und C21, doch die Jahrzehntnotiz liegt aufgrund des ersten Jahres 2000 in C20. Bestehende Notizen werden nicht verschoben.

Vorlagen nutzen dieselben Formate: `{{date:DEC[s]}}`, `{{date:[C]CEN}}`, `{{start:YYYY}}–{{end:YYYY}}`. Alle periodischen Vorlagen unterstützen Anfangs- und Enddatum sowie `{{days}}` inklusive beider Endtage. Die Notizeinstellungen zeigen die Platzhalter mit Beispielen und entsprechenden Templater-Ausdrücken; Allgemein → Vorlageneinstellungen erläutert die gemeinsamen Regeln.

### Zeitraumnotizen

Zeitraumnotizen werden standardmäßig unter `Calendar/Range Notes` gespeichert. Den Ordner ändern Sie unter **Einstellungen → Chrono Notes → Zeitraumnotizen**. Auf dem Desktop können Sie im Monatskalender vom Anfangsdatum zu einem anderen Enddatum ziehen, um eine Zeitraumnotiz zu erstellen. Wählen Sie im Datumsmenü **Zeitraumnotiz erstellen**. In der Befehlspalette wählen Sie zuerst **Liste der Zeitraumnotizen öffnen** und dann **Zeitraumnotiz erstellen**. Eine neue Zeitraumnotiz muss mindestens zwei Kalendertage umfassen. Vertauschte Anfangs- und Enddaten werden automatisch in die richtige Reihenfolge gebracht.

Damit eine vorhandene Notiz im Kalender als Zeitraum erscheint, fügen Sie am Anfang der Markdown-Datei diese Eigenschaften ein:

```yaml
---
chrono-notes: interval
start: 2026-10-18
end: 2026-10-20
---
```

Verwenden Sie vollständige Daten im Format `YYYY-MM-DD`; das Anfangsdatum darf nicht nach dem Enddatum liegen. Die Anzeige schließt beide Tage ein. Vorhandene Notizen können auch vollständige ISO-Datumswerte mit Uhrzeit verwenden, mindestens mit Stunden und Minuten, oder einen Zeitraum innerhalb eines Tages beschreiben.

Eine Zeitraumnotiz braucht gültige Eigenschaften `start` und `end`. Von Chrono Notes erstellte Zeitraumnotizen erhalten zusätzlich `chrono-notes: interval` und werden im gesamten Vault erkannt.

Ohne die Eigenschaft `chrono-notes` wird eine Notiz nur im konfigurierten Suchbereich für unmarkierte Zeitraumnotizen erkannt. Steht in der Eigenschaft ein anderer Wert als `interval`, wird die Notiz ausgeschlossen. Bestehende Notizen werden nicht automatisch geändert.

## Einstellungen

Unter **Allgemein** klicken Sie in der Zeile **Anleitung** auf **Anleitung ansehen**. Über **Problem melden** können Sie einen Fehler melden.

Unter Allgemein Sprache, Wochenbeginn, Datumsanzeige und Vorlagen wählen. Unter Periodische Notizen die Dateipfade prüfen, bevor vorhandene Namen durch eine andere Pfadsprache nicht mehr gefunden werden. Darstellung, Aufgaben, Statistiken, Erweiterungen und Zeitraumnotizen haben eigene Einstellungsbereiche.

Aktivieren Sie unter **Chrono Notes → Allgemein → Klickaktionen in Obsidian** die Option **Fehlende periodische Notizen über Datumslinks erstellen**. In neuen Vaults ist die Option standardmäßig ausgeschaltet. Bei einem Upgrade bleibt die bisherige Einstellung erhalten. Folgen Sie dem Link in der Leseansicht oder Live-Vorschau wie gewohnt. Beim Bearbeiten des Linktexts wird keine Notiz erstellt. Wenn auch Folder Nodes fehlende Links verarbeitet, hat Chrono Notes bei passenden periodischen Notizen Vorrang. Vorhandene Dateien öffnen sich wie gewohnt. Fehlt die Datei, wird eine Notiz angelegt, wenn der Dateiname oder mehrere vollständige Pfadsegmente am Ende genau einem aktiven Muster entsprechen. Der angezeigte Alias bleibt erhalten. Deaktivierte Typen, unvollständige oder mehrdeutige Ziele und ausdrücklich relative Pfade behandelt Obsidian wie gewohnt.

Beim Tagesmuster `[Journal]/YYYY-MM-DD/YYYY-MM-DD` können `[[2026-11-19|Heute]]` und `[[2026-11-19/2026-11-19]]` die Tagesnotiz anlegen. `[[Meetings/2026-11-19]]` bleibt ein gewöhnlicher Link. Bei `[[2026-11-19#Plan]]` und `[[2026-11-19#^todo]]` wird die passende Notiz angelegt und Obsidian öffnet die angegebene Überschrift oder Blockreferenz. `[[#Plan]]` verweist in die aktuelle Notiz.

## Einschränkungen

- ICS-Dateien werden nur lokal gelesen; Online-Abonnements werden nicht direkt abgerufen. Pro Aktualisierung werden standardmäßig höchstens 32 Quellen gelesen. Weitere Quellen werden als ausgelassen gemeldet. Wiederkehrende Termine (`RRULE` und `RDATE`) und ihre Ausnahmen (`RECURRENCE-ID`) werden übersprungen und gezählt.
- Eingebettete Zeitzonen unterstützen ausdrücklich aufgeführte Umstellungstermine und eine begrenzte Auswahl jährlicher Regeln (`FREQ=YEARLY`). Ungültige, nicht unterstützte oder zu aufwendige Zeitzonendefinitionen führen dazu, dass die davon abhängigen Termine ausgelassen und gemeldet werden. Die unterstützten Regeln und Grenzen sind in der [Dokumentation zu Kalender- und Zeitgrenzen](../calendar-boundaries.md) auf Englisch beschrieben.
- Noch nicht offiziell veröffentlichte Feiertage werden nicht vorhergesagt. Zusätzliche Kalender ändern nur die Anzeige; Notiznamen, Datumsnavigation und Aufgabendaten verwenden weiterhin den gregorianischen Kalender. Erweiterungen ohne die nötigen Daten der Laufzeitumgebung werden ausgeblendet.

## Datenschutz und Sicherheit

Notizen, Aufgaben und lokale Kalenderdaten bleiben auf dem Gerät. Für Suche und Anzeige liest das Plugin relevante Markdown-Dateien im Vault und die ausdrücklich ausgewählten ICS-Dateien. Ein abgeleiteter Index wird lokal in IndexedDB gespeichert und kann neu erstellt werden. Es werden keine Dateien hochgeladen und kein Konto benötigt. Die Zwischenablage wird nur nach der Aktion „Datum kopieren“ beschrieben und niemals gelesen.

## Entwicklung

Für die Entwicklung sind Node.js 24.19.0 und npm 11.17.0 erforderlich. Mit `npm ci` die Abhängigkeiten installieren; `npm run check` führt die Projektprüfungen aus. Technische Details stehen in der [Architektur](../architecture.md) und der [Teststrategie](../testing-strategy.md).

## Hilfe

Für Fragen und Anregungen die [Diskussionen](https://github.com/ZHYX91/obsidian-chrono-notes/discussions) nutzen; reproduzierbare Fehler über [Issues](https://github.com/ZHYX91/obsidian-chrono-notes/issues/new/choose) melden. Sicherheitslücken nur [privat](https://github.com/ZHYX91/obsidian-chrono-notes/security/advisories/new) berichten. Keine privaten Vault-Pfade oder Notizinhalte veröffentlichen.

## Lizenz

[MIT](../../LICENSE) © ZhengYX

## Danksagung

Inspiriert von [Calendar](https://github.com/liamcain/obsidian-calendar-plugin) und [Dust Calendar](https://github.com/a-nano-dust/dust-obsidian-calendar).
