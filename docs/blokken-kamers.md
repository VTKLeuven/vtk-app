# Blokken in vier kamers (werk in uitvoering)

Branch `blokken-kamers`, 16 december 2026. Nog niet op `main`, nog geen EAS Update,
Burgieclan nog niet meegetrokken. De gebruiker testte een eerste versie in Expo Go en wil
nog aanpassingen; welke, staat nog niet vast.

## Waarom

Feedback van gebruikers: samen blokken (Studies › Blokken) is "een hele app op zich, gelimit
tot één tab van één pagina": dicht en moeilijk om iets te vinden. Drie indelingen staan in het
canvas https://claude.ai/artifact/SPibTXmHTqTLqo6cdX9335 (A Vier kamers, B Register, C Jij en
wij, met een tabel waar elke functie staat). De gebruiker koos A en vroeg een tweede ronde:

- drie pillenbalken onder elkaar (Studies, de kamers, Timer/Stopwatch/Pomodoro) is te heftig;
- de rijen onder Leuven en Jij waren saai: liever kaarten met beeld.

Daarna: "A ronde 2 implementeren, en zet timer/stopwatch/pomodoro naast je vak als keuze."

## Wat er staat

- `src/components/studies/BlokKamers.tsx`: `RoomBar` (woorden met een streep, bewaard in
  `blok.kamer`, een geel bolletje bij Bouwen tijdens een sessie), `ChapterChips`, `ScopeMenu`
  (kleine pil met een blad in plaats van een balk).
- **Bouwen** (`BlokStart.tsx`): gebouw, tijd, één rij met de manier ("Timer ▾", blad met
  uitleg en pomodorolengte) en je vak, Beginnen, een regel met wie er zit die naar Groep gaat.
  Vak en taken wonen in `BlokkenView` (`draft`), zodat ze een kamerwissel overleven.
- **Groep** (`GroepKamer.tsx`, `GroupRoom`/`NoGroup`): naam met "Andere groep", hoofdstukken
  Ranglijst, Examens, Eiland (eigen periode met pijlen, groepsfoto), Leden (gezichten, code,
  doel, instellingen, nieuwe groep). `studiegroep/[id].tsx` is nu een dunne schil hierrond.
- **Leuven** (`LeuvenKamer.tsx`, `LeuvenRoom`): eiland met de periode erop, bouwwerk als kaart,
  "Wat je bouwde" als strook (ruïne ruimen), bezoek, per vak. **Jij** (`JijRoom`): profiel,
  volgende examen, je cijfers met doelen, tegels Verzameling/Winkel/Je figuur/Tekenen,
  instellingen. `leuven.tsx` toont beide onder elkaar.
- `BlokInstellingen.tsx`: `SettingsList` en één bron voor slot en pomodoro
  (`useLockChoice`, `usePomodoro`, `chooseLock`, `savePomodoro`, met `useSyncExternalStore`).
- De ronde knop in de kop: instellingen (blad in `BlokkenView`), in Groep die van de groep.
- `usePagerLock` op elke horizontale lijst in een kamer (`PeriodPager`, weekstrook van de
  examens, groepsfoto, strook van wat je bouwde).
- Weg: `BlokTegels.tsx` (`ShowcaseTiles`), `LandmarkPill`, `LandmarkCard`, `PeriodSwipe`.
- AGENTS.md (Studies) beschrijft de kamers al.

## Afwijkingen van het ontwerp om na te vragen

- Je volgende examen (`NextExamCard`) staat in Jij; de gebruiker vroeg het vroeger op Blokken.
- De pil om een groot bouwwerk te kiezen staat niet meer op Bouwen (wel in Leuven, en in het
  blad met alle gebouwen). Ze stond er omdat niemand het vond.
- Het eiland van Leuven wisselt van periode met pijlen, niet meer met een veeg.
- De ranglijst van een groep vergeet haar periode als je naar een ander hoofdstuk gaat.
- De reeks staat in Jij twee keer (profiel en cijfers).

## Review

Een reviewer-subagent keek drie rondes; opgelost: de kamerbalk onder de werf tijdens een
sessie, vak en taken die verdwenen, de klok die elke kamer elke seconde hertekende, een blad
dat een ander verving, en instellingen die op drie plaatsen uit elkaar liepen. Laatste oordeel:
tevreden.

## Nog te doen voor `main`

1. De aanpassingen van de gebruiker na het testen.
2. Burgieclan: `frontend/src/components/blokken/` meetrekken (nieuwe schermen met de hand,
   zie CLAUDE.md).
3. Mergen naar `main`, `npm run check`, EAS Update naar preview en daarna productie (AGENTS.md).
4. Dit bestand weghalen of inkorten tot wat blijvend is.
