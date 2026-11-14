# Modellbeschreibung

## Geometrie als gemeinsame Quelle

Alle Weltobjekte sind geschlossene Polygone. `createWorld(seed)` erzeugt ihre Punkte durch einen deterministischen Pseudozufallsgenerator; nur „Neue Welt“ wählt zunächst einen neuen zufälligen Seed. `WorldRenderer` zeichnet dieselben Punktlisten, die `castRay` schneidet. Lichtstrahlen im Hintergrund und Schwebeteilchen sind atmosphärische Gestaltung, keine akustischen Objekte. Der Wal ist das vergrößerte Symbol eines punktförmigen Senders/Empfängers und erzeugt keine Selbstechos.

Weltkoordinaten sind in Metern angegeben: x nach rechts, y nach unten. Winkel 0° zeigt nach rechts, +90° nach unten. Die Walachse bestimmt zusammen mit dem Richtungsregler die Kegelmitte. Das Wasser besitzt in dieser Demo keine reflektierende obere Begrenzung.

## Strahlen und Laufzeit

Ein Klick enthält `2 · ceil(Öffnung / 1°) + 1` Strahlen einschließlich Kegelrändern und Mittelstrahl. Der tatsächliche Winkelabstand beträgt maximal 0,5°. Die Öffnung ist auf 8–120° begrenzt. Ein Strahl ist eine Halbgerade mit normierter Richtung d. Der Schnitt mit einer Polygonkante wird über 2D-Kreuzprodukte berechnet. Hinter dem Sender liegende Treffer, parallele Kanten und Treffer außerhalb der Kante werden verworfen. Der kleinste positive Abstand innerhalb von 2.900 m bestimmt die antwortende Oberfläche.

Für einen Abstand r und eine Sendezeit t₀:

```text
c              = 1500 m/s
Auftreffzeit    = t₀ + r/c
Rückkehrzeit    = t₀ + 2r/c
Laufzeit Δt     = 2r/c
gesamter Weg    = 2r
```

Objekte hinter der ersten Oberfläche sind verdeckt. Das Modell verwendet idealisierte diffuse Rückstreuung zum Sender: Der Reflexionswinkel wird nicht spekular berechnet. Es gibt keine zweite Reflexion. Auch sehr kleine Amplituden werden gemessen; eine Hörschwelle wird nicht behauptet oder simuliert. Kleine Ziele zwischen zwei Strahlen können unentdeckt bleiben.

## Ereignisfreigabe und Rekonstruktion

Die Simulation enthält laufende Impulse mit noch nicht sichtbaren Treffern. Nur `advance()` darf ein Echo freigeben, und ausschließlich bei `echo.returnAt <= simulation.time`. Es gibt keine vorgezogene Epsilon-Toleranz. Alle in einem Schritt eingetroffenen Echos werden über mehrere Impulse hinweg nach Rückkehrzeit sortiert. Das verhindert, dass eine frühere Rückkehr eine spätere Messung in einer Zelle überschreibt.

Erst danach entsteht die beobachtbare Messung:

```text
r̂   = c · Δt / 2
p̂.x = origin.x + r̂ · cos(Strahlwinkel)
p̂.y = origin.y + r̂ · sin(Strahlwinkel)
```

`getMapState()` übergibt dem Kartenrenderer die eigene Position, bekannten Sendewinkel, bekannte Weltabmessungen, schon freigegebene Messungen und öffentlich bekannte Sendeparameter. **Keine Polygonpunkte, Objektidentitäten oder zukünftigen Treffer.** Die Welt wird in Blind Exploration vollständig verborgen; der Kartenrenderer bleibt unverändert.

Die Messungen werden dauerhaft gesammelt. Für die Darstellung gibt es 8-m-Zellen; pro Zelle wird die jüngste Messposition und die Anzahl dortiger Messungen gespeichert. Die Punkte werden weder zu fertigen Umrissen verbunden noch werden verdeckte Flächen ergänzt. Kleine Tangentenmarkierungen machen den Winkelabstand der Strahlen sichtbar. Helligkeit hängt von relativer Amplitude ab; frisch empfangene Punkte leuchten kurz auf, erst nach der Freigabe.

