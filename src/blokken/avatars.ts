import { t } from '../i18n';

/** De avatars uit `scripts/blokken/avatars`; de prijzen staan in het contract. */
export const AVATARS: Record<string, { name: string; image: number }> = {
  tandwiel: { name: t('Tandwiel', 'Gear'), image: require('../../assets/blokken/avatar-tandwiel.png') },
  chip: { name: 'Chip', image: require('../../assets/blokken/avatar-chip.png') },
  erlenmeyer: { name: t('Erlenmeyer', 'Flask'), image: require('../../assets/blokken/avatar-erlenmeyer.png') },
  werfkegel: { name: t('Werfkegel', 'Traffic cone'), image: require('../../assets/blokken/avatar-werfkegel.png') },
  lamp: { name: t('Lamp', 'Light bulb'), image: require('../../assets/blokken/avatar-lamp.png') },
  koffie: { name: t('Koffie', 'Coffee'), image: require('../../assets/blokken/avatar-koffie.png') },
  rekenmachine: { name: t('Rekenmachine', 'Calculator'), image: require('../../assets/blokken/avatar-rekenmachine.png') },
  geodriehoek: { name: t('Geodriehoek', 'Set square'), image: require('../../assets/blokken/avatar-geodriehoek.png') },
  terminal: { name: 'Terminal', image: require('../../assets/blokken/avatar-terminal.png') },
  broodje: { name: t('Broodje', 'Sandwich'), image: require('../../assets/blokken/avatar-broodje.png') },
  integraal: { name: t('Integraal', 'Integral'), image: require('../../assets/blokken/avatar-integraal.png') },
  ingenieur: { name: t('Werfhelm', 'Hard hat'), image: require('../../assets/blokken/avatar-ingenieur.png') },
  lashelm: { name: t('Lashelm', 'Welding helmet'), image: require('../../assets/blokken/avatar-lashelm.png') },
  kristal: { name: t('Kristal', 'Crystal'), image: require('../../assets/blokken/avatar-kristal.png') },
  atoom: { name: t('Atoom', 'Atom'), image: require('../../assets/blokken/avatar-atoom.png') },
  brug: { name: t('Brug', 'Bridge'), image: require('../../assets/blokken/avatar-brug.png') },
  windmolen: { name: t('Windturbine', 'Wind turbine'), image: require('../../assets/blokken/avatar-windmolen.png') },
  robotarm: { name: t('Robotarm', 'Robot arm'), image: require('../../assets/blokken/avatar-robotarm.png') },
  raket: { name: t('Raket', 'Rocket'), image: require('../../assets/blokken/avatar-raket.png') },
  uil: { name: t('Uil', 'Owl'), image: require('../../assets/blokken/avatar-uil.png') },
  kever: { name: t('Kever', 'Beetle'), image: require('../../assets/blokken/avatar-kever.png') },
  koe: { name: t('Koe', 'Cow'), image: require('../../assets/blokken/avatar-koe.png') },
  vos: { name: t('Vos', 'Fox'), image: require('../../assets/blokken/avatar-vos.png') },
  kikker: { name: t('Kikker', 'Frog'), image: require('../../assets/blokken/avatar-kikker.png') },
  pinguin: { name: t('Pinguïn', 'Penguin'), image: require('../../assets/blokken/avatar-pinguin.png') },
  eend: { name: t('Badeend', 'Rubber duck'), image: require('../../assets/blokken/avatar-eend.png') },
  kat: { name: t('Kat', 'Cat'), image: require('../../assets/blokken/avatar-kat.png') },
  robot: { name: 'Robot', image: require('../../assets/blokken/avatar-robot.png') },
  spook: { name: t('Spook', 'Ghost'), image: require('../../assets/blokken/avatar-spook.png') },
  draak: { name: t('Draak', 'Dragon'), image: require('../../assets/blokken/avatar-draak.png') },
};

export const COIN: number = require('../../assets/blokken/munt.png');
