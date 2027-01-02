# Heel Leuven: iedereen die vandaag blokt op een eiland

2 januari 2027. De gebruiker koos de aanpak en vroeg om het ontwerp te schrijven en het te bouwen.

## Wat en waarom

Naast het eiland van je groep en Mijn Leuven komt er een eiland van heel VTK, dat elke dag leeg begint en
volloopt met wat iedereen die dag bouwt. Zo zie je in de blok dat je niet alleen zit, ook zonder groep.
Het bestuur zet het tijdelijk aan op de site.

## Wat de gebruiker besliste

- Een tik op een gebouw toont enkel initialen ("M.V.I."), voor iedereen dezelfde regel.
- Het blijft altijd **een** groot eiland, hoe druk het ook is. Geen eiland 2 van 3.
- De telefoon tekent het eiland zelf (aanpak A hieronder).
- Aan en uit op de site, tijdelijk.

## Aanpakken

- **A, gekozen: de telefoon tekent het.** Plannen van 800 en 1600 percelen, met de bodem in stukken. Het
  eiland leeft zoals de andere (dag en nacht, verkeer, inzoomen, aantikken). Zwaarder op een oud toestel.
- B: de site tekent een beeld voor iedereen. Licht, maar stil en wazig bij het inzoomen.
- Meer eilanden zoals bij een groep: viel af, de gebruiker wil er een.

## Wat je ziet

- **Blokken**: onder de twee tegels (groep, Mijn Leuven) een brede tegel "Heel Leuven, 143 gebouwen vandaag".
  Loopt je teller, dan een rij onder de twee andere. Staat de schakelaar uit, dan staat er niets.
- **Het scherm** (`heel-leuven`): het eiland van vandaag met hoeveel gebouwen en hoeveel in aanbouw. Een tik
  opent het over het hele scherm; daar zoom je in en tik je gebouwen aan: "M.V.I." en "Universiteitshal, in aanbouw".
- Wat erop staat: alles wat vandaag begon of af raakte, en elke werf van nu. Ook ruines, zoals bij een groep.
  Om middernacht begint het opnieuw; terugbladeren kan niet.
- Jij wandelt er rond. Geen figuren van anderen, geen ranglijst, geen tijd, geen bezoek.

## Regels op de server

- `GET /api/app/v1/studeren/heel-leuven`, voor leden. Uit: `NOT_FOUND`.
- Het antwoord bevat initialen, gebouw en stand. Nooit een naam, een account-id, het echte id van een gebouw
  of hoelang iemand studeerde. Wat van jou is, is gemarkeerd.
- Een verborgen gebouw ziet enkel wie het kent.
- Hoogstens 1600 gebouwen. Zijn het er meer, dan vallen de oudste die af zijn weg, nooit een werf van nu;
  het totaal blijft juist.
- Het rekenwerk is voor iedereen hetzelfde en blijft twintig seconden in het geheugen.
- Admin > Website > App > Blokken: aan of uit, met een laatste dag die leeg mag blijven. Begint uit.

## Eigen keuzes

- Geen opt-out: er staan enkel initialen. Dat is gezegd aan de gebruiker.
- De grote plannen staan in een eigen bestand dat pas geladen wordt als het nodig is.

## Niet

Vorige dagen, filters, namen, een ranglijst, een melding.

## Nakijken

Tests op de site voor de schakelaar, de grens, de initialen en wat er niet in het antwoord mag staan. In de app:
het eiland met 0, 30, 400, 800 en 1600 gebouwen in de drie thema's, en hoe snel het tekent. Een echt toestel
moet de gebruiker zelf proberen.
