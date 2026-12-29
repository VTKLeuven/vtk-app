"""Wandelnetwerk van Leuven uit OpenStreetMap (ODbL). python3 leuven.py <datamap> <uitvoer>"""
import json, math, sys, heapq
D, OUT = sys.argv[1:]
E = json.load(open(f'{D}/leuven.json'))['elements']
X = lambda lon: (lon-4.7005)*111320*math.cos(math.radians(50.879)); Y = lambda lat: (50.879-lat)*110574
nodes = {}; use = {}; ways = []
for e in E:
    t = e.get('tags', {})
    if e['type'] == 'way' and 'highway' in t:
        if t['highway'] == 'service' and t.get('service') in ('driveway','parking_aisle'): continue
        if t.get('indoor') == 'yes' or t.get('foot') == 'no' or t.get('area') == 'yes': continue
        ids = e['nodes']
        for i, p in zip(ids, e['geometry']): nodes[i] = (X(p['lon']), Y(p['lat']))
        ways.append((ids, t['highway']))
        for i in ids: use[i] = use.get(i, 0) + 1
        use[ids[0]] += 1; use[ids[-1]] += 1
edges = []
for ids, h in ways:
    a = 0
    for j in range(1, len(ids)):
        if use[ids[j]] > 1:
            edges.append((ids[a], ids[j], [nodes[k] for k in ids[a:j+1]], h)); a = j
# grootste samenhangende stuk
adj = {}
for n, (a, b, g, h) in enumerate(edges): adj.setdefault(a, []).append(n); adj.setdefault(b, []).append(n)
seen = set(); best = set()
for s in adj:
    if s in seen: continue
    comp = {s}; st = [s]
    while st:
        u = st.pop()
        for n in adj[u]:
            v = edges[n][1] if edges[n][0] == u else edges[n][0]
            if v not in comp: comp.add(v); st.append(v)
    seen |= comp
    if len(comp) > len(best): best = comp
edges = [e for e in edges if e[0] in best and e[0] != e[1]]
# doodlopende stukjes korter dan 60 m weg, dan knopen met graad twee samenvoegen
L = lambda g: sum(math.dist(p, q) for p, q in zip(g, g[1:]))
for _ in range(4):
    deg = {}
    for a, b, g, h in edges: deg[a] = deg.get(a,0)+1; deg[b] = deg.get(b,0)+1
    edges = [e for e in edges if not ((deg[e[0]] == 1 or deg[e[1]] == 1) and L(e[2]) < 60)]
CAFES = [('ElixIr',"'t ElixIr",'fakbar van VTK'),('waai','De Waaiberg',''),('delper','Den Delper',''),('blauwe','De Blauwe Kater',''),('metafoor','Metafoor',''),('commerce','Café Commerce',''),('fiere','De Fiere Margriet',''),('picasso','Dokteur Picasso',''),('optimist','De Optimist',''),('schuit','De Blauwe Schuit',''),('pocket','The New Pocket',''),('stapleton','Thomas Stapleton',''),('libertad','Libertad',''),('politika','Politika Kaffee',''),('stuk','STUKcafé',''),('letteren','Facbar Letteren',''),('reynaert','De Reynaert',''),('gnorgl','Gnorgl',''),('komma','De Komma',''),('downtown','Downtown Jack',''),('belgaleiro','Belgaleiro',''),('docs',"Doc's Bar",''),('lantaarn','De Lantaarn',''),('hoorn','De Hoorn',''),('footloose','The Footloose',''),('maarten','St-Maarten',''),('engel','In den Engel',''),('vetten','In den Vetten Os',''),('boule','In Den Boule',''),('professor','Cocktailbar Professor',''),('giraf','De Giraf',''),('rector','De Rector',''),('malz','Malz',''),('carlisse','Carlisse',''),('kaffaat',"'t Kaffaat",'')]
OSM = {'De Komma':'De Komma Snooker & Pool','De Hoorn':'Grand Café De Hoorn'}
pos = {}
for e in E:
    t = e.get('tags', {})
    if t.get('amenity') and t.get('name'):
        g = [(e['lon'], e['lat'])] if 'lat' in e else [(p['lon'], p['lat']) for p in e['geometry']]
        pos.setdefault(t['name'], (X(sum(p[0] for p in g)/len(g)), Y(sum(p[1] for p in g)/len(g))))
