"""Bouwt src/data/spel/landen.json en kaart.json uit open data.
Bronnen: mledoze/countries (grenzen, oppervlakte), Wereldbank (inwoners 2024 en andere cijfers),
Natural Earth 1:50m via world-atlas (kaart), GeoNames (hoofdsteden). Gebruik: python3 landen.py <datamap>"""
import json, math, sys, zipfile, io, unicodedata
D = sys.argv[1]; OUT = sys.argv[2]
C = json.load(open(f'{D}/countries.json'))
EXTRA = {'VA', 'PS', 'XK', 'TW'}
# Namen zoals je ze hier zegt, met wat mensen nog typen.
NAAM = {'BY':'Belarus','CG':'Congo-Brazzaville','CD':'Congo','SZ':'Eswatini','PS':'Palestina','MD':'Moldavië','VC':'Saint Vincent en de Grenadines','BS':"Bahama's",'FM':'Micronesia'}
BIJNAAM = {'TR': ['Turkye', 'Turkiye', 'Turkey'], 'PG': ['Papoea', 'Papua'], 'TL': ['Timor'], 'GB': ['Great Britain', 'Britain', 'Brittannie'], 'CD': ['Kongo', 'Zaire'], 'CI': ['Ivory Coast'], 'US': ['America', 'States', 'Staten'], 'MM': ['Burma']}
ALIAS = {
 'US':['VS','USA','Amerika','Verenigde Staten van Amerika','United States'],'GB':['VK','UK','Groot-Brittannië','Engeland','Brittannië','United Kingdom','Schotland','Wales'],
 'NL':['Holland'],'BY':['Wit-Rusland','Belarus'],'SZ':['Swaziland','eSwatini'],'CD':['DR Congo','Democratische Republiek Congo','DRC','Congo-Kinshasa','Zaïre'],
 'CG':['Republiek Congo','Congo Brazzaville'],'MM':['Birma','Burma'],'PS':['Palestijnse gebieden','Palestijnse Staat'],'AE':['VAE','Emiraten','UAE','Verenigde Emiraten','Arabische Emiraten'],
 'CZ':['Tsjechische Republiek','Czechia'],'MK':['Macedonië','Noord Macedonië'],'KR':['Korea','Zuid Korea'],'KP':['Noord Korea'],'ZA':['Zuid Afrika'],'SS':['Zuid Soedan','Zuid-Sudan'],'SD':['Sudan'],
 'CF':['CAR','Centraal Afrikaanse Republiek','Centraal-Afrika'],'CI':['Côte d\'Ivoire'],'CV':['Cabo Verde','Kaapverdische Eilanden'],'TL':['Timor-Leste','Oost Timor'],
 'BA':['Bosnië','Bosnië-Herzegovina','Bosnie en Herzegovina'],'VA':['Vaticaan','Het Vaticaan','Heilige Stoel'],'SA':['Saudi-Arabië','Saudi Arabië','Saoedi Arabië'],'CN':['Volksrepubliek China'],
 'KG':['Kirgistan','Kirgizstan'],'TJ':['Tajikistan','Tadjikistan'],'KZ':['Kazakstan'],'LA':['Lao'],'KH':['Kampuchea'],'IR':['Perzië'],'BD':['Bangla Desh'],'LK':['Ceylon'],
 'AG':['Antigua','Antigua & Barbuda'],'KN':['Saint Kitts','St Kitts en Nevis'],'LC':['Sint Lucia','St Lucia'],'VC':['Saint Vincent','St Vincent'],'TT':['Trinidad','Trinidad & Tobago'],
 'ST':['Sao Tomé','São Tomé en Principe'],'MH':['Marshall eilanden','Marshall Islands'],'SB':['Solomon eilanden','Salomon eilanden'],'FJ':['Fidji','Fiji eilanden'],'PG':['Papoea Nieuw Guinea','Nieuw-Guinea','Papua Nieuw Guinea'],
 'NZ':['Nieuw Zeeland'],'GQ':['Equatoriaal Guinea'],'GW':['Guinee Bissau'],'DO':['Dominicaanse Rep'],'SV':['Salvador'],'HT':['Haiti'],'UA':['Oekraine'],'BH':['Bahrain'],'QA':['Katar'],'KW':['Kuwait'],
 'MV':['Malediven'],'SC':['Seychelles','Seychellen'],'FM':['Micronesië'],'GM':['The Gambia'],'BF':['Burkina'],'TZ':['Tanzanië'],'UG':['Uganda'],'KE':['Kenya'],'CM':['Cameroen'],'DJ':['Djibuti'],
 'MD':['Moldova'],'XK':['Kosova'],'SM':['San-Marino'],'CR':['Costarica'],'AO':['Angola'],'SY':['Syria'],'RU':['Russische Federatie'],'IE':['Republiek Ierland'],'TW':['Formosa'],'LI':['Lichtenstein'],'MY':['Malaysia'],'GD':['Granada'],'AF':['Afganistan'],'AZ':['Azerbaijan','Azerbaidzjan'],'UZ':['Uzbekistan'],'VN':['Viëtnam'],'PH':['Filippijnen'],'JM':['Jamaïca'],'ZW':['Zimbawe'],'DZ':['Algerië'],'ET':['Etiopië'],'KI':['Kiribas'],'BS':['De Bahamas','Bahamas'],'CH':['Swiss'],'MA':['Maroc'],'CO':['Columbia'],'BN':['Brunei Darussalam'],'ID':['Indonesia'],'PY':['Paraquay'],'MU':['Mauritius'],'KM':['De Comoren']}
