"""Een werf die niet af raakte, als ruïne (december 2026). `maak.py` tekent er twee per gebouw.

Een gebouw dat niet af is, maak je nooit meer af: je stopte vroeger, of de app liet drie uur
niets van zich horen. Op het eiland stond het dan eeuwig in de steigers; nu stort het in. Wie
wil, laat het voor tien bakstenen ruimen (`STUDY_RUIN_CLEAR_PRICE`).

Geen tekening per gebouw maar een regel, op het model zelf:
- het gebouw tot op de hoogte van de werf (`werf` in `maak.py`);
- de buitenmuren breken in trappen af, het midden zakt in;
- wat viel, ligt als puin binnenin en vooraan op straat, in brokken van drie bij drie in
  de kleuren van dat gebouw met stofgrijs erdoor, zodat je nog ziet wat het werd;
- twee balken van de steiger op het puin, een paal die nog tegen de muur leunt, onkruid;
- en geen licht meer: ramen en glas zijn donker, ook 's nachts.

Elke ruïne is altijd dezelfde: het toeval komt uit een zaadje met de naam van het gebouw.
De schets met de andere vormen (puinhoop, afgezet) staat op
https://claude.ai/artifact/NF5anWVJfR1dfHTmPyCNWP.
"""
import math
import numpy as np
from vox import V, G, rgb

# De twee hoogtes van een ruïne: van een werf die nog laag stond en van een die bijna af was.
# `ruinStages` in `sprites.json`; de app kiest de dichtste (`ruinSprite` in `sprites.ts`).
RUINE_STAGES = (.35, .75)

STEIGER, STEIGER2 = '#C98F3E', '#E0A957'                                   # de kleuren van `werf`
STOF = ['#9B9285', '#877E72', '#B2AA9C']
ROET = '#5C5F69'
ONKRUID = ['#6FA44E', '#4E8F4A', '#87A33D']
DONKER = '#2E3446'                                                         # een raam waar niemand meer achter zit
# Bladeren, ook die van `bol` en van de Oude Markt: een boom staat naast het gebouw en stort niet mee in.
BLAD = ['leaf', 'leaf2', '#9DB84A', '#87A33D', '#D98B2B', '#C4741D', '#4F8E49', '#3F7A3C']

