# Screener

Ein privates Lernprojekt: eine geprüfte Liste von Unternehmen, deren Zahlen nur aus amtlichen Berichten stammen.

**Stand: im Aufbau, noch keine Daten.**

- Jede Firmenzahl trägt Wert, Einheit, Währung, Zeitraum und einen Link auf den Bericht, in dem sie steht.
- Was sich nicht belegen lässt, bleibt leer und nennt den Grund.
- Hier liegt nur das Programm. Zugangsdaten, persönliche Angaben und eigene Bewertungen gehören nicht hierher.

## Tests in einer Cloud-Sitzung

Im Ordner des Repositorys `bash test.sh` ausführen. Python 3 und Git genügen, beides ist dort schon vorhanden, installiert werden muss nichts.
Grün heißt: Am Ende steht `OK`, und kein Test wurde übersprungen.
Nach dem Commit und vor dem Push zusätzlich `python3 gate/scan.py` ausführen. Es muss `0 findings` melden.

Keine Anlageberatung und keine Empfehlung.
