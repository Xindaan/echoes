# Prüfprotokoll · 9. September 2026

## Ergebnis

**19 automatisierte Tests bestanden, 0 fehlgeschlagen.** Syntaxprüfung bestanden. Praktische Browserprüfung im Codex In-app Browser erfolgreich. Desktop: 1280 × 720 CSS-Pixel; responsive Prüfung: 390 × 844 CSS-Pixel. Temporäre Ansichtsgröße anschließend zurückgesetzt. Der lokale Server lief unter `http://127.0.0.1:5186`.

Der Modellkern und seine ersten 13 numerischen Tests wurden vor der visuellen Oberfläche gebaut und ausgeführt. Danach kamen Eingabe-, Audio-, HTTP- und Überlappungsprüfungen hinzu.

## Pass A · Quellprüfung

Der übergeordnete Projektordner ist kein Git-Repository. Deshalb erfolgte eine Prüfung der neu angelegten Dateien statt eines behaupteten Git-Diff-Checks. Die Implementierung liegt ausschließlich im eigenständigen Unterordner `echoes`; vorhandene Demos wurden nicht bearbeitet.

Geprüft wurden insbesondere:

- Polygonpunkte als gemeinsame Quelle für Weltzeichnung und Strahlenschnitte.
- Auswahl nur des ersten Treffers; keine Durchsicht durch Felsen oder Boden.
- Ausschließliche Freigabe an der Rückkehrzeit, ohne vorgezogene Toleranz.
- Kartenrenderer erhält keine Weltobjekte oder zukünftigen Trefferdaten.
- Ableitung der Messposition aus Laufzeit und aufgezeichneter Sendeposition/-richtung.
- Eine gemeinsame Simulationsuhr für Bewegung, Freigabe und Audioauslösung.
- Reset räumt Messungen und laufende Impulse auf; die Geometrie bleibt seed-deterministisch.
- Keine externen Pakete, Schrift-Downloads, Bilder, Netzwerkaufrufe oder Konten im Browsercode. Lokaler Server mit Asset-Freigabeliste, Loopback-Bindung und `connect-src 'none'`.
- Beschreibungen der physikalischen und biologischen Grenzen in der Oberfläche und der Dokumentation.

Zwei Befunde wurden behoben und überprüft: sehr kurze Eingaben zwischen Animationsbildern gingen anfangs verloren; und innerhalb eines großen Simulationsschritts mussten überlappende Klicks vor der Kartenakkumulation global nach ihrer Rückkehrzeit sortiert werden. Die Audio-Verbindungen werden nach dem Abklingen getrennt. Tastaturnavigation bleibt auch nach dem Anklicken einer Schaltfläche möglich.

## Pass B · Automatisierte Prüfungen

Ausgeführt im Ordner `echoes` mit Node.js 22.23.2:

```sh
npm run check
npm test
```

Die Syntaxprüfung umfasst Server und alle sechs JavaScript-Module. Die Tests laufen mit Nodes eingebautem Test-Runner, ohne zusätzliches Testpaket. Der HTTP-Test öffnet nur kurz einen freien lokalen Loopback-Port.

| Nr. | Test | Beobachtetes Ergebnis |
|---|---|---|
| 1 | Ziel außerhalb des Schallkegels | Keine Treffer, keine Echos. |
| 2 | Doppelte Entfernung | Verdopplung der Hin-/Rücklaufzeit; bei 500 m genau 2/3 s. |
| 3 | Mehrere Blickwinkel | Drei Ansichten einer Referenzbox erfassen vorher verdeckte Flächen. Mittlerer Abstand der Referenzoberfläche zur Punktwolke sinkt auf unter 15 % des Werts einer einzelnen Ansicht; mehr als doppelt so viele belegte Zellen. |
| 4 | Nahes und fernes Ziel | Bei 0,3 s noch keine Kartendaten trotz bereits erfolgtem Nah-Treffer; bei 0,6 s nur Nah-Echos, anschließend auch Fern-Echos. |
| 5 | Informationsgrenze der Karte | Keine Objektlisten oder zukünftigen Treffer in `getMapState()`. |
| 6 | Seed und Reset | Gleicher Seed und Reset reproduzieren byte-identische Geometrie sowie identischen ersten Impuls. Anderer Seed erzeugt andere Geometrie. |
| 7 | Abschattung | Hinter einer nahen Fläche liegendes Objekt verändert die Echoantwort nicht. |
| 8 | Exakte Rückkehrgrenze | 1 ns vor der Grenze keine Freigabe; an der Grenze Freigabe. Kein mehrfaches Zustellen. |
| 9 | Pause und Zeitlupe | Modellzeit, Bewegung und Echos halten bei Pause an. Viertelgeschwindigkeit skaliert die Ankunft passend. |
| 10 | Relative Stärke | Größere Entfernung schwächt, größere Zielgröße verstärkt; Kegelrand ist schwächer als Mitte. |
| 11 | Überlappende Impulse | Akkumulation in Ankunftsreihenfolge; jüngste Messung pro Zelle bleibt erhalten, auch wenn der ältere Klick später zurückkommt. |
| 12 | Geometrie-/Wegkonsistenz | Alle berechneten Messungen stimmen mit Polygon-Schnitten, doppeltem Hinweg und Laufzeitgleichung überein. |
| 13 | Navigation und gespeicherter Sendeort | Keine Bewegung durch eine feste Wand bei großen Zeitschritten; alter Impuls behält seine Sendeposition. |
| 14 | Seed-Stabilität und Winkel | 100 erzeugte Welten mit freier Startposition; Winkelumbruch bei ±π korrekt. |
| 15 | Sehr kurze Eingaben | Pointer-/Tastendruck zwischen Animationsbildern bewegt den Wal, ohne zusätzliche Simulationszeit zu erzeugen. |
| 16 | Halten und Loslassen | Gegensätzliche Richtungen neutralisieren sich; Loslassen und Löschen hinterlassen keine klemmende Navigation. |
| 17 | Audioaktivierung und Synthese | Vor Aktivierung kein Audiokontext. Synthetisches Signal: 864 Samples bei 48 kHz, 18 ms, begrenzte Amplitude und abklingende Hüllkurve. |
| 18 | Audio-Zeitgrenze | Zukünftige Echos bleiben stumm. Pause, Viertelgeschwindigkeit, Muting und Reset werden korrekt beachtet. |
| 19 | HTTP / lokale Assets | Alle acht Browserassets mit HTTP 200 erreichbar. Unfreigegebene Projektdateien und POST werden abgewiesen; keine externen Assetreferenzen oder Netzwerkaufrufe gefunden. |

