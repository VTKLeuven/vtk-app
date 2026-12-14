@AGENTS.md

# Schrijfconventies

- **Gebruik geen em-dashes (—)** in code, comments, UI-copy, commits of andere
  output. Gebruik in plaats daarvan een puntkomma, dubbele punt, komma, of een
  losse zin.
- Vertaal technische termen niet krampachtig naar het Nederlands.
- **EAS Update na elke app-wijziging.** Push je naar `main`, publiceer dan ook
  altijd direct een EAS Update zodat toestellen en Expo Go de wijzigingen
  ontvangen:
  `npx eas-cli@latest update --branch preview --environment preview --message "<korte beschrijving>"`.
  Wijzigde er een native dependency, bouw dan eerst een Android preview-APK
  (`npx eas-cli@latest build --profile preview --platform android`) en verspreid
  die voor je een update publiceert, omdat `runtimeVersion` op
  `exposdk:58.0.0` staat.
- **Productie-update zonder te vragen.** Na de preview-update publiceer je zelf ook
  een EAS Update naar `production` (vanuit een schone worktree), zonder eerst om een OK
  te vragen; de gebruiker vond die vraag heel vervelend (14 december 2026). Enkel
  wanneer de voorwaarden onder "Publiceer na de preview-update meteen ook naar
  productie" in AGENTS.md niet kloppen (iets native, of de site nog niet in productie),
  publiceer je niet en zeg je waarom. Zet de lijst commits die meeging in je verslag.
- **Burgieclan blijft gelijk met Blokken.** Verandert er iets aan samen blokken
  (de stad, de figuur, de groep, bezoek, het feest, de winkel, statistieken, of
  een tekening, avatar of het contract daarvoor), kijk dan in dezelfde taak of
  `frontend/src/components/blokken/` in burgieclan mee moet, en doe het: draai daar
  `npm run blokken:sync` voor tekeningen, avatars, contract en figuurcode, en zet
  een nieuw scherm, een nieuwe regel of iets in `src/avatar/catalog.ts` met de hand
  mee. Zeg in je verslag wat er in burgieclan veranderde, of waarom niets.
- **Het contract komt uit vtk-website-new.** Pas `src/api/contract.ts` nooit
  hier aan: wijzig `apps/web/lib/app-api/contract.ts` in vtk-website-new en draai
  `npm run contract:sync`. Draai `npm run check` voor je pusht.
