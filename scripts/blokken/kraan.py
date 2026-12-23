"""De kraan die echt bouwt (20 december 2026, feedback #45 van een student: "dat de kraan
'effectief' aan het bouwen is").

De vaste kraan (`kraan()` in `maak.py`) blijft voor de widget en voor elk ander scherm. Op de werf
van Blokken staat deze, in stukken die de app samenlegt (`src/components/studies/Kraan.tsx`):

- de mast, achteraan het perceel, onder het gebouw getekend, zo hoog als de app hem afknipt;
- het draaiende deel (giek, contragiek, contragewicht, cabine) per hoek in `HOEKEN`. Het hangt
  boven elk gebouw (`hoogte`), en wat hoger staat, staat altijd vooraan (zie hieronder);
- de kat, de kabel, de haak en een pallet bakstenen, los, zodat de app ze langs de giek schuift
  en laat zakken;
- per gebouw en per werf waar de pallet op het dak landt (`landing`).

Waarom boven op het gebouw tekenen klopt: een blokje (x, y, z) en het blokje (x+t, y+t, z+t)
vallen op dezelfde pixel, en het tweede staat vooraan. Wat hoger staat dan elk blokje van het
gebouw, kan dus nooit achter het gebouw verdwijnen.
"""
import math
import numpy as np
from vox import V, G

KRAAN, KRAAN2 = '#FFD23E', '#C99A13'                                       # dezelfde als in `maak.py`, zodat een thema ze kleurt
MX, MY = 51, 1                                                            # het midden van de mast, op de hoek van vier blokjes
GIEK, TEGEN = 34, 7                                                       # hoever de giek voor en achter de mast reikt
HOEKEN = list(range(45, 181, 3))                                          # 0 is langs +x (rechtsonder), 90 langs +y (linksonder)
RUST, RUST_R = 180, 26                                                    # zoals de vaste kraan: de giek langs de achterkant
LAAG = 70                                                                 # de giek van de vaste kraan
MAST = 150                                                                # zo hoog is de mast hoogstens; de app knipt hem af
PALLET = 4                                                                # een pallet van vier op vier blokjes
DAK = 60                                                                  # zoveel kolommen heeft een dak minstens
VRIJ = 6                                                                  # zoveel blokjes hangt de kat minstens boven de werf


def draai(hoek):
  """Het draaiende deel. Het midden van de mast ligt op de hoek (R, R), de onderkant van de giek op z=4."""
  R = GIEK + 2; v = V(2 * R, 2 * R, 12); z0 = 4
  c, s = math.cos(math.radians(hoek)), math.sin(math.radians(hoek))
  for x in range(2 * R):
    for y in range(2 * R):
      dx, dy = x + .5 - R, y + .5 - R
      u, w = dx * c + dy * s, -dx * s + dy * c
      if -TEGEN <= u <= GIEK and abs(w) < 1.05:
        for z in (z0, z0 + 1): v.p(x, y, z, KRAAN2 if (round(u) % 5 == 0 and z == z0 + 1 and u > 2) else KRAAN)
      if -TEGEN <= u <= -3 and abs(w) < 1.6:                              # het contragewicht, onder de contragiek
        for z in range(z0 - 3, z0): v.p(x, y, z, '#5C667F')
      if .5 <= u <= 3.5 and abs(w) < 1.6:                                 # de cabine, met een raam naar de giek
        for z in range(z0 - 3, z0): v.p(x, y, z, 'win' if (u > 2.5 and z == z0 - 2) else 'white')
  v.box(R - 1, R - 1, z0 + 2, R + 1, R + 1, z0 + 6, KRAAN)               # de top boven de mast
  return v, (R - 1, R - 1, z0)                                            # het blokje dat op (MX-1, MY-1, z) van de giek hoort


def mast():
  """De mast, van de grond tot `MAST`; de app toont er enkel het onderste stuk van."""
  v = V(2, 2, MAST); v.box(0, 0, 0, 2, 2, MAST, KRAAN, KRAAN2); return v, (0, 0, 0)


def kat():
  """Het wagentje onder de giek. Aan zijn blokje achteraan bovenaan: dat komt op (cx-1, cy-1, z0-1)."""
  v = V(2, 2, 2); v.box(0, 0, 0, 2, 2, 2, '#5C667F'); return v, (0, 0, 1)


def kabel():
  """Een lange kabel, aan zijn bovenste blokje; de app knipt er zoveel van af als nodig."""
  v = V(1, 1, MAST); v.box(0, 0, 0, 1, 1, MAST, 'dark'); return v, (0, 0, MAST - 1)