## Praktische Browserprüfung

| Funktion | Tatsächlich ausgeführte Handlung und Beobachtung |
|---|---|
| Start | Seite lokal geladen; Welt und zunächst leere Echo-Karte sichtbar; keine Konsolenfehler. |
| Verzögerte Freigabe | Nach „Klick senden“ zunächst `0 MESSPUNKTE · 0 ECHOS`; nach Rückkehr im Standardseed `56 MESSPUNKTE · 59 ECHOS`. |
| Navigation | Kurzer Vorwärtsklick änderte die Position von `480 / 780` auf `496 / 780`. Navigation per W auch bei zuvor fokussierter Klick-Schaltfläche wirksam. Drehen und weiterer Vortrieb ergaben etwa `670 / 784`. |
| Mehrere Messungen | Bei zweitem Klick nach Positionswechsel blieben zunächst die bisherigen 56 Punkte erhalten. Nach Rückkehr: **75 Messpunkte aus 127 Echos**. |
| Blind Exploration | Weltüberschrift nicht mehr sichtbar, Weltcanvas verborgen. Schall senden, Maus-/Tastaturnavigation, Richtung, Öffnung, Pause, Zeitlupe, Reset und Punktinspektion blieben erreichbar. Beim Umschalten blieben Messungen erhalten. |
| Breiter Kegel | Öffnung per Tastatur am Regler auf 120° gesetzt. Im geprüften versetzten Szenenstand: 158 Messpunkte / 168 Echos. |
| Punktinspektion | Letztes Echo sowie ein sichtbarer Kartenpunkt direkt per Maus ausgewählt. Direkter Punkt: **613,8 m**, **0,818 s**, **0,486 rel.**, 2 Messungen in der Zelle. Erklärung und Sendebeziehung sichtbar. |
| Pause | Modelluhr bei wiederholtem Ablesen unverändert; Senden deaktiviert; vorhandene Punkte weiter auswählbar. |
| Zeitgeschwindigkeit | ¼×, ½× und 1× geschaltet; entsprechende Auswahl und Modellzeitbeschreibung sichtbar. |
| Seed | Neue Welt erzeugte z. B. `TIEFSEE-15JF97B`. Rückkehr zu `NAUTILUS-07` per Seed-Eingabe und Anwenden stellte Ausgangsszene und leere Karte wieder her. Numerischer Bytevergleich siehe Test 6. |
| Audio-Steuerung | Ton aus/an per Schaltfläche; keine Web-Audio-Fehler oder Warnungen in der Browserkonsole. Signal und zeitliche Freigabe zusätzlich mit einem Audio-API-Testdouble geprüft. |
| Info-Modus | Dialog geöffnet/geschlossen, Modellformel und Einschränkungen sichtbar; auch bei 390 px lesbar und scrollbar. |
| Responsive Ansicht | Bei 390 px war die Dokumentbreite exakt 390 px: kein horizontaler Überlauf. Gestapelte Ansichten und Blindmodus mit vollständigem Bedienfeld geprüft. |
| Abschluss | Browserkonsole erneut auf Fehler/Warnungen geprüft: leere Ergebnisliste. |

## Prüfbilder

- [Blindmodus mit Inspektion](blind-inspection.png)
- [Direkte Auswahl eines Messpunkts](point-selection.png)
- [Bedienfeld bei 390 px Breite](mobile-controls.png)

## Prüfgrenzen

Die Abnahmekriterien sind durch Modelltests und die beschriebenen Browserhandlungen abgedeckt. Eine akustische Beurteilung über reale Lautsprecher oder Kopfhörer wurde nicht durchgeführt. Es gab keine separate Prüfung in Safari oder Firefox und keine physikalische Kalibrierung des Amplitudenmodells. Die Offlinefähigkeit wurde über vollständige lokale Assetauslieferung und das Fehlen externer Abhängigkeiten geprüft; die Netzwerkverbindung des Computers wurde nicht abgeschaltet.

Ein versuchter Bytevergleich zweier Browser-Screenshots wurde nicht als Determinismusnachweis gewertet, weil die Browseraufnahme auch veränderliche UI-Uhrzeit enthielt. Der Determinismusnachweis verwendet stattdessen die tatsächlich bestandenen Bytevergleiche der Modellgeometrie und des ersten Impulses.
