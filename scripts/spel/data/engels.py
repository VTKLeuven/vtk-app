"""Zet bij elk land in landen.json de Engelse naam (`e`) en, waar die anders is, de hoofdstad (`he`).
Bron: mledoze/countries. Draai dit na landen.py. Gebruik: python3 engels.py <datamap>"""
import json,sys
D=sys.argv[1]; F='src/data/spel/landen.json'
C={k['cca2']:k for k in json.load(open(f'{D}/countries.json'))}
rows=json.load(open(F))
NE={'CD':'DR Congo','CG':'Congo-Brazzaville','CZ':'Czechia','MM':'Myanmar','CI':'Ivory Coast','ST':'São Tomé and Príncipe','MK':'North Macedonia','TR':'Turkey','VA':'Vatican City','PS':'Palestine','TL':'Timor-Leste','CV':'Cape Verde'}
HE={'XK':'Pristina','LK':'Colombo','BO':'Sucre','ZA':'Pretoria','US':'Washington, D.C.','PS':'Ramallah','IL':'Jerusalem'}
# Hier is de hoofdstad in het Engels dezelfde als bij ons, maar anders geschreven in de bron.
ZELFDE={'GQ','SZ','MN','KI','SM','US','MD'}
for r in rows:
    k=C[r['c']]; e=NE.get(r['c'],k['name']['common']).replace('’',"'"); h=HE.get(r['c'],k['capital'][0] if k['capital'] else r['h'])
    r['e']=e
    if h!=r['h'] and r['c'] not in ZELFDE: r['he']=h
    elif 'he' in r: del r['he']
json.dump(rows,open(F,'w'),ensure_ascii=False,separators=(',',':'))
