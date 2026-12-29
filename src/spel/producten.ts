import ruw from '../data/spel/handel.json';
import { t } from '../i18n';

export type Product = {
  k: string;
  /** Zoals het op de knop staat. */
  n: string;
  /** Producten uit dezelfde groep lijken op elkaar: die komen later in het spel als foute keuze. */
  groep: 'vers' | 'drank' | 'grond' | 'fabriek' | 'mode' | 'eten';
  /** Leuk om te weten, na je antwoord. */
  weet?: string;
};

const P = (k: string, nl: string, en: string, groep: Product['groep'], weetNl?: string, weetEn?: string): Product => ({ k, n: t(nl, en), groep, weet: weetNl && weetEn && t(weetNl, weetEn) });

/** Enkel wat duidelijk ergens vandaan komt. De cijfers zijn van 2024 (CEPII, BACI). */
export const PRODUCTEN: Product[] = [
  P('koffie', 'Koffie', 'Coffee', 'drank', 'Zwitserland staat hoog door de cups: ze branden er bonen van elders en verkopen die duur door.', 'Switzerland ranks high because of the capsules: they roast beans from elsewhere and sell them on at a premium.'),
  P('cacao', 'Cacaobonen', 'Cocoa beans', 'eten', 'Nederland koopt de meeste cacaobonen ter wereld, vooral om te malen.', 'The Netherlands buys more cocoa beans than anyone else, mostly to grind them.'),
  P('bananen', 'Bananen', 'Bananas', 'vers', 'Ecuador is al jaren de grootste, terwijl India er meer kweekt en ze zelf opeet.', 'Ecuador has been number one for years, while India grows more and simply eats them all itself.'),
  P('wijn', 'Wijn', 'Wine', 'drank', 'Italië verkoopt meer flessen, Frankrijk verdient er meer aan.', 'Italy sells more bottles, France makes more money from them.'),
  P('bier', 'Bier', 'Beer', 'drank', 'Corona en co: Mexico verkoopt bijna alles aan de VS. België staat gewoon op het podium.', 'Corona and friends: Mexico sells nearly all of it to the US. Belgium simply makes the podium.'),
  P('chocolade', 'Chocolade', 'Chocolate', 'eten', 'Alleen Duitsland verkoopt meer chocolade in het buitenland dan België.', 'Only Germany sells more chocolate abroad than Belgium.'),
  P('kaas', 'Kaas', 'Cheese', 'eten', 'Duitsland verkoopt er meer dan Frankrijk of Zwitserland. En koopt er ook het meest.', 'Germany sells more of it than France or Switzerland. It also buys the most.'),
  P('thee', 'Thee', 'Tea', 'drank', 'Kenia, Sri Lanka en China verkopen bijna evenveel. China drinkt er zelf wel het meeste van op.', 'Kenya, Sri Lanka and China sell almost the same amount. China does drink most of its own, though.'),
  P('rijst', 'Rijst', 'Rice', 'eten'),
  P('tarwe', 'Tarwe', 'Wheat', 'eten', 'Egypte koopt de meeste tarwe van allemaal, voor zijn platte broden.', 'Egypt buys more wheat than anyone, for its flatbreads.'),
  P('soja', 'Sojabonen', 'Soybeans', 'eten', 'Zes op de tien geëxporteerde sojabonen gaan naar China, vooral als varkensvoer.', 'Six in ten exported soybeans go to China, mostly to feed pigs.'),
  P('olijfolie', 'Olijfolie', 'Olive oil', 'eten', 'Italië koopt zelf de meeste olijfolie, en verkoopt ze dan door in een Italiaanse fles.', 'Italy buys the most olive oil itself, then sells it on in an Italian bottle.'),
  P('bloemen', 'Snijbloemen', 'Cut flowers', 'vers', 'Heel wat rozen uit Kenia en Ethiopië passeren eerst langs de veiling in Nederland.', 'Plenty of roses from Kenya and Ethiopia pass through the Dutch flower auction first.'),
  P('zalm', 'Zalm', 'Salmon', 'vers', 'Chili is tweede, terwijl er van nature geen zalm zwom: die is er uitgezet voor de kweek.', 'Chile is second, even though salmon never swam there naturally: they were brought in to be farmed.'),
  P('rundvlees', 'Rundvlees', 'Beef', 'vers'),
  P('katoen', 'Ruwe katoen', 'Raw cotton', 'mode'),
  P('diamant', 'Diamanten', 'Diamonds', 'grond', 'Antwerpen: daardoor staat België hier tussen de landen met echte mijnen.', "Antwerp: that's why Belgium is in here among countries with actual mines."),
  P('goud', 'Goud', 'Gold', 'grond', 'Zwitserland heeft geen goudmijnen, wel de grootste goudsmelterijen ter wereld.', 'Switzerland has no gold mines, but it does have the biggest gold refineries in the world.'),
  P('aardolie', 'Ruwe olie', 'Crude oil', 'grond'),
  P('gas', 'Aardgas', 'Natural gas', 'grond'),
  P('steenkool', 'Steenkool', 'Coal', 'grond'),
  P('ijzererts', 'IJzererts', 'Iron ore', 'grond', 'China koopt zeven tiende van al het ijzererts dat landen aan elkaar verkopen.', 'China buys seven tenths of all the iron ore that countries sell each other.'),
  P('kopererts', 'Kopererts', 'Copper ore', 'grond'),
  P('autos', "Auto's", 'Cars', 'fabriek'),
  P('vliegtuigen', 'Vliegtuigen', 'Planes', 'fabriek', 'Boeing zit in de VS, Airbus in Frankrijk en Duitsland. Ierland koopt er veel omdat daar de leasebedrijven zitten.', 'Boeing is in the US, Airbus in France and Germany. Ireland buys a lot of them because the leasing companies are based there.'),
  P('schepen', 'Schepen', 'Ships', 'fabriek', 'Liberia koopt de meeste schepen. Niet omdat het zo graag vaart, maar omdat het er goedkoop registreren is.', 'Liberia buys the most ships. Not because it loves sailing, but because registering one there is cheap.'),
  P('gsm', "Gsm's", 'Phones', 'fabriek'),
  P('chips', 'Computerchips', 'Computer chips', 'fabriek', 'Taiwan maakt bijna een kwart van alle chips die verhandeld worden.', 'Taiwan makes almost a quarter of all the chips that get traded.'),
  P('tshirts', 'T-shirts', 'T-shirts', 'mode', 'Bangladesh en China staan ongeveer gelijk.', 'Bangladesh and China are roughly level.'),
  P('speelgoed', 'Speelgoed', 'Toys', 'fabriek', 'Tsjechië staat op drie dankzij één grote fabriek van LEGO.', 'Czechia is third thanks to a single big LEGO factory.'),
  P('horloges', 'Horloges', 'Watches', 'mode', 'China maakt er veel meer, maar een Zwitsers horloge kost gewoon meer.', 'China makes far more of them, but a Swiss watch simply costs more.'),
  P('fietsen', 'Fietsen', 'Bicycles', 'fabriek'),
  P('rubber', 'Natuurrubber', 'Natural rubber', 'grond'),
  P('palmolie', 'Palmolie', 'Palm oil', 'eten', 'Indonesië en Maleisië verkopen samen meer dan 80% van alle palmolie.', 'Indonesia and Malaysia together sell more than 80% of all palm oil.'),
  P('vanille', 'Vanille', 'Vanilla', 'eten', 'Madagaskar verkoopt zes op de tien vanillestokjes. Elke bloem wordt er met de hand bestoven.', 'Madagascar sells six in ten vanilla pods. Every single flower there is pollinated by hand.'),
  P('avocado', "Avocado's", 'Avocados', 'vers'),
  P('frieten', 'Diepvriesfrieten', 'Frozen fries', 'eten', 'België is wereldkampioen diepvriesfrieten. Bijna een op de drie komt van hier.', 'Belgium is the world champion of frozen fries. Almost one in three comes from here.'),
  P('pasta', 'Pasta', 'Pasta', 'eten'),
  P('whisky', 'Whisky', 'Whisky', 'drank'),
  P('wol', 'Wol', 'Wool', 'mode'),
  P('tomaten', 'Tomaten', 'Tomatoes', 'vers'),
  P('kiwis', "Kiwi's", 'Kiwi fruit', 'vers', 'België staat op vier: heel wat kiwi’s komen hier de haven binnen en gaan dan verder Europa in.', 'Belgium is fourth: plenty of kiwis enter the port here and then travel on into Europe.'),
  P('aardbeien', 'Aardbeien', 'Strawberries', 'vers', 'Hoogstraten doet mee: België staat in de top vijf.', 'The village of Hoogstraten does its bit: Belgium is in the top five.'),
  P('piano', "Piano's", 'Pianos', 'fabriek', 'Yamaha en Kawai: allebei Japans.', 'Yamaha and Kawai: both Japanese.'),
  P('garnalen', 'Garnalen', 'Prawns', 'vers'),
  P('tulpenbollen', 'Bloembollen', 'Flower bulbs', 'vers', 'Acht op de tien komen uit Nederland. Duidelijker wordt het niet.', "Eight in ten come from the Netherlands. It doesn't get any clearer than that."),
  P('lithium', 'Lithium', 'Lithium', 'grond', 'Voor batterijen. Driekwart gaat naar China.', 'For batteries. Three quarters of it goes to China.'),
  P('parfum', 'Parfum', 'Perfume', 'mode'),
  P('vuurwerk', 'Vuurwerk', 'Fireworks', 'fabriek', 'China verkoopt 84% van al het vuurwerk. De VS koopt het meest, voor 4 juli.', 'China sells 84% of all fireworks. The US buys the most, for the Fourth of July.'),
  P('paraplu', "Paraplu's", 'Umbrellas', 'mode'),
  P('hout', 'Gezaagd hout', 'Sawn timber', 'grond'),
  P('suiker', 'Rietsuiker en bietsuiker', 'Cane and beet sugar', 'eten'),
  P('ananas', 'Ananassen', 'Pineapples', 'vers', 'Zes op de tien komen uit Costa Rica, een land dat nog geen twee keer zo groot is als België.', 'Six in ten come from Costa Rica, a country not even twice the size of Belgium.'),
  P('mango', "Mango's", 'Mangoes', 'vers'),
  P('champagne', 'Bubbels', 'Bubbly', 'drank', 'Champagne én prosecco én cava, in die volgorde.', 'Champagne, prosecco and cava, in that order.'),
  P('wodka', 'Wodka', 'Vodka', 'drank', 'Absolut is Zweeds, Grey Goose is Frans. Rusland staat niet in de top tien.', "Absolut is Swedish, Grey Goose is French. Russia isn't even in the top ten."),
  P('cashew', 'Cashewnoten', 'Cashew nuts', 'eten', 'Vietnam koopt ze in Afrika, pelt ze, en verkoopt ze door.', 'Vietnam buys them in Africa, shells them and sells them on.'),
  P('dadels', 'Dadels', 'Dates', 'eten'),
  P('handtassen', 'Handtassen en koffers', 'Handbags and suitcases', 'mode'),
  P('tomatenpuree', 'Tomatenpuree', 'Tomato puree', 'eten'),
  P('honing', 'Honing', 'Honey', 'eten', 'Nieuw-Zeeland verkoopt weinig honing, maar manukahoning is peperduur.', 'New Zealand sells very little honey, but manuka honey costs a fortune.'),
  P('boter', 'Boter', 'Butter', 'eten'),
  P('eieren', 'Eieren', 'Eggs', 'vers'),
  P('zonnepanelen', 'Zonnepanelen', 'Solar panels', 'fabriek'),
  P('windmolens', 'Windmolens', 'Wind turbines', 'fabriek'),
  P('treinen', 'Treinen', 'Trains', 'fabriek'),
  P('sigaretten', 'Sigaretten', 'Cigarettes', 'mode'),
  P('wafels', 'Wafels en wafeltjes', 'Waffles and wafers', 'eten', 'Polen verkoopt er het meest. België staat pas op zes, en dat doet toch een beetje pijn.', 'Poland sells the most. Belgium is only sixth, and yes, that does hurt a little.'),
  P('vaccins', 'Vaccins', 'Vaccines', 'fabriek', 'Puurs en Waver: meer dan een kwart van alle verhandelde vaccins komt uit België.', 'Puurs and Wavre: more than a quarter of all traded vaccines come from Belgium.'),
  P('schoenen', 'Leren schoenen', 'Leather shoes', 'mode'),
];

export type Handel = { t: number; x: [string, number][]; m: [string, number][] };
export function handel(k: string): Handel {
  return (ruw as unknown as Record<string, Handel>)[k];
}
