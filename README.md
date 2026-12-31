# Hausplan

Lokaler Browserplaner für das anhand der bereitgestellten EG- und OG-Grundrisse modellierte Haus. Die 2D- und 3D-Ansichten verwenden dasselbe Projektmodell.

## Start

Voraussetzung ist Node.js mit npm. Im Projektordner:

```powershell
npm install
npm run dev
```

Die vom Server angezeigte lokale Adresse im Desktop-Browser öffnen. Für den Produktionsbuild `npm run build`, für Tests `npm test` und für die Lintprüfung `npm run lint` ausführen.

## Bedienung

- **Geschoss** links wählen und zwischen **2D-Grundriss** und **3D-Ansicht** wechseln. In 2D verschiebt Ziehen die Ansicht, in 3D dreht Ziehen die Ansicht; das Mausrad zoomt. In 3D verschiebt Ziehen mit der rechten Maustaste die Ansicht. **Küche ansehen** und **Wohnzimmer ansehen** öffnen Innenperspektiven und blenden dafür Obergeschoss und Dächer aus.
- Fassaden- und Fensterrahmenfarbe links auswählen; das Garagentor verwendet immer die Fensterrahmenfarbe. Geschosse, Dach und Techniksysteme lassen sich ein- und ausblenden.
- Unter **Gebäudehöhen nach Schnitt A–A** sind Geschoss- und Garagenhöhen, Dachanstieg und Firstverlauf einstellbar. Der Dachanstieg ist der vertikale Höhenunterschied zwischen Traufe und First. Die Ausgangswerte stammen aus dem Schnitt vom 13.12.2026.
- Mit **Länge messen** zwei Punkte im 2D-Grundriss oder auf sichtbaren Bauteilflächen in 3D anklicken. Die orange Strecke und ihre Länge erscheinen direkt in der Ansicht. Ein weiterer Klick beginnt eine neue Messung; **Messung löschen** entfernt die aktuelle Strecke. Messungen sind temporär und werden nicht im Projekt gespeichert.
- Ein Haustechnik-Werkzeug rechts wählen und in 2D in das gewählte Geschoss klicken. Punkte können über die Elementliste oder direkt in der Ansicht ausgewählt und über ihre X-, Z- und Höhenwerte verschoben werden. Die Höhe bezieht sich auf den modellierten Fußboden des jeweiligen Geschosses.
- Für eine Leitung mindestens zwei Stützpunkte anklicken und **Fertigstellen** wählen. Die eingestellte Höhe gilt für den jeweils nächsten Stützpunkt; anschließend können alle Koordinaten und Höhen in den Eigenschaften bearbeitet werden. Ein Wechsel des Werkzeugs oder Geschosses verwirft nach Bestätigung einen unfertigen Verlauf.
- Änderungen werden automatisch im lokalen Speicher dieses Browsers abgelegt. **Projekt exportieren** erstellt zusätzlich eine JSON-Sicherung; **Importieren** ersetzt nach Bestätigung das aktuelle Projekt. Wird das Speichern oder Laden blockiert, erscheint eine Fehlermeldung. Der Browser-Speicher kann beispielsweise beim Löschen von Browserdaten verloren gehen – deshalb regelmäßig exportieren.

## Modellgrenzen

Die Hausbreite von 9,49 m und der rechteckige Grundkörper stammen aus den Grundrissen. Schnitt A–A ergänzt die Geschosshöhen von jeweils 2,76 m von Oberkante Fertigfußboden zu Oberkante Fertigfußboden, die Garagenhöhe von 2,50 m, die Garagenbreite von 6,25 m, die Dachneigung von 25° und den Dachanstieg von 2,49 m. Die im Schnitt dargestellten Giebelfenster sind im EG 0,885 m hoch bei einer Brüstungshöhe von 1,575 m und im OG 1,135 m hoch bei einer Brüstungshöhe von 0,96 m. Der Dachüberstand beträgt an den Traufseiten 0,40 m und an den Giebelseiten 0,30 m. Das Flachdach der Garage ist mit einem 0,30 m starken Aufbau und einer einfach dargestellten Begrünung modelliert.

