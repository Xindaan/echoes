# Echoes · 01.01.2027

**Ziel (Vorschlag)**

Eine räumliche Expedition soll zeigen, wann und wie aus zurückgekehrten Echos eine Karte entsteht. Vor Ablauf der Laufzeit bleibt die Messung unsichtbar. Ein identischer Seed und identische Eingaben ergeben dieselben Messwerte.

## Status

- Der 3D-Start lädt lokal gebündelte, minimierte Three.js-Module. Das 2D-Labor bleibt unabhängig.
- Renderer und Draufsicht teilen die Punkte eines Messstands. Die einzelnen Messwerte sind weiterhin inspizierbar.
- Syntaxprüfung, 38 Tests und Pages-Build bestanden. WebGL-Bilder und Karten stimmten in den geprüften Ansichten vor und nach dem Umbau überein.

## Grenzen

Die WebGL-Probe verwendete Software-Rendering. Die Laufzeit auf anderer Grafikhardware bleibt geräteabhängig.

## Offene Entscheidungen

Keine.

## Nächster Schritt

Bei Folgeänderungen an T-0001 beide Three.js-Module und die Lizenz gemeinsam prüfen. Bei T-0002 insbesondere die Reihenfolge der Rückkehrereignisse, die Auswahl und Reset mit demselben Messstand testen.

## Letzte Abschlüsse

- T-0001 · Download für die 3D-Ansicht verkleinert.
- T-0002 · Anzeigepunkte je Messzelle wiederverwendet.
<!-- snapshot-ende -->
