# Echoes

**Wie ein Pottwal seine Umgebung mit Schall erkundet.** Eine lokale 3D-Expedition durch eine erfundene Unterwasserschlucht. Schwimme, sende Klicks und finde einen Durchgang im Fels. Deine Echowelt entsteht ausschließlich aus zurückgekehrten Messungen. Es gibt keinen Zeitdruck.

Das ursprüngliche **2D-Messlabor** bleibt unter `/labor-2d.html` erhalten.

[Live-Demo öffnen](https://xindaan.github.io/echoes/) · [Alle Projekte](https://xindaan.github.io/)

## GitHub Pages

```sh
npm run build
```

Der Build kopiert die Laufzeitdateien nach `dist/`. Die Seite funktioniert im Unterpfad `/echoes/` und benötigt zur Laufzeit keinen Node-Server. Der beiliegende Workflow veröffentlicht diesen Build, sobald GitHub Pages in den Repo-Einstellungen auf **GitHub Actions** gestellt ist.

## Lokal starten

Node.js 22 oder neuer und ein aktueller Browser mit WebGL 2. Keine Paketinstallation, kein Build und keine Internetverbindung erforderlich. Unter `vendor/` liegen die minimierten Originalmodule `three.module.min.js` und `three.core.min.js` von Three.js 0.180.0 samt MIT-Lizenz. Der lokale Server und der Pages-Build verwenden dieselben Dateien.

Im Projektordner:

```sh
npm start
```

Öffne **[http://127.0.0.1:5186/](http://127.0.0.1:5186/)**. Der Server lauscht ausschließlich auf 127.0.0.1. Beenden: Strg+C. Ein anderer Port ist mit `PORT=5187 npm start` im Ordner `echoes` möglich.

Offline bedeutet: ohne Internet, mit laufendem lokalem Server. Direktes Öffnen der HTML-Datei per `file://` ist wegen ES-Modulen nicht vorgesehen. Systemschriften, lokale Geometrie und synthetischer Klang; keine externen Assets, Konten oder Telemetrie. Neuladen leert die Karte. Zum Wiederholen den Seed aufbewahren.

## Eine erste Expedition

1. **Abtauchen**, dann **Klick senden** oder Leertaste. Die Echowelt ist anfangs leer; warte auf die berechnete Rückkehr.
2. Mit **W/S** vor/zurück, **A/D** drehen und **Q/E** steigen/sinken. Ziehen in der Szene richtet den Wal räumlich aus. Alle Achsen besitzen zusätzlich sichtbare Tasten.
3. **Gleiten** hält den Vortrieb, **Suchklicks** sendet regelmäßig. Leertaste halten sendet ebenfalls regelmäßig. **Shift** beschleunigt die Navigation.
4. **Weit** sucht in 64°, **Fokus** untersucht in 24° mit feinerer Winkelabtastung. **Ausrichten** stellt Richtung, Höhenwinkel und Öffnung unabhängig ein.
5. Suche die Lücke in der Felswand und durchschwimme sie. Weitere Sendepositionen erschließen verdeckte Flächen und verdichten deine Rekonstruktion.
6. **Welt & Echo** zeigt beide Ansichten mit derselben Kamera. **Echowelt** ist vollständig ohne sichtbare reale Welt bedienbar. Ein Messpunkt lässt sich direkt anklicken oder mit **Echo prüfen** auswählen.

**P** pausiert, **B** wechselt die Ansicht. ¼× und ½× verlangsamen Bewegung, Impulse und Echo-Ankunft gemeinsam. Modell- und Einstellungsdialoge pausieren; beim Schließen kehrt der vorherige Pausenzustand zurück. „Gleiten“ stoppt bei Pause und Fokusverlust. Unsichtbare Tabs halten die Modelluhr an.

Unter **⚙ Einstellungen**: aktuellen Seed zurücksetzen, neuen Seed anwenden oder zufällige Welt erzeugen. Reset löscht Karte, Impulse und Missionsfortschritt und stellt die Ausgangslage wieder her. Die Tonpräferenz bleibt erhalten. Nach dem Durchgang kannst du vergleichen, weiter erkunden oder erneut beginnen.

## Modell und biologische Grenzen

**Die Echowelt ist ein menschliches Messinstrument, keine Darstellung des subjektiven Erlebens eines Pottwals.** Es gibt keine Behauptungen zu neuronaler Verarbeitung oder „Walbildern“.

- Für Weltdarstellung und Strahlenschnitte werden dieselben Dreiecke verwendet. Der erste Treffer schattet alles dahinter ab.
- Konstante Schallgeschwindigkeit **1.500 m/s**, maximale einfache Reichweite **2.700 m**. Echo-Laufzeit **Δt = 2r/c**. Die Karte erhält Daten erst bei Erreichen der vollständigen Rückkehrzeit.
- Begrenzte Richtungsauflösung und 3-m-Entfernungsraster erzeugen Messunschärfe. Rückkehrdaten werden in 24-m-Raumzellen zusammengeführt; zusätzliche Sendepositionen können die geschätzte Unsicherheit verkleinern.
- Eigenposition und Richtung gelten als exakt bekannt. Pro Impuls bleibt der modellierte Empfänger am Sendeort. Alle Ziele sind statisch; die Walnavigation ist beschleunigt und das Walsymbol vergrößert.
- Keine Brechung, Beugung, Mehrfachreflexion, Doppler oder Umgebungsgeräusche. Stärke und Unsicherheit sind didaktische Näherungen ohne biologische Kalibrierung.
- Kurze synthetische Klicks starten erst nach Nutzerinteraktion. Echo-Audio folgt den eingetroffenen Ereignissen; Browser-/Audiolatenz kann es zusätzlich verzögern. Stereo dient menschlicher Orientierung.

Ausführliche Formeln, Geometrie und Grenzen: **[Modellbeschreibung](docs/model-3d.md)**. Die wesentlichen Annahmen stehen auch unter **Das Modell** und in der Messpunktansicht.

## Durchgeführte Tests

```sh
npm run check
npm test
```

**38 automatisierte Tests bestanden**, einschließlich der bestehenden 2D-Regressionen. Numerisch geprüft: Kegelausschluss auch in der Höhe, Entfernung/Laufzeit, Abschattung, strikte zeitliche Freigabe, nahe/ferne Ziele, Gewinn durch weitere Blickwinkel, Fokusauflösung, identische Seeds, Reset, reale Durchquerung, Kollisionen, Eingaben, Audio-Freigabe und lokale Asset-Auslieferung.

Im Browser geprüft: komplette Blind-Expedition, Reset und Neustart, 3D-Welt/Echo-Vergleich, Aufsteigen, Fokus, Zeitlupe, Pause, Messpunkt-Erklärung sowie schmale Ansicht. **[Prüfprotokoll mit konkreten Beobachtungen](docs/qa3d/verification.md)**. Die Audio-Auslösung ist automatisiert geprüft; eine akustische Beurteilung über Lautsprecher wurde nicht durchgeführt.

## Darstellung der Messzellen

Jedes eingetroffene Echo aktualisiert nur den Anzeigepunkt seiner Messzelle. Renderer und Draufsicht lesen bis zur nächsten Rückkehr dieselbe Punktliste. Bewegung, Ausrichtung, Zeit und ausgesandte Klicks werden weiterhin für jedes Bild bestimmt. Ein Neustart erzeugt eine eigene Punktwolke.

## Aufbau

| Pfad | Aufgabe |
|---|---|
| `src3d/math.js` | Vektoren, deterministischer Zufall, Strahl-/Dreiecksschnitt |
| `src3d/world.js` | Gemeinsame Geometrie, räumlicher Suchbaum, Kollisionsprüfung |
| `src3d/model.js` | Klicks, Rückkehrereignisse, Messzellen, Bewegung und Expedition |
| `src3d/render.js` | Zwei 3D-Szenen, Messpunktwolke, Kamera, Messpunktwahl, Draufsicht |
| `src3d/app.js`, `input.js`, `audio.js` | Oberfläche, Bedienung und verzögerte synthetische Echos |
| `src/`, `labor-2d.html` | Erhaltenes ursprüngliches 2D-Messlabor |
| `vendor/` | Three.js und Lizenz, vollständig lokal |
| `tests/` | Numerische und verhaltensbezogene Tests |
| `server.mjs` | Lokaler Server mit explizit freigegebenen Assets |

Die Dokumentation der ersten Version liegt unter [2D-Anleitung](docs/README-2d.md), [2D-Modell](docs/model.md) und [2D-Prüfung](docs/qa/verification.md). Die neue 3D-Expedition verwendet einen eigenen Modellkern; die 2D-Geometrie wurde nicht lediglich perspektivisch dargestellt.