Die Küche im EG folgt dem Grundriss und den fotorealistischen Ansichten der Küchenplanung und liegt an der Nordseite des offenen Wohn-/Essbereichs vor der Speisekammer: Die Küchenzeile mit Spüle, schwarzer Armatur, Nischenrückwand und zwei Reihen Oberschränken verläuft an der Nordwand bis zum Backofen-Hochschrank in der Ecke zur Ostwand, die Halbinsel mit Kochfeld und zentralem Dunstabzug schließt südlich des Seitenfensters an die Ostwand an. Vor der Speisekammer stehen Hochschränke bündig mit dem Ende ihrer Südwand; die Speisekammer wird durch eine Tür betreten, die wie eine Hochschrankfront aussieht. Im Rundgang öffnet sie sich wie die übrigen Türen. Die grifflosen Fronten sind in der Ballerina-Farbe Yoko Silk (warmes Sandbeige, seidenmatt) dargestellt, Arbeitsplatten und Nischenrückwand steingrau, die Speisekammer hat einfache Regale an Nord- und Westwand. Warme Deckenspots und ein weiches Fülllicht ersetzen in der Innenansicht das fehlende indirekte Licht. Der Holzboden ergänzt den offenen Wohn-/Essbereich. Da die Vorlage keine vermaßten Küchengrundrisse enthält, sind Schrankaufteilung, Abmessungen, die Lage der Speisekammerwand und der Speisekammertür näherungsweise übertragen; der Farbton ist aus dem Frontmuster des Herstellers gemittelt.

Der Wohn- und Essbereich ist nach denselben Ansichten eingerichtet: Mittig steht ein Eichentisch mit Mittelsäule, sechs Gedecken und acht anthrazitfarbenen Schalensesseln auf Drehfüßen, darüber eine Pendelleuchte aus Holzlamellen. Im Wohnteil steht ein graues Ecksofa mit hellen und grünen Kissen an Ost- und Südwand, davor Teppich und Couchtisch; gegenüber hängt der Fernseher an der Wand zum Flur über einem Eichen-Lowboard, daneben steht eine Dreibein-Stehleuchte. An der Ostwand hängen Wanduhr und Porträtleiste, über dem Sofa drei Landschaftsbilder, an der Speisekammerwand das Orchideenbild. Die Ansichten zeigen keine Treppe; Sideboard mit Tischleuchte und Vase, eine große Pflanze und Holzlamellen vom Boden bis zur Decke stehen deshalb an der offenen Seite der Treppe, die Lamellen schirmen ihren unteren Lauf ab. Möbel, Leuchten und Dekoration sind illustrativ, ihre Maße und Positionen geschätzt; im Rundgang lassen sich die Möbel nicht durchqueren.

Innenwände, nicht bemaßte Öffnungspositionen und -höhen, Treppe, Dachdetails, Vordach über der Haustür und Garagendetails sind teilweise vereinfacht oder geschätzt. Geschosshöhen, Dachanstieg und Firstverlauf bleiben veränderbar; bei abweichenden Werten entspricht die Dachgeometrie nicht mehr dem Schnitt. Nicht eindeutig bemaßte Maße und Positionen müssen anhand aktueller Ansichten und Schnitte überprüft werden. Die Grundrisse und der Schnitt sind nicht im Projekt eingebettet. Beim Laden eines Projekts werden nur die exakten bisherigen Standardhöhen automatisch auf die Schnittwerte aktualisiert; individuell veränderte Höhen bleiben erhalten.

Die Materialien und die Umgebung der 3D-Ansicht (insbesondere Dachdeckung und -details, Pflaster, Rasen, Bäume und Beete) sind illustrative Annahmen und keine bestätigte Ausführung. Die Garage liegt 1,50 m von der linken Nachbargrenze entfernt. Links neben der Hofeinfahrt erstreckt sich ein 0,80 m breiter Grünstreifen mit Hortensien von der Straße bis zur Garage. Ein weiterer, 0,50 m breiter Grünstreifen mit Hortensien führt von der Hausfront entlang der linken Außenwand bis kurz vor das Seitenfenster neben der Haustür. Die Beleuchtung und der Bildschirm beeinflussen die Farbwiedergabe; für die endgültige Farbwahl sind echte Materialmuster erforderlich. Die Oberflächen werden lokal bereitgestellt.

Die lokal eingebundenen Fototexturen und das HDR-Tageslicht stammen von Poly Haven: [Grey Roof 01](https://polyhaven.com/a/grey_roof_01), [White Plaster 02](https://polyhaven.com/a/white_plaster_02), [Concrete Tiles 02](https://polyhaven.com/a/concrete_tiles_02) und [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky). Der Rasen stammt von [ambientCG, Grass004](https://ambientcg.com/a/Grass004). Alle stehen unter CC0 ([Poly Haven](https://polyhaven.com/license), [ambientCG](https://docs.ambientcg.com/license/)). Beim Betrieb der Anwendung werden keine Dateien von diesen Anbietern geladen.

Die Elektro- und Lüftungselemente sind frei platzierbare Entwurfssymbole und manuell gezeichnete Leitungen. Es gibt keine automatische Leitungsführung, Kollisionsprüfung, Elektroauslegung, Luftmengenberechnung oder Normprüfung. Das Modell ersetzt keine Ausführungs- oder Fachplanung; zuständige Fachleute müssen die Planung prüfen.
