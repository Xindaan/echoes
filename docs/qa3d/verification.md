# Echoes 3D – tatsächlich durchgeführte Prüfung

Datum: 9. September 2026. Lokal unter `http://127.0.0.1:5186/`, Node.js und Chromium über Browser-Steuerung. Keine Cloud-Dienste und keine externen Assets. Dieses Protokoll betrifft die 3D-Erweiterung; die ursprüngliche 2D-Prüfung liegt unter `docs/qa/verification.md`.

## Pass A – Quell- und Änderungsprüfung

Das Projekt ist kein Git-Repository. Die neuen Module, geänderten Einstiegspunkte, Server-Freigaben, Paket-Skripte und Dokumentation wurden direkt gelesen und gegen die erhaltene 2D-Version geprüft.

- Welt und Akustik verwenden dieselben Eckpunkte und Dreiecksindizes.
- Die Echo-Darstellung und die Draufsicht bekommen keine Objektgeometrie oder zukünftigen Treffer.
- Freigabe erfolgt ausschließlich bei erreichter geometrischer Rückkehrzeit; Audio verwendet dieselben eingetroffenen Ereignisse.
- Reset entfernt Messdaten, Impulse und Missionsfortschritt; Dialogzustände sind gegen einen gleichzeitig erfolgenden Reset abgesichert.
- Der lokale Server gibt nur benannte Assets frei; keine Projektdateien oder externe Verbindungen.
- Three.js und seine Abhängigkeit liegen lokal, inklusive Lizenz.
- Die bestehende 2D-Anwendung bleibt unter `labor-2d.html` verfügbar.

Behobene Befunde: nach innen orientierte Wal-Seitendreiecke; voneinander abweichende Polduplikate in prozeduralen Felsen mit echten Geometrielücken; zu großer seitlicher Kameraversatz auf schmalen Displays. Felsoberflächen besitzen jetzt einen automatisierten Test auf geschlossene geometrische Kanten. Stereo-Richtung berücksichtigt den Versatz des Sendekegels zur Walachse.

## Pass B – automatisierte Verhaltenstests

`npm run check`: **13 Anwendungsmodule syntaktisch gültig**.

`npm test`: **35 Tests bestanden, 0 fehlgeschlagen**. Nach der abschließenden Anpassung der Stereo-Richtung wurde gezielt `node --test tests/3d-model.test.js` ausgeführt: **13 Tests bestanden** einschließlich des seitlich ausgerichteten Kegels.

Ein erster HTTP-Test durfte innerhalb der eingeschränkten Ausführungsumgebung keinen Loopback-Port öffnen (`listen EPERM`). Die anschließend freigegebene Ausführung des lokalen Tests bestand. Dies war eine Ausführungsbeschränkung, kein Fehler des App-Servers.

| Abnahmekriterium / Verhalten | Tatsächlich geprüft |
|---|---|
| Außerhalb des Kegels kein Echo | Ziele seitlich, oberhalb und hinter dem Sender ausgeschlossen; seitliches Ausrichten erfasst das zuvor ausgeschlossene Ziel. |
| Doppelte Entfernung, doppelte Laufzeit | Exakte Strahlschnitte an 500 und 1.000 m entfernten Flächen und Δt = 2r/1.500. |
| Mehr Blickwinkel verbessern Rekonstruktion | Zwei gegenüberliegende Sendepositionen erfassen Vorder- und Rückseite eines Körpers. Der Abdeckungsfehler der Referenzflächen sinkt auf weniger als 20 % des Einseitenwerts. |
| Ferne Echos erscheinen später | Nahe und ferne Flächen im selben Kegel; Zwischenzeit enthält ausschließlich die nahen Echos. |
| Keine vorzeitige Information | Direkt vor der exakten Freigabe null Messungen; erst beim Erreichen des Zeitpunkts Freigabe. Keine zukünftigen Treffer im Echo-Zustand. |
| Reset / identischer Seed | Byte-identische Objektgeometrie und erster Impuls; anderer Seed erzeugt andere Geometrie. Karte und Missionszustand werden geleert. |
| Gemeinsame Geometrie und Abschattung | Suchbaum gegen direkte Dreiecksschnitte; erster Körper verdeckt einen zweiten. Geschlossene Oberflächen aller prozeduralen Felsen und Ziele. |
| Tatsächlicher Durchgang | Öffnung lässt Navigation zu, massive Wand blockiert. Durchqueren, Reset und erneutes Durchqueren erfolgreich. |
| Messunschärfe / Fokus | Weitere räumliche Sendepositionen verringern die Unsicherheit; gleiche Position zählt nicht zusätzlich. Fokus hat feinere Winkelauflösung. |
| Zeit und Bedienung | Pause und Zeitlupe steuern Bewegung, Senden und Empfang gemeinsam. Kurze 3D-Taps, gehaltene und gegensätzliche Eingaben, Freigabe aller Achsen. |
| Audio | Kein Audiokontext vor Aktivierung; kurze begrenzte Synthese; keine Zukunftsechos; räumliche Gruppen nur aus eingetroffenen Ereignissen; Stoppen bei Stummschaltung/Pause. |
| Offline-Server | Alle 2D-/3D-Assets sowie beide Three.js-Dateien und Lizenz erreichbar; Projektdateien und POST-Anfragen gesperrt; CSP verbietet externe Verbindungen. |

