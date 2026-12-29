"""Bouwt src/data/spel/steden.json: steden en gemeenten voor Stad, land, pint.
Bron: GeoNames (CC BY 4.0). Gebruik: python3 steden.py <datamap> <uitvoer>"""
import io, json, re, sys, unicodedata, zipfile
D, OUT = sys.argv[1:3]
NL = '''Aken Alexandrië Algiers Ankara Athene Atrecht Bagdad Barcelona Basra Bazel Beiroet Belgrado Berlijn Bern Boedapest Boekarest Bordeaux Boulogne Bremen Brunswijk Caïro Casablanca Damascus Delhi Dublin Duinkerke Edinburgh Florence Frankfurt Gdansk Genève Genua Hamburg Havana Helsinki Istanboel Jakarta Jeruzalem Jerevan Kaapstad Kaboel Kamerijk Keulen Kiev Kleef Kopenhagen Krakau Kuala-Lumpur Lausanne Lissabon Londen Luxemburg Luzern Lyon Maagdenburg Mainz Marrakesh Marseille Mekka Medina Mexico-Stad Milaan Moskou München Münster Napels Neurenberg New-York Nice Nieuw-Delhi Nijvel Odessa Oslo Oxford Padua Palermo Parijs Peking Pompeï Porto Praag Quito Rabat Reykjavik Riga Rijsel Riyad Rome Rostock Salamanca Salzburg Santiago Sarajevo Sevilla Sint-Petersburg Sint-Omaars Sofia Stockholm Straatsburg Stuttgart Sydney Tallinn Teheran Tirana Tokio Toronto Trier Tripoli Tunis Turijn Tsjernobyl Utrecht Valencia Valladolid Venetië Verona Versailles Vilnius Warschau Washington Wenen Wolfsburg Würzburg York Zagreb Zürich Zwolle Ypres Dowaai Hongkong Singapore Monaco Quebec Québec Queenstown Qingdao Xian Ulaanbaatar Yokohama Ibiza Bilbao Canterbury Eindhoven Oostende Izmir Rijeka'''.split()
ok = lambda n: re.fullmatch(r"[A-Za-zÀ-ÿ'’. -]{2,26}", n) and n[0].isalpha()
kaal = lambda s: re.sub('[^a-z]', '', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c)))
names = {}
def add(n):
    n = n.strip()
    if ok(n) and len(kaal(n)) > 1: names.setdefault(kaal(n), n)
for n in NL: add(n.replace('-', ' ') if n in ('New-York', 'Kuala-Lumpur') else n)
DICHT = {'BE': 0, 'NL': 15000, 'LU': 0, 'FR': 40000, 'DE': 60000, 'GB': 80000, 'ES': 80000, 'IT': 80000, 'PT': 50000, 'US': 200000, 'CN': 900000, 'IN': 700000}
rows = [l.split('\t') for l in io.TextIOWrapper(zipfile.ZipFile(f'{D}/cities15000.zip').open('cities15000.txt'), 'utf8')]
for f in rows:
    if int(f[14]) >= DICHT.get(f[8], 200000) or f[7] == 'PPLC': add(f[1]); add(f[2])
for l in io.TextIOWrapper(zipfile.ZipFile(f'{D}/BE.zip').open('BE.txt'), 'utf8'):
    f = l.split('\t')
    if f[7] in ('PPL', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPLC', 'PPLX', 'ADM4') and int(f[14]) > 900:
        n = re.sub(r'^(Stad|Gemeente|Arrondissement) ', '', f[1])
        add(n)
        for a in f[3].split(','):
            if f[7] != 'PPLX' and int(f[14]) > 4000 and len(a) > 3 and not re.match(r'(Stad|Gemeente|Ville|Commune)', a): add(a)
json.dump('; '.join(sorted(names.values(), key=kaal)), open(OUT, 'w'), ensure_ascii=False)
print(len(names), sum(len(n) for n in names.values()))
from collections import Counter
print(sorted(Counter(k[0] for k in names).items()))
