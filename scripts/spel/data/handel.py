import json, csv, sys
D, OUT = sys.argv[1:]
cc = {r['country_code']: r['country_iso2'] for r in csv.DictReader(open(D+'/baci/country_codes_V202601.csv'))}; cc['490'] = 'TW'
ok = {l['c'] for l in json.load(open(OUT+'/landen.json'))}
X, M = {}, {}
for l in open(D+'/handel.txt'):
    p = l.split()
    if p[0] in 'XM': (X if p[0] == 'X' else M).setdefault(p[1], []).append((float(p[3]), cc.get(p[2])))
out = {}
for k in X:
    t = sum(v for v, _ in X[k])
    top = lambda m, n: [[c, round(v/t*100, 1)] for v, c in sorted(m[k], key=lambda q: -q[0]) if c in ok][:n]
    out[k] = {'t': round(t/1e6, 1), 'x': top(X, 12), 'm': top(M, 6)}
json.dump(out, open(OUT+'/handel.json', 'w'), separators=(',', ':'))