Die 35 Tests umfassen 13 Tests des 3D-Modells, zwei neue 3D-Eingabetests, drei Audiotests und die bestehenden 2D-/HTTP-Regressionen.

## Praktische Browserprüfung

- Startseite und laufende 3D-Ansicht geöffnet. Vor dem ersten Echo **0 Messzellen**; während „Schall unterwegs“ weiterhin leer; nach Rückkehr Messpunkte sichtbar.
- Eine komplette Expedition ausschließlich im Modus **Echowelt** durchgespielt: **13 Klicks, 2.678 Messzellen, 1.497 m Strecke**, Ziel hinter der Tunnelwand erreicht. Keine Einblendung der realen Welt während dieses Durchlaufs.
- Abschließender zweiter Blind-Durchlauf nach den Geometriekorrekturen: **13 Klicks, 2.619 Messzellen, 1.502 m Strecke**, Erfolg bei **X 189 / Z 1.610**. [Abschlussansicht](complete.jpg).
- „Diese Expedition noch einmal“ setzte auf **430 m Tiefe, X 0 / Z 120** zurück. Start und erneutes Senden funktionierten.
- Sichtbare Aufstiegssteuerung änderte die Tiefe von **430 auf 417 m**.
- Fokus schaltete von **64° auf 24°**, ¼× wurde aktiv; zunächst keine, später zurückgekehrte Messungen.
- Pause deaktivierte Senden und hielt die Modelluhr an. Modell- und Ausrichtungsdialoge öffnen/schließen; bestehende Pause bleibt erhalten.
- Ziehen in der Szene änderte Orientierung auf etwa **010° / Neigung −3°**. Ein kurzer W-Tastendruck bewegte das Tier vorwärts.
- Richtungs- und Höhenregler per Tastatur verändert. Rückkehr in die Simulation funktionierte.
- Einen sichtbaren Echo-Punkt direkt angeklickt: **1.476 m geschätzte Entfernung, 1,967 s Modelllaufzeit, ca. 33,2 m Unsicherheit**, Richtungswinkel und Annahmen sichtbar. „Echo prüfen“ ebenfalls bedient.
- **Welt & Echo** zeigt beide Szenen mit derselben Kamera. Umschalten zurück in die Echowelt funktioniert.
- Schmale Ansicht **390 × 844 px** geprüft: Canvas, Navigation, Senden, Einstellungen, Seed-Eingabe und Vergleich bedienbar. Dokumentbreite **390 px**, kein horizontaler Überlauf. Danach normale Browsergröße wiederhergestellt.
- Seed **ABYSS-42** über die Oberfläche angewendet, neu gestartet, gesendet und Welt/Echo-Vergleich geöffnet.
- Browserkonsole auf Fehler und Warnungen geprüft: **keine** während der geprüften Bedienung.

Screenshots: [Desktop-Vergleich](desktop.jpg), [schmale Ansicht](mobile.jpg). Screenshots sind ergänzende visuelle Evidenz; die Zeit- und Geometriegarantien werden durch die numerischen Tests geprüft.

## Grenzen dieser Prüfung

Keine akustische Qualitätsbeurteilung über Lautsprecher oder Kopfhörer. Die Synthese und zeitliche Auslösung wurden automatisiert überprüft. Keine vollständige Bildschirmleser-Prüfung, keine Prüfung auf einem physischen Touch-Gerät, keine Langzeit- oder Lastmessung. WebGL-Verlust und der angezeigte Fallback wurden im Quellcode geprüft, aber nicht künstlich ausgelöst. Keine wissenschaftliche Validierung eines Modells des Walgehörs.