HOOFD = {'BE':'Brussel','DZ':'Algiers','AM':'Jerevan','BD':'Dhaka','AF':'Kaboel','CN':'Peking','DK':'Kopenhagen','EG':'Caïro','FR':'Parijs','GR':'Athene','HU':'Boedapest','IQ':'Bagdad','IR':'Teheran','IL':'Jeruzalem','IT':'Rome','KW':'Koeweit-Stad','LB':'Beiroet','LU':'Luxemburg','MX':'Mexico-Stad','GT':'Guatemala-Stad','PA':'Panama-Stad','DE':'Berlijn','KG':'Bisjkek','LV':'Riga','MN':'Ulaanbaatar','NP':'Kathmandu','KP':'Pyongyang','AT':'Wenen','PL':'Warschau','PT':'Lissabon','RO':'Boekarest','RU':'Moskou','SA':'Riyad','RS':'Belgrado','SY':'Damascus','CZ':'Praag','UA':'Kiev','UZ':'Tasjkent','GB':'Londen','US':'Washington','TM':'Asjchabad','TJ':'Doesjanbe','SD':'Khartoem','SO':'Mogadishu','GE':'Tbilisi','VA':'Vaticaanstad','SM':'San Marino','CU':'Havana','IS':'Reykjavik','TD':"N'Djamena",'YE':'Sanaa','SZ':'Mbabane','LK':'Colombo','BO':'Sucre','ZA':'Pretoria','GQ':'Malabo','CV':'Praia','MM':'Naypyidaw','IN':'New Delhi','MA':'Rabat','ER':'Asmara','AO':'Luanda','KH':'Phnom Penh','PS':'Ramallah','MD':'Chisinau','DJ':'Djibouti','SG':'Singapore','VN':'Hanoi','PH':'Manilla','OM':'Muscat','LY':'Tripoli','CR':'San José','CY':'Nicosia','KI':'Tarawa','CO':'Bogotá','BI':'Gitega','CI':'Yamoussoukro'}
POP_EXTRA = {'TW':23_400_000,'VA':900}
def cont(k):
    if k['cca2'] in ('CY','TR','GE','AM','AZ'): return 'AS'
    r, s = k['region'], k['subregion']
    if r == 'Americas': return 'ZA' if s == 'South America' else 'NA'
    return {'Europe':'EU','Asia':'AS','Africa':'AF','Oceania':'OC'}[r]
OOK = {'TR':['EU'],'CY':['EU'],'GE':['EU'],'AM':['EU'],'AZ':['EU'],'RU':['AS'],'KZ':['EU'],'EG':['AS']}
wb = lambda f: {}
def ind(name, last=True):
    out = {}
    try: rows = json.load(open(f'{D}/{name}'))[1]
    except Exception: return out
    for r in rows:
        if r['value'] is None: continue
        k = r['countryiso3code']
        if k not in out or r['date'] > out[k][0]: out[k] = (r['date'], r['value'])
    return out
pop = ind('pop.json')
INDS = {'leef':'wb_SP.DYN.LE00.IN.json','bbp':'wb_NY.GDP.PCAP.CD.json','bos':'wb_AG.LND.FRST.ZS.json','oud':'wb_SP.POP.65UP.TO.ZS.json','kind':'wb_SP.DYN.TFRT.IN.json','dicht':'wb_EN.POP.DNST.json'}
inds = {k: ind(v) for k, v in INDS.items()}
geo = {}
for line in io.TextIOWrapper(zipfile.ZipFile(f'{D}/cities15000.zip').open('cities15000.txt'), 'utf8'):
    f = line.split('\t')
    if f[7] == 'PPLC': geo[f[8]] = (round(float(f[4]),2), round(float(f[5]),2))
