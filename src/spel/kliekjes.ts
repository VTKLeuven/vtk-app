import { IS_EN } from '../i18n';

/** Kliekjes: vier groepjes van vier woorden, van makkelijk naar gemeen. */
export type Kliek = { naam: string; woorden: [string, string, string, string] };
const K = (naam: string, w: string): Kliek => ({ naam, woorden: w.split(', ') as Kliek['woorden'] });

type Puzzel = [Kliek, Kliek, Kliek, Kliek];

const NL: Puzzel[] = [
  [K('Belgisch bier', 'Duvel, Orval, Leffe, Stella'), K('Meisjesnamen', 'Nora, Emma, Julie, Lotte'), K('Geluiden van dieren', 'Kwak, Knor, Boe, Miauw'), K('___ markt', 'Oude, Grote, Vis, Super')],
  [K('Luxemerken', 'Gucci, Prada, Chanel, Dior'), K('Leuvense studentenkringen', 'VTK, Medica, Ekonomika, Apolloon'), K('Griekse goden', 'Zeus, Hera, Ares, Hermes'), K('Raketten', 'Ariane, Falcon, Saturnus, Vostok')],
  [K('Komt uit Japan', 'Sushi, Karate, Origami, Manga'), K('Frietsauzen', 'Andalouse, Samoerai, Cocktail, Tartaar'), K('Zit in een mojito', 'Rum, Munt, Limoen, Spuitwater'), K('Volkeren van vroeger', 'Viking, Galliër, Romein, Hun')],
  [K('Popsterren', 'Adele, Sheeran, Bieber, Eilish'), K('Eilanden', 'Kreta, Bali, Malta, Corsica'), K('Slangen', 'Cobra, Adder, Mamba, Boa'), K('Programmeertalen', 'Python, Java, Ruby, Swift')],
  [K('Groenten', 'Prei, Ajuin, Witloof, Radijs'), K('Dingen om te lezen', 'Krant, Boek, Strip, Brief'), K('Stukken van een boom', 'Tak, Blad, Wortel, Schors'), K('___ boom', 'Appel, Kerst, Stam, Slag')],
  [K('___ taart', 'Rijst, Slagroom, Appel, Verjaardags'), K('Horlogemerken', 'Rolex, Casio, Swatch, Seiko'), K('Stukken van een rivier', 'Bron, Oever, Monding, Bedding'), K('Griekse letters', 'Pi, Delta, Omega, Sigma')],
  [K('Koude sauzen', 'Ketchup, Mayonaise, Pickles, Tartaar'), K('Basketbalspelers', 'LeBron, Curry, Shaq, Dončić'), K('Jongensnamen', 'Bart, Tom, Jef, Kobe'), K('Geld van voor de euro', 'Frank, Mark, Gulden, Lire')],
  [K('Bij een computer', 'Scherm, Toetsenbord, Moederbord, Muis'), K('Zeevruchten', 'Mossel, Oester, Garnaal, Krab'), K('Auto’s met een dierennaam', 'Jaguar, Mustang, Panda, Kever'), K('Sterrenbeelden', 'Ram, Stier, Leeuw, Kreeft')],
  [K('In de keuken', 'Mixer, Pan, Vergiet, Garde'), K('Bij de kapper', 'Schaar, Borstel, Föhn, Gel'), K('Gereedschap', 'Hamer, Beitel, Boor, Waterpas'), K('Heeft tanden maar bijt niet', 'Kam, Zaag, Rits, Tandwiel')],
  [K('Juwelen', 'Ring, Oorbel, Armband, Broche'), K('Aan een fiets', 'Bel, Zadel, Ketting, Pedaal'), K('Bij een studentenclub', 'Codex, Praeses, Cantus, Schacht'), K('In een koolmijn', 'Kolen, Helm, Lamp, Tunnel')],
  [K('Artiesten uit België', 'Stromae, Angèle, Damso, Milow'), K('Boten', 'Kano, Vlot, Ferry, Veerpont'), K('Achterstevoren hetzelfde', 'Lepel, Negen, Radar, Kajak'), K('Er zit “acht” in', 'Gracht, Jacht, Vracht, Klacht')],
  [K('Automerken', 'Volvo, Tesla, Audi, Fiat'), K('Vraagwoorden', 'Wie, Waar, Hoe, Waarom'), K('Franse jongensnamen', 'Thierry, Philippe, Olivier, Benoît'), K('Eenheden uit de fysica', 'Newton, Watt, Pascal, Ohm')],
  [K('Koffie', 'Espresso, Latte, Cappuccino, Mokka'), K('IJssmaken', 'Aardbei, Pistache, Stracciatella, Banaan'), K('___ suiker', 'Kristal, Riet, Kandij, Vanille'), K('___ straat in Leuven', 'Naamse, Tiense, Brusselse, Diestse')],
  [K('Meubels', 'Zetel, Kast, Bed, Stoel'), K('Insecten', 'Mug, Wesp, Kever, Mier'), K('___ zak', 'Broek, Slaap, Vuilnis, Boodschappen'), K('___ slag', 'Vlinder, School, Rug, Zweep')],
  [K('Op een festival', 'Podium, Polsbandje, Modder, Affiche'), K('Mee op kamp', 'Slaapzak, Luchtmatras, Zaklamp, Haring'), K('Vis', 'Zalm, Kabeljauw, Forel, Tong'), K('In je mond', 'Tand, Huig, Tandvlees, Gehemelte')],
  [K('Op je kot', 'Microgolf, Wasrek, Waterkoker, Stekkerdoos'), K('Soorten patat', 'Bintje, Charlotte, Nicola, Ratte'), K('Stripfiguren van bij ons', 'Lambik, Kiekeboe, Jommeke, Kuifje'), K('Romeinse keizers', 'Caligula, Augustus, Hadrianus, Trajanus')],
];

