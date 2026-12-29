import * as Haptics from 'expo-haptics';
import { ArrowDown, ArrowUp, Atom, Building2, CalendarDays, Gauge, Globe, Mountain, Thermometer, Waves, Weight, Zap } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { useScreenSize } from '../../../layout';
import { fmt } from '../../../spel/rounds';
import { makeRng } from '../../../spel/random';
import { hogerDoek, MOTIEVEN } from '../../../spel/blok/machines';
import { FONTS, PLAY, WORLDS } from '../../../theme/tokens';
import { PixDoek, PixPas } from '../blok/Pix';
import { Hud, HudScore } from '../wereld/Hud';
import { Key } from '../wereld/Key';
import { Stage } from '../wereld/Stage';
import type { GameProps } from './types';

type Item = [string, string, number];
/**
 * Een soort: alles in dezelfde eenheid. `higher`/`lower` zijn de knoppen als
 * "hoger" niet past (een jaartal is later, niet hoger).
 */
type Group = { unit: string; label: [string, string]; items: Item[]; higher?: [string, string]; lower?: [string, string] };

/**
 * Wat je vergelijkt, per soort: enkel dingen met dezelfde eenheid naast elkaar.
 * **Enkel getallen die kloppen**, afgerond waar dat eerlijk is, en nooit twee keer
 * dezelfde waarde in een soort (dan is "hoger" en "lager" allebei fout).
 *
 * De lijsten zijn bewust dicht: hoe verder je reeks, hoe dichter de twee bij elkaar
 * liggen in de gesorteerde lijst (`closeness`). Usain Bolt tegen een TGV kom je
 * enkel in het begin tegen; daarna de Eurostar tegen de TGV.
 */
