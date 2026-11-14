# Echoes 3D – Modellbeschreibung

Die App ist ein vereinfachtes akustisches Messinstrument in einer erfundenen Welt. Sie simuliert keine Wahrnehmung oder neuronale Verarbeitung eines Wals.

## Eine Geometrie für Welt und Echos

`src3d/world.js` erzeugt deterministisch aus dem Seed Listen von Eckpunkten und Dreiecksindizes. Aus diesen Listen entstehen sowohl die sichtbaren Three.js-Meshes als auch die Dreiecke für Strahlenschnitte. Ein Bounding-Volume-Hierarchy-Suchbaum beschleunigt dieselben Schnitte; er fügt keine andere Geometrie hinzu.

Die Welt umfasst einen Meeresboden (2.200 m breit, 3.800 m lang), seitliche Felsformationen, zwei größere Felsen, 20 statische Schwarmobjekte, ein größeres Ziel hinter dem Durchgang sowie eine 180 m dicke Felswand mit wirklicher Öffnung. Der Durchgang ist eine polygonale Annäherung an eine Ellipse mit Halbachsen 175 und 195 m. Seine Mitte variiert mit dem Seed. Die Fläche ist ausgespart; dort wird weder ein unsichtbarer Treffer noch eine künstlich entfernte Echospur erzeugt.

Koordinaten: x quer, y nach oben (negative Werte entsprechen Tiefe), z vorwärts. Der navigierbare Bereich reicht von x = −780 bis 780, y = −950 bis −100 und z = 20 bis 3.020 m. Der Wal startet bei (0, −430, 120).

## Klick, Treffer und Rückkehr

Die erste Version verwendet **c = 1.500 m/s**, räumlich und zeitlich konstant. Die vom Wal getrennt einstellbare Schallrichtung besitzt einen horizontalen Versatz und einen Höhenwinkel. Die Kegelöffnung beträgt 16–90°.

Ein Gitter aus nominalen Winkeln tastet den Kegel ab. Der Abstand ist höchstens 2,5°. Ein engerer Kegel behält mindestens 13 Schritte pro Halbachse: Bei 64° beträgt der Schritt etwa 2,46°, bei 24° etwa 0,92°. Fokus liefert daher tatsächlich feinere Richtungsinformationen.

Jede nominale Richtung erhält eine kleine, vom Seed und der Klicknummer reproduzierbar bestimmte Abweichung innerhalb ihrer Winkelzelle. Richtungen außerhalb des Schallkegels sind ausgeschlossen. Der wahre Strahl wird mit allen potenziell getroffenen Dreiecken geschnitten. Nur sein nächster positiver Treffer innerhalb von 2.700 m antwortet. Vorderflächen verdecken Ziele dahinter.

Für einen Treffer in Entfernung r:

```text
Hinweg              = r
Rückweg             = r
Auftreffen          = Sendezeit + r / c
Echo-Laufzeit Δt     = 2r / c
Freigabezeit        = Sendezeit + Δt
```

Die Echoansicht erhält erst dann ein Messereignis, wenn die Modellzeit die Freigabezeit erreicht. Es gibt keine vorzeitige Freigabe durch eine Toleranz. Beim Auftreffen allein wird noch kein Punkt sichtbar. Alle in einem Bild angekommenen Ereignisse werden vor der Zusammenführung nach ihrer Rückkehrzeit sortiert. Dasselbe Freigabegatter steuert das Echo-Audio.

Die goldenen Bögen zeigen nur eine Referenzfront aus bekannten Sendeparametern mit Radius c · Zeit seit Aussendung. Sie bilden keine reflektierten oder abgeschatteten Wellen ab und liefern der Karte keine Objektinformation.

## Messung und Rekonstruktion

Die tatsächliche Laufzeit stammt aus dem geometrischen Schnitt. Das menschliche Messinstrument schätzt die Entfernung auf einem 3-m-Raster:

```text
r̂ = 3 m · round(r / 3 m)
p̂ = Sendeposition + r̂ · nominale Strahlrichtung
```

Da die tatsächliche Beleuchtungsrichtung etwas von der nominalen Richtung abweicht, liegen die angezeigten Punkte nicht automatisch exakt auf einer perfekten Oberfläche. Eine einzelne Messung hat die angenäherte räumliche Unsicherheit

```text
σ = max(2,5 m, r · tan(Winkelabstand / 2) + 1,5 m).
```

`EchoCloud` führt nur empfangene Messungen in festen 24-m-Raumzellen zusammen. Jede Zelle speichert gewichtete Position, Messanzahl, Stärke, jüngstes empfangenes Ereignis und bis zu zwölf Sendepositionen mit mindestens 70 m Abstand zueinander. Positionen werden invers mit σ² gewichtet. Die dargestellte Zellunsicherheit ist die Wurzel der gewichteten mittleren Einzelvarianz, geteilt durch die Wurzel der Anzahl räumlich getrennter Sendepositionen; Untergrenze 2,5 m.

