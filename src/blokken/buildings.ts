import { STUDY_BUILDINGS, type AppStudyAchievementKey, type AppStudyThemeKey } from '../api/contract';
import { t } from '../i18n';

/**
 * De naam en het weetje van elk gebouw. Hoelang je eraan bouwt, staat in het
 * contract (`STUDY_BUILDINGS`). Een weetje verschijnt pas wanneer je het gebouw
 * afwerkte; kijk een jaartal na voor je er een bij zet.
 */
type Info = { name: string; fact: string };

const INFO: Record<string, Info> = {
  bos: {
    name: t('Park', 'Park'),
    fact: t('Het park rond het kasteel van Arenberg is 29 hectare groot.', 'The park around Arenberg Castle covers 29 hectares.'),
  },
  kot: {
    name: t('Koten', 'Student rooms'),
    fact: t('In Nederland zit je op kamers. Op kot zit je enkel in België.', 'Only in Belgium do students live "op kot"; the Dutch call it "op kamers".'),
  },
  alma3: {
    name: 'Alma 3',
    fact: t('Alma 3 ligt op nummer 3 van de Steengroevenlaan.', 'Alma 3 is at number 3 of the Steengroevenlaan.'),
  },
  cba: {
    name: 'CBA',
    fact: t(
      'Rafael Moneo bouwde de bib in en rond een klooster uit de zestiende eeuw. Ze opende op 1 oktober 2002.',
      'Rafael Moneo built the library in and around a sixteenth-century priory. It opened on 1 October 2002.',
    ),
  },
  begijnhof: {
    name: t('Groot Begijnhof', 'Great Beguinage'),
    fact: t('De universiteit kocht het begijnhof in 1962. Sinds 1998 is het werelderfgoed.', 'The university bought the beguinage in 1962. It has been World Heritage since 1998.'),
  },
  totem: {
    name: t('De kever', 'The beetle'),
    fact: t(
      'Totem van Jan Fabre, een kever op een naald van 23 meter. De universiteit gaf hem aan de stad toen ze 575 jaar bestond.',
      'Totem by Jan Fabre, a beetle on a 23-metre needle. The university gave it to the city for its 575th birthday.',
    ),
  },
  molen: {
    name: t('De molen', 'The mill'),
    fact: t(
      'De watermolen naast het kasteel dateert van rond 1636, maar op die plek stond al voor 1286 een molen.',
      'The watermill next to the castle dates from around 1636, but a mill stood there before 1286.',
    ),
  },
  oudemarkt: {
    name: 'Oude Markt',
    fact: t('Ze noemen de Oude Markt de langste toog van Europa.', 'The Oude Markt is nicknamed the longest bar in Europe.'),
  },
  mtm: {
    name: t('Materiaalkunde', 'Materials Engineering'),
    fact: t('Hier onderzoeken ze metalen, keramiek, polymeren en composieten.', 'They research metals, ceramics, polymers and composites here.'),
  },
  park: {
    name: t('Abdij van Park', 'Park Abbey'),
    fact: t('De abdij werd gesticht in 1129.', 'The abbey was founded in 1129.'),
  },
  station: {
    name: t('Station', 'Station'),
    fact: t('Henri Fouquet ontwierp het station in 1875. Het opende in 1879.', 'Henri Fouquet designed the station in 1875. It opened in 1879.'),
  },
  tti: {
    name: 'TTI',
    fact: t('Het Thermotechnisch Instituut is een beschermd monument.', 'The Thermotechnical Institute is a listed monument.'),
  },
  kasteel: {
    name: t('Kasteel van Arenberg', 'Arenberg Castle'),
    fact: t('De hertog van Arenberg schonk het kasteel in 1916 aan de universiteit.', 'The Duke of Arenberg donated the castle to the university in 1916.'),
  },
  pieter: {
    name: t('Sint-Pieterskerk', "Saint Peter's Church"),
    fact: t(
      'Er waren drie torens gepland, de hoogste van ongeveer 150 meter. In 1541 stopten de werken, en enkel de voet staat er.',
      'Three towers were planned, the highest about 150 metres. Work stopped in 1541, and only the base was built.',
    ),
  },
  gerechtshof: {
    name: t('Gerechtshof', 'Courthouse'),
    fact: t('Het gerechtshof staat aan het Smoldersplein en is van architect Oscar Francotte.', 'The courthouse is on the Smoldersplein and was designed by Oscar Francotte.'),
  },
  hal: {
    name: t('Universiteitshal', 'University Hall'),
    fact: t('Dit was de middeleeuwse lakenhal. Nu zit het bestuur van KU Leuven er.', 'This was the medieval cloth hall. Now it houses the administration of KU Leuven.'),
  },
  bib: {
    name: t('Universiteitsbibliotheek', 'University Library'),
    fact: t('In de toren hangen 63 klokken. Voor 1983 waren dat er 48.', 'There are 63 bells in the tower. Before 1983 there were 48.'),
  },
  imec: {
    name: 'imec',
    fact: t('De toren van imec telt zestien verdiepingen.', 'The imec tower has sixteen floors.'),
  },
  stadhuis: {
    name: t('Stadhuis', 'Town Hall'),
    fact: t(
      'De nissen bleven eeuwen leeg. De meer dan 230 beelden kwamen er pas in de negentiende eeuw in.',
      'The niches stayed empty for centuries. The 230-plus statues were only added in the nineteenth century.',
    ),
  },
};

/** Een gebouw dat deze app nog niet kent, komt van een nieuwere server. */
export function buildingName(key: string): string {
  return INFO[key]?.name ?? t('Nieuw gebouw', 'New building');
}

export function buildingFact(key: string): string | null {
  return INFO[key]?.fact ?? null;
}

/** Hoelang je aan dit gebouw bouwt. */
export function minutesOf(key: string): number {
  return STUDY_BUILDINGS.find((entry) => entry.key === key)?.minutes ?? 10;
}

export const ACHIEVEMENT_TEXT: Record<AppStudyAchievementKey, { name: string; hint: string; building: string }> = {
  first: { name: t('Eerste gebouw', 'First building'), hint: t('Werk een gebouw af', 'Finish a building'), building: 'kot' },
  cba10: { name: t('10 keer de CBA', 'The CBA 10 times'), hint: t('45 minuten per keer', '45 minutes each time'), building: 'cba' },
  week25: { name: t('25 uur in een week', '25 hours in a week'), hint: t('Van maandag tot zondag', 'Monday to Sunday'), building: 'kasteel' },
  early5: {
    name: t('5 keer begonnen voor 8 uur', 'Started before 8 am 5 times'),
    hint: t('Telt vanaf 25 minuten', 'Counts from 25 minutes'),
    building: 'station',
  },
  streak14: {
    name: t('14 dagen op rij', '14 days in a row'),
    hint: t('Een vrije dag breekt de reeks niet', 'A day off does not break the streak'),
    building: 'stadhuis',
  },
  all: { name: t('Alle gebouwen een keer', 'Every building once'), hint: t('Kijk bij Gebouwen wat je nog mist', 'See what you miss under Buildings'), building: 'imec' },
};

export const THEME_NAMES: Record<AppStudyThemeKey, string> = {
  gewoon: t('Zomer', 'Summer'),
  herfst: t('Herfst', 'Autumn'),
  lente: t('Lente', 'Spring'),
  winter: t('Winter', 'Winter'),
};