def haak(lagen):
  """Het blok van de haak, en met `lagen` eronder een pallet bakstenen aan een sluiting. Aan de bovenkant
  van de haak, het blokje achteraan: dat komt op (cx-1, cy-1, z). De pallet ligt dan op (cx-2, cy-2)."""
  if not lagen:
    v = V(2, 2, 2); v.box(0, 0, 0, 2, 2, 2, '#5C667F'); return v, (0, 0, 1)
  v = pallet(lagen, lagen + 4)[0]; top = lagen + 3
  v.box(1, 1, lagen + 1, 3, 3, lagen + 2, 'dark'); v.box(1, 1, lagen + 2, 3, 3, top + 1, '#5C667F')
  return v, (1, 1, top)


def pallet(lagen, hoog=None):
  """Een pallet bakstenen die op de werf staat; aan zijn hoek onderaan. Met 0 lagen enkel het hout."""
  v = V(PALLET, PALLET, hoog or 1 + lagen); v.box(0, 0, 0, PALLET, PALLET, 1, 'wood')
  for k in range(lagen):
    for x in range(PALLET):
      for y in range(PALLET): v.p(x, y, 1 + k, 'brick2' if (x + y + k) % 3 == 0 else 'brick')
  return v, (0, 0, 0)


def bovenkant(w):
  """Per kolom het hoogste blokje, of -1."""
  occ = w.a[..., 3] > 0; cols = occ.any(axis=2)
  return np.where(cols, w.Z - 1 - np.argmax(occ[..., ::-1], axis=2), -1)


def hoogte(werven):
  """Waar de giek van dit gebouw hangt: die van de vaste kraan, of hoger als een werf daar tegenaan komt."""
  top = max(int(bovenkant(w).max()) for w in werven)
  return max(LAAG, top + VRIJ + 4)


def zichtbaar(top):
  """Per kolom vanaf welke hoogte niets van de werf er nog voor staat. De app tekent de pallet over het
  gebouw, dus anders zou ze door een toren heen schijnen. Vooraan van (x, y, z) ligt (x+t, y+t, z+t)."""
  X, Y = top.shape; vrij = np.full((X, Y), -10**6)
  for t in range(1, min(X, Y)):
    vrij[:X - t, :Y - t] = np.maximum(vrij[:X - t, :Y - t], top[t:, t:] - t + 1)
  return vrij


def landing(w):
  """Waar de pallet op deze werf landt: [hoek in HOEKEN, afstand tot de mast, z van de onderkant].
  Een plek van vier op vier die vlak genoeg is (de planken van de steiger liggen er een blokje hoger),
  zo hoog mogelijk, en daarbinnen zo dicht mogelijk bij het midden van wat er even hoog ligt."""
  top = bovenkant(w); vrij = zichtbaar(top); best = []
  for i, hoek in enumerate(HOEKEN):
    c, s = math.cos(math.radians(hoek)), math.sin(math.radians(hoek))
    for r in range(6, GIEK - 1):
      cx, cy = round(MX + r * c), round(MY + r * s)
      x0, y0 = cx - PALLET // 2, cy - PALLET // 2
      if x0 < 0 or y0 < 0 or x0 + PALLET > w.X or y0 + PALLET > w.Y: continue
      vlak = top[x0:x0 + PALLET, y0:y0 + PALLET]
      if vlak.min() < G or vlak.max() - vlak.min() > 1: continue
      if vrij[x0:x0 + PALLET, y0:y0 + PALLET].max() > vlak.max() + 1: continue
      best.append((int(vlak.max()), i, r, cx, cy))
  if not best: return [HOEKEN.index(RUST), RUST_R, G]
  # Het dak, niet een kastje erop: de hoogste hoogte waar minstens `DAK` kolommen liggen (een blokje
  # hoger telt mee, dat zijn de planken), en dan het dichtst bij het midden van die kolommen.
  hoogtes = sorted({b[0] for b in best}, reverse=True)
  h = next((q for q in hoogtes if ((top >= q - 1) & (top <= q)).sum() >= DAK), hoogtes[0])
  xs, ys = np.nonzero((top >= h - 1) & (top <= h)); mx, my = xs.mean(), ys.mean()
  op = [b for b in best if b[0] == h]
  _, i, r, _, _ = min(op, key=lambda b: ((b[3] - mx) ** 2 + (b[4] - my) ** 2, -b[1]))
  return [i, r, h + 1]
