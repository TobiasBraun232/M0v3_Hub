# MoveHub 1.2 – Startseite „Übersicht“ (Personal Health Command Center)

## Umgesetzt

Aufbau von oben nach unten: kompakter Markenheader (Logo, MoveHub, Fitness & Health Hub, Motto, Profil-Icon zu den Einstellungen) → 2×2-Navigationsgrid → Statuskarte → „Dein Tag“ → „Deine Entwicklung“. Keine Begrüßung, kein „Deine Zentrale“, keine App-Logos, keine Diagramme, keine dauerhaft sichtbaren Eingabeformulare.

**Navigationskacheln:** Trainingspläne, Apps, Fortschritt, Einstellungen. Alle gleich gewichtet (Karte ca. 116 px hoch, Radius 20 px, Gap 12 px, Iconfläche 40 px, ganze Karte klickbar). Icons neutral, nicht in Säulenfarben. Auf dem Desktop stehen die vier Kacheln in einer Reihe.

**Statuskarte** (Brand Navy `#1A2B3C`, weiße Schrift) zeigt genau eine Information, nach fester Priorität (`js/domain/home.js`, getestet):

1. Beschwerden oder Krankheit gemeldet („Auf deinen Körper hören“)
2. Vorschlag zur Planänderung wartet
3. Hinweis vor der nächsten Phase (ärztliche Abklärung u. ä.)
4. Kein Plan / Plan startet später / Plan abgeschlossen (Empfehlung: mit ChatGPT planen, Soft Iris)
5. Heutige Einheit offen → Einheit abgeschlossen → Ruhetag (mit nächster Einheit)

**Dein Tag** (kompakte Zeilen mit Status und einer Aktion):
- Ernährung dokumentieren: täglich, auch ohne Plan; Haken zum Bestätigen, Link zu FDDB
- Training nur, wenn heute eine Einheit geplant ist; sonst „Ruhetag“ als bewusste, positive Zeile
- Gewicht nur an eigenen Wiegetagen als Aufgabe; „Gewicht freiwillig eintragen“ ist immer erreichbar (Dialog statt Formular)
- Tennis eintragen (Dialog mit drei Belastungsstufen), nur mit aktivem Plan
- Weitere eigene Gewohnheiten, Datensicherungs-Erinnerung wenn fällig

**Deine Entwicklung:** nur echte Daten: letztes Gewicht, Veränderung seit dem ersten Eintrag, Einheiten der letzten 7 Tage (sonst insgesamt), letzter Meilenstein. Ohne Daten steht ein Hinweis statt Nullwerten. Link zum Fortschritt.

**Heute im Detail** (`#/tag`): Die bisherige ausführliche Tagesansicht mit Ablauf, Rückmeldung, Vorschlägen und Formularen bleibt erhalten und ist über „Ansehen“, die Statuskarte und „Heute im Detail“ erreichbar.

## Design-Tokens

| Token | Hell | Dunkel |
|---|---|---|
| Hintergrund / Karte / Fläche / Linie | `#F6F8FA` / `#FFFFFF` / `#EDF1F5` / `#E2E8F0` | `#0E151D` / `#17212C` / `#1F2C3A` / `#2A3A4A`* |
| Text / Text sekundär | `#142334` / `#536475` | `#F0F4F8` / `#9FB0C0`* |
| Brand Navy | `#1A2B3C` | `#1A2B3C` |
| Fitness / Ernährung / Gesundheit / Motivation | `#0F7A7A` / `#5C7A2E` / `#1E4E9A` / `#E9762B` | `#3DBDBD`* / `#9BBF5B`* / `#6FA3F0`* / `#F59A5A`* |
| KI (Soft Iris) | `#5E5CE6` | `#8E8CF5`* |

\* Im Auftrag nicht vorgegeben: von mir abgeleitet, damit Text und Säulenfarben im Dunkelmodus gut lesbar bleiben (hellere Varianten desselben Farbtons). Bitte prüfen.

Säulenfarben erscheinen nur als kleine Punkte (Dein Tag, Statuslabel). Soft Iris wird nur für die ChatGPT-Empfehlung (Plan abgeschlossen) verwendet. Alle Seiten nutzen dieselben Tokens: Kartenradius 20 px, Buttonradius 12 px, Touchflächen ab 48 px, keine Farbverläufe, keine Emojis, keine Bilder.

**Schriften:** Montserrat (Überschriften, Kennzahlen, Fettschrift) und DM Sans (Fließtext, Bedienelemente), beide frei (SIL OFL, Lizenztexte in `fonts/`). Sie sind als Latin-Auszug lokal gebündelt (zusammen ca. 150 KB). Es wird nichts von Google oder anderen Servern geladen, die App bleibt offline und datensparsam. Der Browser-Test bestätigt: keine externen Zugriffe.

**Navigation:** Smartphone unverändert unten, Desktop (ab 900 px) links mit großzügigen Rändern im Inhalt.

## Entscheidungen und Abweichungen

- **Navigationslabel:** „Heute“ heißt jetzt „Übersicht“, wie im Auftrag unter F genannt. Position, Icons und Verhalten der Bottom Navigation sind unverändert.
- **Tokens gelten app-weit** (Farben, Schriften, Radius), damit keine Seite aus dem Rahmen fällt. Inhalt und Aufbau der anderen Seiten wurden nicht geändert.
- **„KI-Empfehlung“:** MoveHub erzeugt selbst keine KI-Empfehlungen. Die Planvorschläge sind regelbasiert und deshalb nicht in Iris gefärbt. Iris erscheint nur dort, wo ChatGPT ins Spiel kommt.
- **Erinnerungen** sind weiterhin nur eine angezeigte Uhrzeit (kein Push in einer PWA).
- Ein Intervall-Rhythmus „alle n Tage“ zählt ab dem Startdatum der Gewohnheit.

## Offene Abhängigkeiten

- Die Statuskarte „Training“ hängt am aktiven Plan, ohne Plan zeigt sie den Einstieg zu den Plänen.
- „Deine Entwicklung“ und die Statuskarte werden erst mit eingetragenen Daten aussagekräftig.
- Die abgeleiteten Dunkelmodus-Farben und Schriften sollten auf dem echten Handy-Display geprüft werden (Lesbarkeit im Freien, Android-Schriftdarstellung).