def _ruis(X, Y, r, cel):
  """Zachte ruis tussen 0 en 1, met een rooster van `cel` blokjes."""
  g = r.random((X // cel + 2, Y // cel + 2))
  xs, ys = np.arange(X) / cel, np.arange(Y) / cel
  x0, y0 = xs.astype(int), ys.astype(int)
  fx, fy = xs - x0, ys - y0
  fx, fy = (fx * fx * (3 - 2 * fx))[:, None], (fy * fy * (3 - 2 * fy))[None, :]
  a, b = g[x0][:, y0], g[x0 + 1][:, y0]
  c, d = g[x0][:, y0 + 1], g[x0 + 1][:, y0 + 1]
  return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy

def _hash(a, b, c):
  v = math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453
  return v - math.floor(v)

def _zet(w, x, y, z, c):
  if 0 <= x < w.X and 0 <= y < w.Y and 0 <= z < w.Z: w.a[x, y, z] = (*c, 255)

def _top(w, x, y):
  zs = np.nonzero(w.a[x, y, :, 3] > 0)[0]
  return int(zs.max()) + 1 if len(zs) else G

def _hoop(w, cx, cy, rx, ry, h, kleuren, kans, r):
  """Een hoop puin: een kegel met een ruwe rand, in brokken van drie bij drie."""
  for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
      if not (0 <= x < w.X and 0 <= y < w.Y): continue
      d = math.hypot((x - cx) / rx, (y - cy) / ry)
      if d > 1: continue
      n = int(round(h * (1 - d ** 1.6) + r.normal(0, .5)))
      if n <= 0: continue
      z0 = G
      while z0 < w.Z and w.a[x, y, z0, 3] > 0: z0 += 1
      for z in range(z0, min(w.Z, z0 + n)):
        k = _hash(x // 3 + (z % 2), y // 3, z // 2)
        _zet(w, x, y, z, kleuren[min(len(kleuren) - 1, int(np.searchsorted(kans, k)))])

def _balk(w, p0, p1, c):
  n = int(max(abs(p1[i] - p0[i]) for i in range(3))) + 1
  for i in range(n + 1):
    t = i / n
    _zet(w, *(int(round(p0[k] + (p1[k] - p0[k]) * t)) for k in range(3)), rgb(c))

def ruine(v, q, naam, licht):
  """Het gebouw `v` (op zijn perceel, `pad` in `maak.py`) als ruïne van een werf op hoogte `q`.
  `licht`: de kleuren die 's nachts branden (`LIT` in `maak.py`); die worden donker."""
  r = np.random.default_rng(101 + sum(map(ord, naam)))
  X, Y, Z = v.X, v.Y, v.Z
  cut = max(G + 1, int((Z - G) * q) + G)
  w = V(X, Y, Z); w.a[:, :, :cut] = v.a[:, :, :cut]
  blad = np.zeros((X, Y, Z), bool)
  for c in BLAD: blad |= np.all(v.a[..., :3] == np.array(rgb(c), np.uint8), axis=-1) & (v.a[..., 3] > 0)
  boom = blad.any(axis=2)                                                   # de kolom van een boom, met zijn stam eronder
  staat = v.a[:, :, G:cut, 3].any(axis=2) & ~boom                           # waar het gebouw staat
  if not staat.any(): return w                                              # enkel bomen: daar valt niets
  # De rand van het grondvlak (twee blokjes diep): daar blijven muren staan.
  binnen = staat.copy()
  for _ in range(2):
    rand = np.pad(binnen, 1); vorige = binnen.copy()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
      vorige &= rand[1 + dx:X + 1 + dx, 1 + dy:Y + 1 + dy]
    binnen = vorige
  muur = staat & ~binnen
  N, n2 = _ruis(X, Y, r, 6), _ruis(X, Y, r, 2)
  H = cut - G
  blijft = np.where(muur, .35 + .65 * N ** 1.3 + .12 * (n2 - .5), .08 + .1 * n2)
  # In trappen: per stuk van vier blokjes even hoog, af en toe een blokje meer.
  trap = max(2, H // 5)
  grof = blijft[::4, ::4].repeat(4, 0).repeat(4, 1)[:X, :Y]
  blijft = np.where(muur, grof, blijft)
  tot = G + np.clip(np.round(H * blijft / trap) * trap + (r.random((X, Y)) < .12), 1, H).astype(int)

  weg = {}
  for x, y in zip(*np.nonzero(staat)):
    for z in range(tot[x, y], cut):
      if w.a[x, y, z, 3]:
        c = tuple(int(t) for t in w.a[x, y, z, :3]); weg[c] = weg.get(c, 0) + 1
        w.a[x, y, z] = 0
  # Wat roet aan de breuk.
  for x, y in zip(*np.nonzero(staat)):
    t = tot[x, y]
    for z in range(max(G, t - 4), t):
      if w.a[x, y, z, 3] and r.random() < .04 + .07 * (z - t + 4): w.a[x, y, z, :3] = rgb(ROET)

  # Het puin: de vier kleuren waar het meeste van viel, met evenveel stof als die samen.
  veel = sorted(weg.items(), key=lambda kv: -kv[1])[:4] or [(rgb(STOF[0]), 1)]
  stof = max(1, sum(n for _, n in veel) // 4)
  delen = veel + [(rgb(c), stof) for c in STOF]
  som = sum(n for _, n in delen)
  kans, kleuren = np.cumsum([n / som for _, n in delen]), [c for c, _ in delen]
  xs, ys = np.nonzero(staat)
  x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
  maat = .6 + .4 * min(1.0, (sum(weg.values()) / 2500) ** .5)
  hoog = max(2, int(H * .28 * maat))
  _hoop(w, (x0 + x1) / 2, (y0 + y1) / 2, max(6, (x1 - x0) / 2.1), max(4, (y1 - y0) / 2), hoog, kleuren, kans, r)
  # En wat over de voorste muren (naar de kijker toe: `x` en `y` groot) op straat viel.
  for cx, cy, rx, h in (((x0 + x1) / 2 + r.uniform(-6, 6), y1 + 2, 7 * maat, hoog * .6),
                        (x1 + 2, (y0 + y1) / 2 + r.uniform(-4, 4), 6 * maat, hoog * .55),
                        (x0 + (x1 - x0) * .25, y1 + 1, 5, hoog * .45)):
    _hoop(w, cx, cy, rx, rx * .8, max(2, h), kleuren, kans, r)
  for _ in range(26):                                                       # losse brokken
    x, y = int(r.uniform(x0 - 4, x1 + 5)), int(r.uniform(y0 - 2, y1 + 4))
    if 0 <= x < X and 0 <= y < Y and not w.a[x, y, G, 3]:
      _zet(w, x, y, G, kleuren[int(np.searchsorted(kans, r.random()))])

  if H > 6:                                                                 # de steiger
    for k in range(2):
      ax, ay = int(r.uniform(x0, x1)), int(r.uniform(y0 + (y1 - y0) * .4, y1 + 2))
      hoek, lengte = r.uniform(-.6, .6) + (0 if k else 1.4), r.uniform(10, 16)
      bx, by = int(ax + math.cos(hoek) * lengte), int(ay + math.sin(hoek) * lengte * .5)
      ax, bx = (min(X - 1, max(0, t)) for t in (ax, bx))
      ay, by = (min(Y - 1, max(0, t)) for t in (ay, by))
      _balk(w, (ax, ay, _top(w, ax, ay)), (bx, by, _top(w, bx, by)), STEIGER2 if k else STEIGER)
    px, py = int(x0 + (x1 - x0) * .7), min(Y - 1, y1 + 3)
    _balk(w, (px, py, G), (px - 3, y1 - 1, G + min(H - 2, 14)), STEIGER)
  for _ in range(22):                                                       # het staat er al even
    x, y = int(r.uniform(x0 - 3, x1 + 4)), int(r.uniform(y0 - 2, y1 + 4))
    if 0 <= x < X and 0 <= y < Y:
      z = _top(w, x, y)
      if z < Z and r.random() < .7: _zet(w, x, y, z, rgb(ONKRUID[r.integers(3)]))

  for c in licht:                                                           # niemand thuis
    m = np.all(w.a[..., :3] == np.array(c, np.uint8), axis=-1) & (w.a[..., 3] > 0)
    w.a[m, :3] = rgb(DONKER)
  return w