Dies ist eine didaktische Fusionsregel, kein kalibriertes Konfidenzintervall und kein Beleg statistischer Unabhängigkeit. Eine Zellgrenze kann benachbarte Messungen trennen; verschiedene Oberflächen können in dieselbe Zelle fallen. Die unabhängige Genauigkeit der Eigenposition wird vorausgesetzt. Wiederholungen vom gleichen Ort zählen nicht als weitere räumliche Positionen, können aber zusätzliche Oberflächenproben liefern. Von einer anderen Seite werden zuvor verdeckte Flächen erreichbar.

Der Echo-Renderer erhält ausschließlich Eigenpose, bereits empfangene Messzellen sowie öffentliche Parameter ausgesandter Klicks. Keine Objektnamen, Dreiecke oder zukünftigen Treffer werden an die Echo-Darstellung übergeben. Es gibt keine vervollständigten Silhouetten oder aus der Weltgeometrie erzeugten Verbindungsflächen. Die kleine Draufsicht zeichnet ebenfalls nur Messzellen und den eigenen Weg.

## Relative Stärke und Klang

Die Echoamplitude verwendet Entfernung, Kegelposition und die größte Ausdehnung des getroffenen Meshes als grobe Zielgröße:

```text
A = clamp(Materialfaktor · clamp(sqrt(Zielgröße / 130 m), 0,15, 2)
          · Kegelfaktor / (1 + (r / 650 m)²), 0,001, 1)
Kegelfaktor = 0,25 + 0,75 · cos(π · Winkelabstand_zur_Achse / Kegelöffnung)²
```

Das ist eine qualitative, bewusst begrenzte Abnahme und kein in dB kalibriertes Sonargleichungsmodell. Materialfaktoren sind gewählte Modellparameter, keine gemessenen Streukoeffizienten. Einfallswinkel und tatsächliche akustische Zielstärke fehlen.

Der 18-ms-Klick entsteht lokal synthetisch, ohne Walaufnahme. Der Audiokontext wird erst nach Nutzerinteraktion aktiviert. Eingetroffene Echos werden pro Bild in bis zu drei seitliche Gruppen gemischt, um Hunderte gleichzeitiger Stimmen zu vermeiden. Die Links-/Rechts-Verteilung orientiert sich am Sendekegel relativ zur Walachse bei Aussendung und dient Menschen als Navigationshilfe. Die Wiedergabe kann durch Browser- und Audiopufferlatenz zusätzlich verspätet sein. Pause, Reset und Stummschaltung stoppen laufende Klänge.

## Bewegung, Uhr und Spielziel

Die Navigation verwendet maximal 115 m pro Modellsekunde, mit Shift 175 m/s. Die Beschleunigung ist geglättet. Q/E steigen oder sinken mit 80 m/s. Das sind deutlich beschleunigte Erkundungsparameter, keine biologischen Schwimmgeschwindigkeiten. Auch das etwa 100 m lange Walsymbol ist absichtlich vergrößert.

Bewegung wird in Schritten von höchstens 25 ms Modellzeit geprüft. Ein Mittelpunkt und sechs um 12 m versetzte Strahlen prüfen die zurückgelegte Strecke auf Oberflächen. Dies ist eine angenäherte Kollisionshülle um das Symbolzentrum, keine vollständige Kollision der sichtbaren Flossen. Die Weltgrenzen beschränken die Navigation zusätzlich.

Das Spielziel wird erreicht, wenn das Zentrum zuerst die vordere und anschließend die hintere Ebene der realen Tunnelöffnung durchquert. Die Prüfung verwendet eine vorsichtig verkleinerte Ellipse. Es gibt keine Punktefreigabe oder Erfolgsauslösung durch bloße Nähe zum Ziel.

Eine Modelluhr steuert Bewegung, automatisches Senden, Freigabe und Klang. Pause stoppt sie; Zeitlupe skaliert sie. Ausgeblendete Tabs halten an. Die App begrenzt sehr lange Bildabstände auf 50 ms: Unter hoher Last vergeht Modellzeit langsamer als Echtzeit. Die angezeigte Modellzeit bleibt maßgeblich.

## Grenzen der biologischen Interpretation

- Keine Darstellung des subjektiven Erlebens, keine Aussagen über neuronale Verarbeitung.
- Keine Behauptung, ein realer Klick liefere eine solche räumliche Punktkarte.
- Alle Ziele stehen still. Der gedachte Empfänger jedes Klicks bleibt am gespeicherten Sendeort, während das Walsymbol weiter schwimmen kann.
- Gerade Strahlen und idealisierte diffuse Rückstreuung; keine Brechung, Beugung, Mehrfachreflexion, Doppler oder Umgebungsrauschen.
- Temperatur, Salzgehalt, Druck und Tiefenprofile beeinflussen c hier nicht.
- Geometrische Größe, Stärke, Unsicherheit, Bewegung, Symboldimensionen, Farben und Stereo-Klang sind didaktische Annahmen.

Der besondere Effekt entsteht durch tatsächlich hinzukommende Messinformationen. Die Visualisierung ist kein wissenschaftlich validiertes Modell des Walgehörs.