stops = []
def split(pt):
    """Het dichtste punt op een straat (geen trappen of wegels binnen) wordt een knoop."""
    global edges
    bd, bi, bs, bp = 1e9, 0, 0, None
    for n, (a, b, g, h) in enumerate(edges):
        for s in range(len(g)-1):
            (x1,y1),(x2,y2) = g[s], g[s+1]; dx, dy = x2-x1, y2-y1; q = dx*dx+dy*dy
            u = 0 if q == 0 else max(0, min(1, ((pt[0]-x1)*dx+(pt[1]-y1)*dy)/q)); p = (x1+u*dx, y1+u*dy); d = math.dist(p, pt)
            if d < bd: bd, bi, bs, bp = d, n, s, p
    a, b, g, h = edges.pop(bi); k = f's{len(stops)}'
    edges += [(a, k, g[:bs+1]+[bp], h), (k, b, [bp]+g[bs+1:], h)]
    return k, bd
for key, name, extra in CAFES:
    real = name.replace("'t ElixIr", "'t ElixIr"); p = pos.get(OSM.get(name, name))
    if not p: print('niet gevonden', name); continue
    k, d = split(p); stops.append((name, k, p)); 
    if d > 35: print('ver van een straat', name, round(d))
keep = {k for _, k, _ in stops}
changed = True
while changed:
    changed = False; adj = {}
    for n, e in enumerate(edges): adj.setdefault(e[0], []).append(n); adj.setdefault(e[1], []).append(n)
    for v, ns in adj.items():
        if len(ns) == 2 and v not in keep and ns[0] != ns[1]:
            e, f = edges[ns[0]], edges[ns[1]]
            g1 = e[2] if e[1] == v else e[2][::-1]; a = e[0] if e[1] == v else e[1]
            g2 = f[2] if f[0] == v else f[2][::-1]; b = f[1] if f[0] == v else f[0]
            if a == b or a == v or b == v: continue
            for n in sorted(ns, reverse=True): edges.pop(n)
            edges.append((a, b, g1+g2[1:], e[3])); changed = True; break
def dp(pts, tol):
    if len(pts) < 3: return pts
    (x1,y1),(x2,y2) = pts[0], pts[-1]; n = math.hypot(x2-x1,y2-y1); best, bi = 0, 0
    for i in range(1, len(pts)-1):
        x, y = pts[i]; d = math.dist(pts[i], pts[0]) if n == 0 else abs((y2-y1)*x-(x2-x1)*y+x2*y1-y2*x1)/n
        if d > best: best, bi = d, i
    return dp(pts[:bi+1], tol)[:-1]+dp(pts[bi:], tol) if best > tol else [pts[0], pts[-1]]
ids = {}; N = lambda v: ids.setdefault(v, len(ids)); BIG = {'primary','secondary','tertiary','pedestrian'}
eo = []
for a, b, g, h in edges:
    s = [round(v) for p in dp(g, 3) for v in p]
    eo.append([N(a), N(b), round(L(g)), 2 if h in BIG else 1 if h in ('residential','living_street','unclassified') else 0]+s)
river = [[round(v) for p in dp([(X(p['lon']), Y(p['lat'])) for p in e['geometry']], 4) for v in p] for e in E if e.get('tags', {}).get('waterway') == 'river' and e.get('tags', {}).get('tunnel') is None]
json.dump({'e': eo, 's': [[n, ids[k], round(p[0]), round(p[1])] for n, k, p in stops], 'r': river}, open(f'{OUT}/leuven.json','w'), ensure_ascii=False, separators=(',',':'))
print('randen', len(eo), 'knopen', len(ids), 'cafés', len(stops))