const GROUPS: Group[] = [
  {
    unit: 'm',
    label: ['Hoogte', 'Height'],
    items: [
      ['De toren van Pisa', 'The Leaning Tower of Pisa', 56],
      ['De Boekentoren in Gent', 'The Book Tower in Ghent', 64],
      ['Het Belfort van Brugge', 'The Belfry of Bruges', 83],
      ['De toren van de Leuvense Universiteitsbibliotheek', 'The Leuven University Library tower', 87],
      ['Het Vrijheidsbeeld, van de grond tot de fakkel', 'The Statue of Liberty, ground to torch', 93],
      ['De Big Ben (Elizabeth Tower)', 'Big Ben (Elizabeth Tower)', 96],
      ['De Sint-Romboutstoren in Mechelen', "St Rumbold's Tower in Mechelen", 97],
      ['Het Atomium', 'The Atomium', 102],
      ['De Saturnus V-raket', 'The Saturn V rocket', 111],
      ['De OLV-toren in Antwerpen', "Antwerp's cathedral tower", 123],
      ['De Sint-Pietersbasiliek in Rome', "St Peter's Basilica in Rome", 137],
      ['De Grote Piramide van Gizeh', 'The Great Pyramid of Giza', 139],
      ['De Dom van Keulen', 'Cologne Cathedral', 157],
      ['De Dom van Ulm', 'Ulm Minster', 162],
      ['Het Washington Monument', 'The Washington Monument', 169],
      ['De Space Needle in Seattle', 'The Space Needle in Seattle', 184],
      ['De Gateway Arch in St. Louis', 'The Gateway Arch in St. Louis', 192],
      ['De Eiffeltoren', 'The Eiffel Tower', 330],
      ['Het viaduct van Millau, op zijn hoogste punt', 'The Millau Viaduct, at its highest point', 343],
      ['Het Empire State Building, tot het dak', 'The Empire State Building, to the roof', 381],
      ['De Petronas Towers', 'The Petronas Towers', 452],
      ['Taipei 101', 'Taipei 101', 508],
      ['Het One World Trade Center', 'One World Trade Center', 541],
      ['De CN Tower in Toronto', 'The CN Tower in Toronto', 553],
      ['De Shanghai Tower', 'The Shanghai Tower', 632],
      ['De Tokyo Skytree', 'The Tokyo Skytree', 634],
      ['De Burj Khalifa', 'The Burj Khalifa', 828],
    ],
  },
  {
    unit: 'm',
    label: ['Hoogte boven de zeespiegel', 'Height above sea level'],
    items: [
      ['De Vaalserberg', 'The Vaalserberg', 322],
      ['Het Signaal van Botrange', 'Signal de Botrange', 694],
      ['De Snowdon', 'Snowdon', 1085],
      ['De Ben Nevis', 'Ben Nevis', 1345],
      ['De Mont Ventoux', 'Mont Ventoux', 1910],
      ['De Galdhøpiggen', 'Galdhøpiggen', 2469],
      ['De Zugspitze', 'The Zugspitze', 2962],
      ['De Pico del Teide', 'Mount Teide', 3715],
      ['De Fuji', 'Mount Fuji', 3776],
      ['De Großglockner', 'The Grossglockner', 3798],
      ['De Matterhorn', 'The Matterhorn', 4478],
      ['De Mont Blanc (meting van 2023)', 'Mont Blanc (2023 survey)', 4806],
      ['De Elbroes', 'Mount Elbrus', 5642],
      ['De Kilimanjaro', 'Kilimanjaro', 5895],
      ['De Denali', 'Denali', 6190],
      ['De Aconcagua', 'Aconcagua', 6961],
      ['De K2', 'K2', 8611],
      ['De Mount Everest', 'Mount Everest', 8849],
    ],
  },
  {
    unit: 'km/h',
    label: ['Snelheid', 'Speed'],
    items: [
      ['Stappen', 'Walking', 5],
      ['Usain Bolt op zijn snelst', 'Usain Bolt at top speed', 45],
      ['De maximumsnelheid op een Belgische autosnelweg', 'The speed limit on a Belgian motorway', 120],
      ['Een parachutist in vrije val, buik naar beneden', 'A skydiver in free fall, belly down', 200],
      ['De maximumsnelheid op de hogesnelheidslijn naar Parijs, in België', 'The speed limit on the high-speed line to Paris, in Belgium', 300],
      ['Een TGV in dienst', 'A TGV in service', 320],
      ['Een slechtvalk in duikvlucht (gemeten record)', 'A peregrine falcon diving (measured record)', 389],
      ['De hardste windstoot ooit gemeten', 'The strongest gust ever measured', 408],
      ['De Bugatti Chiron van het record van 2019', "The Bugatti Chiron of the 2019 record", 490],
      ['Het TGV-record van 2007', 'The 2007 TGV record', 575],
      ['Het record van de Japanse maglev (2015)', 'The Japanese maglev record (2015)', 603],
      ['Een Boeing 747 op kruishoogte', 'A Boeing 747 cruising', 910],
      ['Geluid in lucht van 20 °C', 'Sound in air at 20 °C', 1235],
      ['Felix Baumgartner bij zijn sprong in 2012', 'Felix Baumgartner on his 2012 jump', 1358],
      ['De draaiing van de aarde aan de evenaar', "Earth's rotation at the equator", 1674],
      ['De Concorde op kruissnelheid', 'Concorde at cruising speed', 2180],
      ['Het snelheidsrecord van de SR-71 (1976)', 'The SR-71 speed record (1976)', 3530],
      ['Het ISS', 'The ISS', 27600],
      ['De ontsnappingssnelheid van de aarde', "Earth's escape velocity", 40270],
      ['De aarde rond de zon', 'Earth around the Sun', 107200],
    ],
  },
  {
    unit: '°C',
    label: ['Temperatuur', 'Temperature'],
    items: [
      ['Het absolute nulpunt', 'Absolute zero', -273.15],
      ['Kookpunt van helium', 'Boiling point of helium', -269],
      ['Kookpunt van vloeibare stikstof', 'Boiling point of liquid nitrogen', -196],
      ['Kookpunt van vloeibare zuurstof', 'Boiling point of liquid oxygen', -183],
      ['Droog ijs', 'Dry ice', -78.5],
      ['Smeltpunt van kwik', 'Melting point of mercury', -39],
      ['Smeltpunt van gallium', 'Melting point of gallium', 29.8],
      ['Je lichaamstemperatuur', 'Your body temperature', 37],
      ['Het Belgische hitterecord (2019)', 'The Belgian heat record (2019)', 41.8],
      ['Kookpunt van aceton', 'Boiling point of acetone', 56],
      ['Kookpunt van ethanol', 'Boiling point of ethanol', 78],
      ['Kookpunt van water', 'Boiling point of water', 100],
      ['Smeltpunt van tin', 'Melting point of tin', 232],
      ['Smeltpunt van lood', 'Melting point of lead', 327],
      ['Smeltpunt van zink', 'Melting point of zinc', 420],
      ['Het oppervlak van Venus', 'The surface of Venus', 464],
      ['Smeltpunt van aluminium', 'Melting point of aluminium', 660],
      ['Smeltpunt van zilver', 'Melting point of silver', 962],
      ['Smeltpunt van goud', 'Melting point of gold', 1064],
      ['Smeltpunt van koper', 'Melting point of copper', 1085],
      ['Smeltpunt van ijzer', 'Melting point of iron', 1538],
      ['Smeltpunt van titanium', 'Melting point of titanium', 1668],
      ['Smeltpunt van platina', 'Melting point of platinum', 1768],
      ['Smeltpunt van wolfraam', 'Melting point of tungsten', 3422],
      ['Het oppervlak van de zon', 'The surface of the Sun', 5500],
    ],
  },
  {
    unit: '',
    label: ['Jaartal', 'Year'],
    higher: ['Later', 'Later'],
    lower: ['Eerder', 'Earlier'],
    items: [
      ['De stichting van de KU Leuven', 'The founding of KU Leuven', 1425],
      ['De Principia van Newton', "Newton's Principia", 1687],
      ['Het patent op de stoommachine van Watt', "Watt's steam engine patent", 1769],
      ['De Belgische onafhankelijkheid', 'Belgian independence', 1830],
      ['De eerste trein in België', "Belgium's first train", 1835],
      ['Het eerste morsebericht van Morse', "Morse's first telegraph message", 1844],
      ['Dynamiet', 'Dynamite', 1867],
      ['De telefoon van Bell', "Bell's telephone", 1876],
      ['De gloeilamp van Edison', "Edison's light bulb", 1879],
      ['De Eiffeltoren', 'The Eiffel Tower', 1889],
      ['De ontdekking van röntgenstraling', 'The discovery of X-rays', 1895],
      ['De eerste vlucht van de gebroeders Wright', "The Wright brothers' first flight", 1903],
      ['De speciale relativiteitstheorie', 'Special relativity', 1905],
      ['Bakeliet, het eerste volledig synthetische plastic', 'Bakelite, the first fully synthetic plastic', 1907],
      ['De Ford Model T', 'The Ford Model T', 1908],
      ['Penicilline', 'Penicillin', 1928],
      ['De transistor', 'The transistor', 1947],
      ['De dubbele helix van het DNA', 'The DNA double helix', 1953],
      ['Spoetnik', 'Sputnik', 1957],
      ['Het Atomium', 'The Atomium', 1958],
      ['De eerste maanlanding', 'The first moon landing', 1969],
      ['De eerste e-mail', 'The first email', 1971],
      ['Het eerste gsm-gesprek', 'The first mobile phone call', 1973],
      ['De eerste website', 'The first website', 1991],
      ['De QR-code', 'The QR code', 1994],
      ['Google', 'Google', 1998],
      ['De euromunten', 'Euro coins', 2002],
      ['De eerste iPhone', 'The first iPhone', 2007],
      ['Het eerste blok van Bitcoin', 'The first Bitcoin block', 2009],
      ['De ontdekking van het higgsdeeltje', 'The discovery of the Higgs boson', 2012],
      ['ChatGPT', 'ChatGPT', 2022],
    ],
  },
  {
    unit: 'kg/m³',
    label: ['Dichtheid', 'Density'],
    items: [
      ['Lucht', 'Air', 1.2],
      ['Lithium', 'Lithium', 534],
      ['Ethanol', 'Ethanol', 789],
      ['IJs', 'Ice', 917],
      ['Water', 'Water', 1000],
      ['Zeewater', 'Seawater', 1025],
      ['Magnesium', 'Magnesium', 1738],
      ['Beton', 'Concrete', 2400],
      ['Aluminium', 'Aluminium', 2700],
      ['Titanium', 'Titanium', 4506],
      ['Zink', 'Zinc', 7134],
      ['IJzer', 'Iron', 7874],
      ['Nikkel', 'Nickel', 8908],
      ['Koper', 'Copper', 8960],
      ['Zilver', 'Silver', 10490],
      ['Lood', 'Lead', 11340],
      ['Kwik', 'Mercury', 13534],
      ['Uranium', 'Uranium', 19050],
      ['Goud', 'Gold', 19300],
      ['Platina', 'Platinum', 21450],
      ['Osmium', 'Osmium', 22590],
    ],
  },
  {
    unit: 'km',
    label: ['Diameter', 'Diameter'],
    items: [
      ['De maan', 'The Moon', 3475],
      ['Pluto', 'Pluto', 2377],
      ['Mercurius', 'Mercury', 4879],
      ['Mars', 'Mars', 6779],
      ['Venus', 'Venus', 12104],
      ['De aarde', 'Earth', 12742],
      ['Neptunus', 'Neptune', 49244],
      ['Uranus', 'Uranus', 50724],
      ['Saturnus', 'Saturn', 116460],
      ['Jupiter', 'Jupiter', 139820],
      ['De zon', 'The Sun', 1392700],
    ],
  },
  {
    unit: 'km',
    label: ['Lengte van de rivier', 'Length of the river'],
    items: [
      ['De Dijle', 'The Dijle', 86],
      ['De Schelde', 'The Scheldt', 350],
      ['De Tiber', 'The Tiber', 406],
      ['De Moezel', 'The Moselle', 544],
      ['De Po', 'The Po', 652],
      ['De Seine', 'The Seine', 777],
      ['De Maas', 'The Meuse', 925],
      ['De Loire', 'The Loire', 1006],
      ['De Elbe', 'The Elbe', 1094],
      ['De Rijn', 'The Rhine', 1230],
      ['De Donau', 'The Danube', 2850],
      ['De Wolga', 'The Volga', 3530],
      ['De Mississippi', 'The Mississippi', 3730],
      ['De Jangtse', 'The Yangtze', 6300],
      ['De Nijl', 'The Nile', 6650],
    ],
  },
  {
    unit: '',
    label: ['Atoomnummer', 'Atomic number'],
    items: [
      ['Waterstof', 'Hydrogen', 1],
      ['Helium', 'Helium', 2],
      ['Lithium', 'Lithium', 3],
      ['Koolstof', 'Carbon', 6],
      ['Stikstof', 'Nitrogen', 7],
      ['Zuurstof', 'Oxygen', 8],
      ['Natrium', 'Sodium', 11],
      ['Aluminium', 'Aluminium', 13],
      ['Silicium', 'Silicon', 14],
      ['Chloor', 'Chlorine', 17],
      ['Kalium', 'Potassium', 19],
      ['Calcium', 'Calcium', 20],
      ['IJzer', 'Iron', 26],
      ['Nikkel', 'Nickel', 28],
      ['Koper', 'Copper', 29],
      ['Zink', 'Zinc', 30],
      ['Zilver', 'Silver', 47],
      ['Tin', 'Tin', 50],
      ['Jood', 'Iodine', 53],
      ['Wolfraam', 'Tungsten', 74],
      ['Platina', 'Platinum', 78],
      ['Goud', 'Gold', 79],
      ['Kwik', 'Mercury', 80],
      ['Lood', 'Lead', 82],
      ['Uranium', 'Uranium', 92],
    ],
  },
  {
    unit: 'V',
    label: ['Spanning', 'Voltage'],
    items: [
      ['Een AA-batterij', 'An AA battery', 1.5],
      ['Een lithium-ioncel', 'A lithium-ion cell', 3.7],
      ['Een USB-poort', 'A USB port', 5],
      ['Een 9-voltbatterij', 'A 9-volt battery', 9],
      ['Een autobatterij', 'A car battery', 12],
      ['Een stopcontact in België', 'A Belgian wall socket', 230],
      ['Krachtstroom, tussen twee fasen', 'Three-phase power, between two phases', 400],
      ['De bovenleiding van de tram van De Lijn', 'The overhead line of the De Lijn tram', 600],
      ['De bovenleiding van de NMBS', 'The overhead line of Belgian railways', 3000],
      ['De bovenleiding van de hogesnelheidslijn', 'The overhead line of the high-speed line', 25000],
      ['Een hoogspanningslijn van Elia', 'An Elia high-voltage line', 380000],
    ],
  },
];