/**
 * Eigen puzzels voor het Engels, want een woordspeling vertaal je niet. Even veel als in het
 * Nederlands. In elke puzzel heeft minstens één groepje maar vier kandidaten: daar begint de
 * enige oplossing.
 */
const EN: Puzzel[] = [
  [K('Belgian beers', 'Duvel, Orval, Leffe, Stella'), K('Animal sounds', 'Moo, Quack, Oink, Woof'), K('Fruit', 'Apple, Banana, Cherry, Kiwi'), K('Colours', 'Pink, Green, Purple, Orange')],
  [K('Luxury brands', 'Gucci, Prada, Chanel, Dior'), K('Leuven student societies', 'VTK, Medica, Ekonomika, Apolloon'), K('Greek gods', 'Zeus, Hera, Ares, Hermes'), K('Planets', 'Saturn, Mars, Venus, Neptune')],
  [K('Comes from Japan', 'Sushi, Karate, Origami, Manga'), K('Sauces for your fries', 'Andalouse, Samurai, Cocktail, Tartare'), K('In a mojito', 'Rum, Mint, Lime, Soda'), K('Peoples of the past', 'Viking, Gaul, Roman, Hun')],
  [K('Pop stars', 'Adele, Sheeran, Bieber, Eilish'), K('Islands', 'Crete, Bali, Malta, Corsica'), K('Snakes', 'Cobra, Viper, Mamba, Boa'), K('Programming languages', 'Python, Java, Ruby, Swift')],
  [K('Vegetables', 'Leek, Onion, Radish, Pepper'), K('Things to read', 'Book, Comic, Letter, Novel'), K('Parts of a tree', 'Branch, Leaf, Root, Bark'), K('___ tree', 'Apple, Christmas, Palm, Family')],
  [K('___cake', 'Carrot, Birthday, Cup, Pan'), K('Watch brands', 'Rolex, Casio, Swatch, Seiko'), K('Parts of a river', 'Source, Bank, Mouth, Bed'), K('Greek letters', 'Pi, Delta, Omega, Sigma')],
  [K('Sauces', 'Ketchup, Mayo, Mustard, Pesto'), K('Basketball players', 'Pippen, Curry, Nowitzki, Dončić'), K('Boys’ names', 'Tom, Jack, Harry, Jordan'), K('Money from before the euro', 'Franc, Mark, Guilder, Lira')],
  [K('Computer parts', 'Screen, Keyboard, Motherboard, Mouse'), K('Seafood', 'Mussel, Oyster, Prawn, Lobster'), K('Cars named after an animal', 'Jaguar, Mustang, Panda, Beetle'), K('Animals of the zodiac', 'Ram, Bull, Lion, Crab')],
  [K('In the kitchen', 'Mixer, Pan, Colander, Whisk'), K('At the hairdresser', 'Scissors, Brush, Hairdryer, Gel'), K('Tools', 'Hammer, Chisel, Drill, Spanner'), K('Has teeth but doesn’t bite', 'Comb, Saw, Zip, Cog')],
  [K('Jewellery', 'Ring, Earring, Bracelet, Brooch'), K('On a bike', 'Spokes, Saddle, Chain, Pedal'), K('At a cantus', 'Codex, Praeses, Beer, Song'), K('In a coal mine', 'Coal, Helmet, Lamp, Tunnel')],
  [K('Artists from Belgium', 'Stromae, Angèle, Damso, Milow'), K('Boats', 'Canoe, Raft, Ferry, Yacht'), K('The same backwards', 'Level, Noon, Radar, Kayak'), K('There is a number inside', 'Freight, Bone, Kitten, Network')],
  [K('Car brands', 'Volvo, Tesla, Audi, Fiat'), K('Question words', 'Who, Where, How, When'), K('French boys’ names', 'Thierry, Philippe, Olivier, Benoît'), K('Units in physics', 'Newton, Watt, Pascal, Ohm')],
  [K('Coffee', 'Espresso, Latte, Cappuccino, Mocha'), K('Ice cream flavours', 'Strawberry, Pistachio, Banana, Mint'), K('___ sugar', 'Brown, Icing, Cane, Vanilla'), K('___straat in Leuven', 'Naamse, Tiense, Brusselse, Diestse')],
  [K('Furniture', 'Sofa, Cupboard, Bed, Chair'), K('Insects', 'Fly, Wasp, Ant, Beetle'), K('___ bag', 'Sleeping, Tea, Hand, Bean'), K('___fly', 'Butter, Dragon, House, Fire')],
  [K('At a festival', 'Stage, Wristband, Mud, Tent'), K('Fish', 'Salmon, Cod, Trout, Perch'), K('In your mouth', 'Tooth, Gum, Palate, Tonsils'), K('Parts of a shoe', 'Lace, Heel, Tongue, Sole')],
  [K('At the frituur', 'Ketchup, Andalouse, Bicky, Frikandel'), K('Comic heroes from Belgium', 'Tintin, Smurf, Gaston, Spirou'), K('Roman emperors', 'Nero, Caligula, Hadrian, Trajan'), K('Starts with a month', 'Mayonnaise, Marching, Juneau, Augustus')],
];

export const KLIEKJES = IS_EN ? EN : NL;
