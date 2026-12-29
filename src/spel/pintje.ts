import { IS_EN, t } from '../i18n';

/** "Eén pintje, alstublieft" in de taal van het land. `ook` zijn landen die nooit als fout antwoord verschijnen, omdat je er (bijna) hetzelfde kan horen. */
export type Bestelling = { c: string; z: string; taal: string; zeg?: string; ook?: string; graad: 1 | 2 | 3 };
/** De taal en de uitspraak staan er telkens als [Nederlands, Engels]. Een streepje breekt in het Engels nooit af. */
const P = (graad: 1 | 2 | 3, c: string, z: string, taal: [string, string], zeg: [string | undefined, string], ook?: string): Bestelling => ({ c, z, taal: t(...taal), zeg: IS_EN ? zeg[1].replace(/-/g, '\u2011') : zeg[0], ook, graad });

export const BESTELLINGEN: Bestelling[] = [
  P(1, 'DE', 'Ein Bier, bitte!', ['Duits', 'German'], [undefined, 'ine beer, bit-uh'], 'AT BE CH LI LU'),
  P(1, 'FR', "Une bière, s'il vous plaît !", ['Frans', 'French'], [undefined, 'oon bee-air, seel voo play'], 'BE CH LU MC'),
  P(1, 'ES', '¡Una cerveza, por favor!', ['Spaans', 'Spanish'], ['oena ther-vee-tha', 'oo-na ther-veh-tha, por fa-vor'], 'MX AR CL CO PE CU UY PY BO EC VE AD'),
  P(1, 'IT', 'Una birra, per favore!', ['Italiaans', 'Italian'], [undefined, 'oo-na beer-ra, pair fa-vor-eh'], 'SM VA CH'),
  P(1, 'PT', 'Uma cerveja, por favor!', ['Portugees', 'Portuguese'], ['oema ser-vee-zja', 'oo-ma ser-vay-zha, por fa-vor'], 'BR AO MZ CV'),
  P(1, 'JP', 'ビールを一つください', ['Japans', 'Japanese'], ['biiroe o hitotsoe koedasai', 'bee-roo oh hee-tots koo-da-sigh']),
  P(1, 'KR', '맥주 한 잔 주세요', ['Koreaans', 'Korean'], ['mekdjoe han djan djoesejo', 'mek-joo han jan joo-seh-yo'], 'KP'),
  P(1, 'CN', '请给我一杯啤酒', ['Mandarijn', 'Mandarin'], ['tsjing gei wo ie bei piedjioe', 'ching gay woh ee bay pee-jyoh'], 'TW SG'),
  P(1, 'GR', 'Μία μπύρα, παρακαλώ!', ['Grieks', 'Greek'], ['mía bíra, parakaló', 'mee-a bee-ra, pa-ra-ka-lo'], 'CY'),
  P(1, 'SE', 'En öl, tack!', ['Zweeds', 'Swedish'], ['en eul, tak', 'en url, tahk'], 'FI'),
  P(1, 'IE', 'Pionta amháin, le do thoil!', ['Iers', 'Irish'], ['pjunta a-waain, le de hul', 'pyun-ta a-wawn, leh duh hull']),
  P(1, 'ZA', 'Een bier, asseblief!', ['Afrikaans', 'Afrikaans'], [undefined, 'un beer, a-suh-bleef'], 'NA'),
  P(1, 'RU', 'Одно пиво, пожалуйста!', ['Russisch', 'Russian'], ['adno pieva, pazjalsta', 'ad-no pee-va, pa-zhal-sta'], 'BY KZ KG'),
  P(1, 'TR', 'Bir bira, lütfen!', ['Turks', 'Turkish'], [undefined, 'beer bee-ra, lewt-fen'], 'CY'),
  P(2, 'PL', 'Jedno piwo, proszę!', ['Pools', 'Polish'], ['jedno piwo, prosje', 'yed-no pee-vo, pro-sheh']),
  P(2, 'CZ', 'Jedno pivo, prosím!', ['Tsjechisch', 'Czech'], [undefined, 'yed-no pi-vo, pro-seem'], 'SK'),
  P(2, 'HU', 'Egy sört kérek!', ['Hongaars', 'Hungarian'], ['edj sjeurt keerek', 'edge shurt kay-rek']),
  P(2, 'RO', 'O bere, vă rog!', ['Roemeens', 'Romanian'], ['o bere, vuh rog', 'oh beh-reh, vuh rog'], 'MD'),
  P(2, 'FI', 'Yksi olut, kiitos!', ['Fins', 'Finnish'], ['uuksi olut, kietos', 'ewk-si o-loot, kee-toss']),
  P(2, 'DK', 'En øl, tak!', ['Deens', 'Danish'], ['en eul, tak', 'en url, tahk']),
  P(2, 'NO', 'En øl, takk!', ['Noors', 'Norwegian'], ['en eul, tak', 'en url, tahk']),
  P(2, 'IS', 'Einn bjór, takk!', ['IJslands', 'Icelandic'], ['eitn bjoor, tahk', 'ayt-n byohr, tahk']),
  P(2, 'BG', 'Една бира, моля!', ['Bulgaars', 'Bulgarian'], ['edna bira, molja', 'ed-na bee-ra, mo-lya']),
  P(2, 'UA', 'Одне пиво, будь ласка!', ['Oekraïens', 'Ukrainian'], ['odne pivo, boed laska', 'od-neh pi-vo, bood las-ka']),
  P(2, 'VN', 'Cho tôi một cốc bia!', ['Vietnamees', 'Vietnamese'], ['tsjo toi mot kok bia', 'cho toy mote coke bee-a']),
  P(2, 'TH', 'ขอเบียร์หนึ่งแก้ว', ['Thais', 'Thai'], ['kho bia nung kaew', 'kaw bee-a nung gaew']),
  P(2, 'IN', 'एक बियर दीजिए', ['Hindi', 'Hindi'], ['eek bier diedjieje', 'ake beer dee-jee-yay']),
  P(2, 'IL', 'בירה אחת, בבקשה', ['Hebreeuws', 'Hebrew'], ['bira achat, bevakasja', 'bee-ra a-khat, be-va-ka-sha']),
  P(2, 'KE', 'Bia moja, tafadhali!', ['Swahili', 'Swahili'], ['bia modja, tafadali', 'bee-a mo-ja, ta-fa-dha-lee'], 'TZ UG RW CD BI'),
  P(2, 'ID', 'Minta satu bir!', ['Indonesisch', 'Indonesian'], [undefined, 'min-ta sa-too beer'], 'MY SG BN'),
  P(2, 'LB', 'بيرة واحدة من فضلك', ['Arabisch', 'Arabic'], ['biera wahida, min fadlak', 'bee-ra wa-hee-da, min fad-lak'], 'EG MA DZ TN JO SY IQ AE SA QA OM KW BH LY SD YE MR PS TD IL'),
  P(2, 'LU', 'E Béier, wann ech gelift!', ['Luxemburgs', 'Luxembourgish'], ['e beejer, wann esj gelift', 'uh bay-er, van esh guh-lift']),
  P(3, 'HR', 'Jedno pivo, molim!', ['Kroatisch', 'Croatian'], [undefined, 'yed-no pee-vo, mo-leem'], 'RS BA ME SI MK XK'),
  P(3, 'SI', 'Eno pivo, prosim!', ['Sloveens', 'Slovenian'], [undefined, 'en-o pee-vo, pro-seem'], 'HR RS CZ SK'),
  P(3, 'EE', 'Üks õlu, palun!', ['Ests', 'Estonian'], ['uuks eulu, palun', 'ewks uh-loo, pa-loon']),
  P(3, 'LV', 'Vienu alu, lūdzu!', ['Lets', 'Latvian'], ['vie-enoe aloe, loedzoe', 'vee-en-oo a-loo, loo-dzoo']),
  P(3, 'LT', 'Vieną alų, prašau!', ['Litouws', 'Lithuanian'], ['viena aloe, prasjau', 'vee-eh-na a-loo, pra-shau']),
  P(3, 'AL', 'Një birrë, ju lutem!', ['Albanees', 'Albanian'], ['njuh bir, joe loetem', 'nyuh beer, yoo loo-tem'], 'XK MK'),
  P(3, 'MT', 'Birra waħda, jekk jogħġbok!', ['Maltees', 'Maltese'], ['birra wahda, jek jodzjbok', 'beer-ra wah-da, yek yodge-bok']),
  P(3, 'GE', 'ერთი ლუდი, თუ შეიძლება', ['Georgisch', 'Georgian'], ['erti loedi, toe sjeidzleba', 'er-tee loo-dee, too shay-dzle-ba']),
  P(3, 'AM', 'Մեկ գարեջուր, խնդրում եմ', ['Armeens', 'Armenian'], ['mek garedzjoer, chendroem em', 'mek ga-re-joor, khun-droom em']),
  P(3, 'MN', 'Нэг шар айраг өгнө үү', ['Mongools', 'Mongolian'], ['neg sjar airag eugnoe', 'neg shar eye-rag urg-noo']),
  P(3, 'AD', 'Una cervesa, si us plau!', ['Catalaans', 'Catalan'], [undefined, 'oo-na ser-veh-za, see us plow'], 'ES FR'),
  P(3, 'ET', 'አንድ ቢራ እባክህ', ['Amhaars', 'Amharic'], ['and bira ibakih', 'and bee-ra ee-ba-kih'], 'ER'),
];

/** Landen die er qua taal of streek op lijken: de foute keuzes. */
export const BUURTEN: string[] = [
  'DE NL AT CH LU DK', 'FR BE LU CH IT ES', 'ES PT IT AD FR MT', 'IT MT ES RO PT GR', 'JP CN KR TW TH VN MN', 'GR TR CY BG AL IL', 'SE NO DK FI IS NL', 'IE GB IS NO FI MT', 'ZA NL BE NA KE ET',
  'RU UA BG BY MN RS', 'TR GE AM GR HU IL', 'PL CZ SK SI HR LT UA', 'HU FI EE TR RO SK', 'RO IT MD BG AL HU', 'IN TH NP LK BD KH', 'IL LB AM GE ET EG', 'KE ZA ET NG GH MG', 'ID PH VN MY TH KH', 'LV LT EE FI PL', 'AL RO MT GR HR',
];