// Het begin van een reeks mag ver uit elkaar liggen; daarna kruipt het naar elkaar toe.
function closeness(streak: number): number {
  if (streak < 3) return 6;
  if (streak < 7) return 4;
  if (streak < 12) return 2;
  return 1;
}

const valueText = (group: Group, value: number) => {
  // Jaartallen en atoomnummers zonder groepjes: 1425, niet 1 425.
  if (!group.unit) return String(value);
  return `${fmt(value)} ${group.unit}`;
};

/**
 * Hoger of lager: je ziet iets met zijn waarde, en raadt of het volgende hoger of
 * lager is. Telkens van dezelfde soort (hoogtes met hoogtes). In het begin liggen
 * ze ver uit elkaar; hoe langer je reeks, hoe dichter ze in de gesorteerde lijst
 * naast elkaar staan, tot er op het einde enkel nog buren overblijven. Eén fout en
 * het is gedaan; de score is hoeveel je er op rij juist had.
 */
export function Schatten({ seed, onDone }: GameProps) {
  const rng = useMemo(() => makeRng(seed), [seed]);
  const draw = useMemo(
    () => (streak: number, last: string | null) => {
      for (;;) {
        const group = rng.pick(GROUPS);
        const sorted = [...group.items].sort((x, y) => x[2] - y[2]);
        const a = rng.int(0, sorted.length - 1);
        const reach = closeness(streak);
        const near = sorted
          .map((_, index) => index)
          .filter((index) => index !== a && Math.abs(index - a) <= reach);
        const b = rng.pick(near);
        const pairKey = `${sorted[a][0]}|${sorted[b][0]}`;
        // Niet twee keer na elkaar hetzelfde paar.
        if (pairKey === last) continue;
        return { group, a: sorted[a], b: sorted[b], key: pairKey };
      }
    },
    [rng],
  );
  const [pair, setPair] = useState(() => draw(0, null));
  const [streak, setStreak] = useState(0);
  const [reveal, setReveal] = useState<null | boolean>(null);
  const done = useRef(false);

  const guess = (higher: boolean) => {
    if (reveal !== null || done.current) return;
    const right = higher ? pair.b[2] > pair.a[2] : pair.b[2] < pair.a[2];
    setReveal(right);
    if (right) {
      void Haptics.selectionAsync();
      setTimeout(() => {
        const next = streak + 1;
        setStreak(next);
        setPair(draw(next, pair.key));
        setReveal(null);
      }, 900);
    } else {
      done.current = true;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setTimeout(() => onDone(streak), 1400);
    }
  };

  const name = (item: Item) => t(item[0], item[1]);
  const higherLabel = pair.group.higher ? t(...pair.group.higher) : t('Hoger', 'Higher');
  const lowerLabel = pair.group.lower ? t(...pair.group.lower) : t('Lager', 'Lower');
  const kind = LOOKS[pair.group.label[0]] ? pair.group.label[0] : 'Hoogte';
  const { tint, Icon } = LOOKS[kind];
  const { height } = useScreenSize();
  const keyHeight = height < 720 ? 84 : 112;
  const panel = (item: Item, value: string, style: object | null) => (
    <View style={[styles.side, style]}>
      <Text style={[styles.name, name(item).length > 40 && styles.nameLong]}>{name(item)}</Text>
      <Text style={[styles.value, height < 720 && styles.valueSmall]} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
  return (
    <Stage
      world={{ ...WORLDS.schatten, bg: tint }}
      backdrop={<PixDoek key={tint} id={`hoger-doek:${tint}`} maak={(w, h) => hogerDoek(tint, w, h)} px={4} />}
      hud={
        <Hud>
          <View style={styles.kind}>
            <Icon size={19} color={PLAY.accent} strokeWidth={2.4} />
            <Text style={styles.kindText} numberOfLines={2}>
              {t(...pair.group.label)}
            </Text>
          </View>
          <HudScore value={streak} unit={t('op rij', 'in a row')} />
        </Hud>
      }
      panel={
        <View style={styles.buttons}>
          {([true, false] as const).map((up) => {
            const Arrow = up ? ArrowUp : ArrowDown;
            const label = up ? higherLabel : lowerLabel;
            return (
              <Key key={label} label={label} tone={up ? UP : DOWN} height={keyHeight} onPress={() => guess(up)} style={styles.button}>
                <Arrow size={keyHeight * 0.32} color="#0E1A36" strokeWidth={3} />
                <Text style={styles.buttonText}>{label}</Text>
              </Key>
            );
          })}
        </View>
      }
    >
      <View style={styles.pair}>
        <View style={[styles.motif, { height: height < 720 ? 76 : 124 }]} pointerEvents="none">
          <PixPas id={`hoger-motief:${kind}`} maak={MOTIEVEN[kind]} w={220} h={height < 720 ? 76 : 124} max={3} />
        </View>
        {panel(pair.a, valueText(pair.group, pair.a[2]), styles.known)}
        <View style={styles.middle}>
          <View style={styles.line} />
          <Text style={styles.versus}>{t('en dan', 'and then')}</Text>
          <View style={styles.line} />
        </View>
        {panel(
          pair.b,
          reveal === null ? '?' : valueText(pair.group, pair.b[2]),
          reveal === true ? styles.good : reveal === false ? styles.bad : styles.asked,
        )}
      </View>
    </Stage>
  );
}

const UP = { key: '#FFD23F', keyInk: '#0E1A36', keyEdge: '#C9981A' };
const DOWN = { key: '#8FD3F4', keyInk: '#0E1A36', keyEdge: '#5DA3C6' };

/** De kleur en het teken van een soort. Enkel sfeer: uit niets hier valt het antwoord af te leiden. */
const LOOKS: Record<string, { tint: string; Icon: typeof ArrowUp }> = {
  Hoogte: { tint: '#A4471F', Icon: Building2 },
  'Hoogte boven de zeespiegel': { tint: '#1F6690', Icon: Mountain },
  Snelheid: { tint: '#A8312B', Icon: Gauge },
  Temperatuur: { tint: '#9A3D55', Icon: Thermometer },
  Jaartal: { tint: '#5B3FA6', Icon: CalendarDays },
  Dichtheid: { tint: '#3B5877', Icon: Weight },
  Diameter: { tint: '#2F3F9E', Icon: Globe },
  'Lengte van de rivier': { tint: '#14706E', Icon: Waves },
  Atoomnummer: { tint: '#7E3770', Icon: Atom },
  Spanning: { tint: '#7A5600', Icon: Zap },
};

const styles = StyleSheet.create({
  kind: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  kindText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 17, color: PLAY.hudInk },
  pair: { flex: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  // Het voorwerp van de soort staat op het bovenste bord.
  motif: { alignItems: 'center', justifyContent: 'flex-end', marginBottom: -9, zIndex: 1 },
  side: { flex: 1, borderRadius: 6, borderWidth: 3, boxShadow: '0px 5px 0px rgba(5, 9, 22, 0.55)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, gap: 6 },
  known: { backgroundColor: '#1D2742', borderColor: '#4C5B80' },
  asked: { backgroundColor: '#0B1328', borderColor: '#FFD23F' },
  good: { backgroundColor: '#1C8A57', borderColor: '#7FE0AE' },
  bad: { backgroundColor: '#C22B22', borderColor: '#FFB0A8' },
  name: { fontFamily: FONTS.bold, fontSize: 24, lineHeight: 30, color: '#FFFFFF', textAlign: 'center' },
  nameLong: { fontSize: 20, lineHeight: 25 },
  value: { fontFamily: FONTS.bold, fontSize: 52, lineHeight: 62, color: '#FFD23F', textAlign: 'center', fontVariant: ['tabular-nums'] },
  valueSmall: { fontSize: 40, lineHeight: 47 },
  middle: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, marginBottom: 7 },
  line: { flex: 1, height: 3, backgroundColor: 'rgba(255, 255, 255, 0.4)' },
  versus: { fontFamily: FONTS.semibold, fontSize: 15, color: '#FFFFFF' },
  buttons: { flexDirection: 'row', gap: 12 },
  button: { flex: 1 },
  buttonText: { fontFamily: FONTS.bold, fontSize: 22, color: '#0E1A36' },
});
