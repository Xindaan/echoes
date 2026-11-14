# Echoes – ursprüngliches 2D-Messlabor

**Wie ein Pottwal seine Umgebung mit Schall erkundet.** Eine vollständig lokale Browser-Anwendung: geometrisch berechnete Echolokation in einer ruhigen 2D-Unterwasserwelt. Die Echo-Karte wächst aus zurückgekehrten Messungen, nicht aus eingeblendeten Objekten.

## Start

Node.js 22 oder neuer, ein aktueller Browser mit Canvas und Web Audio. Keine Installation von Paketen, keine Konten, kein Internet und kein Build erforderlich.

Aus dem geöffneten Ordner `Demos`:

```sh
npm start
```

Oder direkt im Anwendungsordner:

```sh
npm start
```

Im Browser **[http://127.0.0.1:5186/labor-2d.html](http://127.0.0.1:5186/labor-2d.html)** öffnen. Der Server bindet ausschließlich an die lokale Loopback-Adresse. Beenden mit Strg+C. Anderer Port: `PORT=5187 npm start` im Anwendungsordner.

„Offline“ heißt ohne Internetverbindung; der lokale Server muss laufen. Die HTML-Datei direkt per `file://` zu öffnen ist wegen der ES-Module nicht der vorgesehene Startweg. Alle Schriften stammen vom Betriebssystem. Bilder, Geometrie und Audio entstehen lokal. Die Anwendung speichert weder Konten noch Telemetrie oder persönliche Daten. Ein Neuladen leert die Messungen; Seeds lassen sich abschreiben und wiederverwenden.

## Erkunden

1. Sende mit **Leertaste** oder **Klick senden** einen Impuls. Die Standardeinstellung ist halbe Geschwindigkeit. Die Karte bleibt bis zur Rückkehr leer.
2. Richte den Schall durch einen Klick auf freie Fläche oder den Richtungsregler aus. Verändere die Öffnung zwischen **8° und 120°**.
3. Schwimme mit **W/S** oder **↑/↓** vor/zurück, drehe mit **A/D** oder **←/→**. Die sichtbaren Richtungstasten unterstützen Halten und kurze Klicks. Die Navigation ist für die Erkundung beschleunigt.
4. Umfahre den Felsen und sende aus weiteren Positionen. So werden bisher verdeckte Flächen messbar. Die Punkte bleiben dauerhaft auf der Karte.
5. Wähle einen Punkt auf der Echo-Karte oder **Letztes Echo untersuchen**. Das Panel zeigt Richtung, geschätzte Entfernung, Laufzeit, relative Stärke, Wiederholungsmessungen und Modellannahmen.

**P** pausiert, **B** schaltet Blind Exploration um. Alle Funktionen haben sichtbare Bedienelemente. Im Blindmodus wird die Weltansicht ausgeblendet und ihr Canvas gelöscht; die Navigation bleibt vollständig verfügbar. Eine Begrenzung der Bewegung an Felsen, Boden oder Modellrand ist möglich. Das ist eine Navigationshilfe, keine zusätzliche Echomessung.

**Reset** stellt Welt, Startposition und Grundeinstellungen des aktuellen Seeds wieder her und löscht laufende Impulse sowie Messungen. Blindmodus und Tonpräferenz bleiben erhalten. **Neue Welt** wählt einen neuen Seed. Für Wiederholungen den gewünschten Seed eingeben und **↵** oder Enter drücken. Auch ohne sichtbare Welt bleiben Reset und Seed-Wahl zugänglich.

Die Modellbeschreibung öffnet sich über **Das Modell**. Dabei pausiert die Simulation; beim Schließen wird der vorherige Pausenzustand wiederhergestellt. Bei einem unsichtbaren Browser-Tab hält die Simulation an. Sehr lange Bildabstände werden auf 50 ms begrenzt; maßgeblich bleibt immer die angezeigte Modellzeit.

## Physikalisches Modell

Ausführliche Beschreibung: [docs/model.md](model.md). Die wichtigsten Annahmen sind auch direkt in der Anwendung sichtbar.

- Welt: **3.200 × 1.800 m**, statische Polygone für Meeresboden mit Schlucht, Felsen, 27 einzelne Schwarmobjekte und ein größeres einzelnes Ziel.
- Konstante Schallgeschwindigkeit **c = 1.500 m/s**, maximale einfache Reichweite **2.900 m**.
- Gleichmäßig verteilte Strahlen mit höchstens **0,5° Abstand**. Jeder Strahl trifft dieselben Polygonkanten, die der Weltrenderer zeichnet. Ausschließlich die erste Oberfläche antwortet.
- **Δt = 2r/c**. Freigabe erst bei `Modellzeit >= Sendezeit + Δt`. Beim Auftreffen nach `r/c` gibt es auf der Karte noch keine neue Information.
- Messposition: **r̂ = cΔt/2**, dann **p̂ = Sendeposition + r̂ · Strahlrichtung**. Keine Kenntnis von Objektnamen oder verdeckten Konturen im Kartenrenderer.
- Relative Amplitude nimmt mit Entfernung ab und mit einer begrenzten geometrischen Zielgröße zu. Sie ist nicht in dB kalibriert.
- Gleiche Uhr für Bewegung, Laufzeit, Karte und Echo-Audio. Pause hält alle Ereignisse auf; Zeitlupe verändert die reale Wartezeit.

## Biologische Grenzen

**Dies ist keine Darstellung des subjektiven Erlebens eines Pottwals.** Es gibt keine Behauptungen zu neuronaler Verarbeitung oder „Walbildern“. Die Karte ist ein idealisiertes menschliches Messinstrument mit exakt bekannter Richtung und Eigenposition. Ein realer Klick liefert nicht automatisch eine präzise 2D-Punktkarte.

Das Modell vernachlässigt unter anderem Brechung, Beugung, Mehrfachreflexion, Doppler, Umgebungsrauschen und temperatur-, salzgehalts- oder druckabhängige Schallgeschwindigkeit. Der Empfänger jedes Impulses bleibt am gespeicherten Sendeort. Alle Objekte stehen still. Walgröße, Navigationsgeschwindigkeit, Displayfarben und Klang sind gestalterische beziehungsweise didaktische Entscheidungen.

## Audio

Der 18 ms kurze Klick besteht aus einem abklingenden synthetischen Signal mit leisem Rauschanteil, ohne Aufnahme eines echten Wals. Der Audiokontext wird erst aus einer Nutzerinteraktion gestartet. Echo-Töne entstehen ausschließlich aus bereits freigegebenen Rückkehrereignissen; mehrere Ankünfte im selben Bild werden gemischt. Browser- und Audiopufferlatenz kann die Wiedergabe zusätzlich verzögern. Muting, Pause und Reset stoppen aktive Klänge.

## Tatsächlich geprüfte Funktionen

```sh
npm run check
npm test
```

**19 automatisierte Tests** für Modell, Eingaben, Audio-Auslösung und den lokalen HTTP-Server. Zusätzlich praktische Prüfung im Codex-Browser bei Desktopgröße und 390 px Breite. Details und konkrete Beobachtungen: **[Prüfprotokoll](qa/verification.md)**.

Die sechs Abnahmekriterien sind durch numerische Tests und die Bedienprüfung abgedeckt: Kegelausschluss, Entfernung/Laufzeit, Rekonstruktionsgewinn, zeitliche Reihenfolge, Blindmodus und Seed/Reset. Browserkonsole auf Fehler und Warnungen geprüft. Die Audio-Synthese und Ereignisfreigabe wurden automatisiert geprüft; eine akustische Beurteilung über Lautsprecher wurde nicht durchgeführt.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `src/model.js` | Seed-Geometrie, Strahlenschnitt, Abschattung, Echozeit, Rekonstruktion, Simulation |
| `src/render.js` | Welt, ausschließlich messdatenbasierte Echo-Karte, Laufzeitachse |
| `src/input.js` | Gemeinsame Eingabebehandlung für Halten und kurze Tasten-/Mausaktionen |
| `src/audio.js` | Lokale Synthese und nach Rückkehr ausgelöste Echoklänge |
| `src/app.js` | UI-Verknüpfung, Simulationsuhr, Inspektion, Blindmodus |
| `server.mjs` | Lokaler Server mit expliziter Liste freigegebener Assets |

Die Anwendung ist unabhängig von den anderen Demos im übergeordneten Ordner.