GEO_FIX = {'BO':(-19.03,-65.26),'ZA':(-25.75,28.19),'CI':(6.82,-5.28),'BI':(-3.43,29.92),'VA':(41.90,12.45),'IL':(31.78,35.22),'PS':(31.90,35.20),'LK':(6.93,79.85),'SZ':(-26.32,31.13),'GQ':(3.75,8.78),'NR':(-0.55,166.92),'TV':(-8.52,179.20),'PW':(7.50,134.62),'FM':(6.92,158.16),'KI':(1.33,172.98),'MH':(7.09,171.38),'TZ':(-6.17,35.74),'XK':(42.67,21.17)}
geo.update(GEO_FIX)
c3 = {k['cca3']: k['cca2'] for k in C}; c3['UNK'] = 'XK'
use = [k for k in C if k['unMember'] or k['cca2'] in EXTRA]
ok = {k['cca2'] for k in use}
rows = []
for k in use:
    c = k['cca2']; a3 = 'XKX' if c == 'XK' else k['cca3']
    b = sorted({c3.get(x) for x in k['borders']} & ok)
    p = POP_EXTRA.get(c) or int(pop[a3][1])
    row = dict(c=c, n=NAAM.get(c, k['translations']['nld']['common'].replace('’', "'")), a=[x for x in dict.fromkeys(ALIAS.get(c, []) + BIJNAAM.get(c, []) + [k['name']['common']]) if x != NAAM.get(c)], h=HOOFD.get(c, k['capital'][0]), p=p, o=round(k['area'], 2), w=cont(k), b=b, ll=geo.get(c) or tuple(k['latlng']), z=0 if k['landlocked'] else 1, t=sorted(k['languages'].keys()))
    if c in OOK: row['w2'] = OOK[c]
    row['x'] = {n: round(v[a3][1], 2) for n, v in inds.items() if a3 in v}
    if c not in geo: print('geen hoofdstadplek', c, row['h'])
    rows.append(row)
# Palestina grenst aan Egypte (Gaza); grenzen moeten langs beide kanten kloppen.
byc = {r['c']: r for r in rows}
for r in rows:
    for b in list(r['b']):
        if r['c'] not in byc[b]['b']: print('grens niet wederzijds', r['c'], b); byc[b]['b'].append(r['c'])
rows.sort(key=lambda r: r['n'])

# --- kaart -------------------------------------------------------------------
T = json.load(open(f'{D}/w50.json')); s = T['transform']['scale']; tr = T['transform']['translate']
def dp(pts, tol):
    if len(pts) < 3: return pts
    keep = [False]*len(pts); keep[0] = keep[-1] = True; st = [(0, len(pts)-1)]
    while st:
        a, b = st.pop(); (x1,y1),(x2,y2) = pts[a], pts[b]; dx, dy = x2-x1, y2-y1; L = math.hypot(dx,dy); best, bi = 0, -1
        for i in range(a+1, b):
            x, y = pts[i]; d = math.hypot(x-x1, y-y1) if L == 0 else abs(dy*x - dx*y + x2*y1 - y2*x1)/L
            if d > best: best, bi = d, i
        if best > tol: keep[bi] = True; st += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]
arcs = []
for arc in T['arcs']:
    x = y = 0; pts = []
    for dx, dy in arc: x += dx; y += dy; pts.append((x*s[0]+tr[0], y*s[1]+tr[1]))
    arcs.append(dp(pts, 0.09))
def ring(ix):
    out = []
    for i in ix:
        a = arcs[i] if i >= 0 else arcs[~i][::-1]
        out += a if not out else a[1:]
    return out
def heel(r):
    """Een ring over de datumgrens loopt door voorbij 180 in plaats van terug te springen."""
    out = [r[0]]
    for x, y in r[1:]:
        while x - out[-1][0] > 180: x -= 360
        while x - out[-1][0] < -180: x += 360
        out.append((x, y))
    if sum(x for x, _ in out)/len(out) < -180: out = [(x+360, y) for x, y in out]
    return out
def area(r): return abs(sum(r[i][0]*r[(i+1)%len(r)][1]-r[(i+1)%len(r)][0]*r[i][1] for i in range(len(r))))/2
n2 = {k['ccn3']: k['cca2'] for k in C}
kaart = {}
MERGE = {'Kosovo':'XK','N. Cyprus':'CY','Somaliland':'SO'}
for g in T['objects']['countries']['geometries']:
    name = g['properties']['name']; c = MERGE.get(name) or n2.get(g.get('id'))
    if name == 'Antarctica' or not c: 
        if name != 'Antarctica': print('kaart zonder code', name)
        continue
    if c not in ok and c not in ('GL','EH'): continue
    polys = [g['arcs']] if g['type'] == 'Polygon' else g['arcs']
    for p in polys:
        r = heel(ring(p[0]))  # gaten (Lesotho in Zuid-Afrika) tekenen we erover
        if len(r) >= 4: kaart.setdefault(c, []).append(r)
out = {}
for c, rs in kaart.items():
    rs.sort(key=area, reverse=True)
    if c in ('RU', 'FJ', 'NZ'): rs = [[(x+360, y) for x, y in r] if max(x for x, _ in r) < -100 else r for r in rs]
    big = area(rs[0])
    rs = [r for i, r in enumerate(rs) if i == 0 or area(r) > 0.06 and area(r) > big*0.0004]
    enc = []
    for r in rs:
        q = [(round(x*20), round(y*20)) for x, y in r]; f = [q[0][0], q[0][1]]
        for a, b in zip(q, q[1:]):
            if a != b: f += [b[0]-a[0], b[1]-a[1]]
        enc.append(f)
    out[c] = enc
print('landen', len(rows), 'kaart', len(out), 'mist op kaart', [r['c'] for r in rows if r['c'] not in out], 'punten', sum(len(r)//2 for v in out.values() for r in v))
json.dump(rows, open(f'{OUT}/landen.json','w'), ensure_ascii=False, separators=(',',':'))
json.dump(out, open(f'{OUT}/kaart.json','w'), separators=(',',':'))