Das Raster, eigene Position, 500-m-Maßstab und Entfernungsringe sind bekannte Koordinatenhilfen. Der gestrichelte expandierende Bogen der Echo-Karte ist eine geometriefreie Referenzfront `c · Zeit seit Klick`, keine Aussage über Hindernisse oder vorhandene Echos. In der Welt endet die gezeichnete ausgehende Front an tatsächlichen Treffern; rücklaufende Markierungen bewegen sich entlang der berechneten Strecken.

## Relative Amplitude

```text
D = Diagonale der Bounding Box eines Objekts in m
S = clamp(sqrt(D / 100 m), 0.15, 2)
u = Winkelabstand zur Kegelmitte / halbe Öffnung
B = 0.3 + 0.7 · cos(clamp(u, -1, 1) · π/2)²
A = clamp(R · S · B / (1 + (r / 550 m)²), 0, 1)
```

R ist ein frei gesetzter Reflexionsfaktor: Felsen 1, Boden 0,85, Einzelziel 0,9, Schwarmobjekt 0,6. D ist nur ein Zielgrößenindikator, keine echte akustische Querschnittsfläche. Die Formel ist eine didaktische, begrenzte Dämpfung, keine kalibrierte Sonargleichung und keine Messung biologischer Detektionsleistung. Unterschiedliche Strahlen können dieselbe Oberfläche treffen.

## Zeit, Bewegung und Audio

Die Modelluhr schreitet mit realem Bildabstand × Zeitfaktor voran; 1×, ½× oder ¼×. Die Navigationsgeschwindigkeit beträgt absichtlich beschleunigte 230 m je Modellsekunde; das ist kein biologischer Wert. Bewegung wird in Schritten von maximal 20 ms auf Kollisionen mit festen Flächen geprüft. Die Kollision betrifft das Zentrum des vergrößerten Walsymbols. Audiofreigaben folgen ausschließlich der Modelluhr, ohne separate Echo-Timer. Der Audiokontext wird erst aus einer Nutzerinteraktion angelegt.

Die kurzlebigen synthetischen Signale werden beim Empfang ausgelöst; innerhalb eines Zeichenbildes eingetroffene Strahlen werden in einem Echoklang zusammengefasst. Stereo-Verteilung ist eine Gestaltungshilfe anhand des Strahlwinkels zur aufgezeichneten Walachse. Eine kleine zusätzliche Browser- oder Pufferlatenz ist möglich. Klänge werden nicht vor der errechneten Rückkehr abgespielt. Pause, Reset und Stummschaltung stoppen noch aktive Quellen. Unsichtbare Tabs verarbeiten keine Modellzeit; lange Zeichenpausen werden begrenzt, statt die Simulation unkontrolliert nachzuholen.

## Grenzen der Interpretation

Für jeden Impuls werden Sender- und Empfängerposition auf den Sendeort festgeschrieben. Weiterbewegung verändert diesen alten Messbezug nicht. Ein bewegter realer Empfänger würde andere Rückwege und Ankunftszeiten haben. Alle Ziele sind ebenfalls statisch.

Nicht enthalten sind Schallgeschwindigkeitsprofile, Temperatur, Salzgehalt, Druck, Brechung, Beugung, spekulare Reflexion, Mehrwegeausbreitung, Doppler, Volumenstreuung, Hintergrundrauschen, zeitliche Bandbreitenauflösung und Hörschwellen. Eigenposition und Richtung gelten als exakt bekannt, ohne Positionsdrift oder Winkelrauschen.

Dies ist ausdrücklich **keine Simulation eines Walbewusstseins**, keiner neuronalen Verarbeitung und keiner „Walbilder“. Die Punktkarte ist eine idealisierte Darstellung für Menschen. Aus dieser Demo lassen sich keine Aussagen darüber ableiten, wie Pottwale ihre Umwelt subjektiv erleben oder welche Strukturen ein einzelner realer Klick tatsächlich auflösen kann.
