#!/usr/bin/env python3
"""Het vuurwerk van oudejaarsnacht (28 december 2026): `python3 scripts/blokken/middernacht.py`.

Elke knal is een blad met `BEELDEN` beelden naast en onder elkaar (`assets/blokken/middernacht-*.png`);
de app schuift dat blad achter een venster van een beeld door (`src/components/studies/Middernacht.tsx`).
Zo kost een knal twee views in plaats van tientallen vonken die elk apart bewegen. Hoe groot een beeld
is en hoeveel er zijn, staat ook in `src/blokken/vuurwerk.ts`: verander je het hier, dan ook daar.

De vonken volgen een kleine simulatie (wegschieten, afremmen, vallen) en laten een spoor na. Er is geen
verloop en geen waas: een vonk wordt kleur per kleur donkerder en dooft dan. Enkel de gloed achter een
knal is doorschijnend, in ringen, zoals die rond de slee van de kerstman. De kleuren zijn die van `PIXEL`
in `src/theme/tokens.ts`. Elk blad wordt driemaal vergroot met harde randen (`VERGROOT`).
"""
import math, os, random
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'blokken')
VERGROOT = 3
BREED, HOOG = 64, 78   # een beeld van een knal, in pixels: lager is er plaats om te vallen
MIDDEN = 30            # de hoogte waarop hij openspat
KOLOMMEN, BEELDEN = 7, 28
TEMPO = 14         # beelden per seconde

WIT, GEEL, GOUD, ORANJE, ROOD = '#F4F5F7', '#FFD23F', '#EDBD22', '#C9653C', '#C8372D'
KOPER, STEEN, ROOS, PAARS, BLAUW, WATER = '#C77B3B', '#F0E6CC', '#E79AA8', '#7A5BC7', '#4F7FD0', '#7FB7DA'
GROEN, GRAS, BAKSTEEN, LILA, PERZIK = '#2F9E6B', '#7DB35A', '#A0452F', '#E6DDF5', '#F8D8C4'


def rgb(h):
  return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def zet(im, x, y, kleur, a=255):
  x, y = int(math.floor(x)), int(math.floor(y))
  if 0 <= y < im.shape[0] and 0 <= x < im.shape[1] and a >= im[y, x, 3]:
    im[y, x] = (*rgb(kleur), a)


def gloed(im, cx, cy, kleur, straal, sterkte):
  """Drie ringen in elkaar, met harde randen."""
  h, w = im.shape[:2]
  yy, xx = np.mgrid[0:h, 0:w]
  d = np.hypot(xx + .5 - cx, yy + .5 - cy)
  for deel, a in ((1, .4), (.7, .7), (.42, 1)):
    masker = (d <= straal * deel) & (im[..., 3] < 200)
    im[masker] = (*rgb(kleur), int(sterkte * a))


def knal(naam, vonken, tonen, gloedkleur, spoor=5, rem=2.6, val=16, leven=1.75, knetter=None, zaad=1, bloei=6):
  """`vonken`: lijst van (vx, vy, toonreeks, levensduur). Een toonreeks loopt van heet naar gedoofd."""
  rng = random.Random(zaad)
  blad = np.zeros((HOOG * math.ceil(BEELDEN / KOLOMMEN), BREED * KOLOMMEN, 4), np.uint8)
  mid, top = BREED / 2, MIDDEN
  plaats = lambda vx, vy, t: (mid + vx * (1 - math.exp(-rem * t)) / rem, top + vy * (1 - math.exp(-rem * t)) / rem + val * t * t / 2)
  flikker = [rng.random() for _ in vonken]
  for b in range(BEELDEN):
    im = np.zeros((HOOG, BREED, 4), np.uint8)
    t = (b + .5) / TEMPO
    # De flits: twee beelden een witte ster, daarna enkel nog de gloed, die uitdooft.
    if b < bloei + 5:
      k = 1 - b / (bloei + 5)
      gloed(im, mid, top, gloedkleur, 12 + 17 * min(1, t / .3), int(120 * k))
    if b < 2:
      for r in range(-6 + b * 2, 7 - b * 2):
        zet(im, mid + r, top, WIT); zet(im, mid, top + r, WIT)
      for dx in (-2, -1, 0, 1, 2):
        for dy in (-2, -1, 0, 1, 2):
          if abs(dx) + abs(dy) < 4: zet(im, mid + dx, top + dy, WIT)
    for i, (vx, vy, toon, duur) in enumerate(vonken):
      reeks = tonen[toon]
      einde = leven * duur
      # Eerst het spoor, van oud naar jong, zodat de kop bovenaan ligt.
      for s in range(spoor, -1, -1):
        ts = t - s * .035
        if ts <= 0 or t > einde + s * .02: continue
        oud = min(.999, ts / einde * .8 + s / (spoor + 1) * .45)
        # Naar het einde vallen er gaten in: zo dooft hij zonder verloop.
        if oud > .62 and (i * 7 + b * 3 + s * 5) % 5 < (oud - .62) * 9: continue
        x, y = plaats(vx, vy, ts)
        zet(im, x, y, reeks[int(oud * len(reeks))])
        if s == 0 and t < einde * .42 and (vx, vy) != (0, 0) and flikker[i] > .35:
          zet(im, x + 1, y, reeks[min(len(reeks) - 1, int(oud * len(reeks)) + 1)])
      # Knetteren: vlak voor het doven springt er een sterretje wit uit.
      if knetter and einde * .55 < t < einde * 1.12 and (i * 13 + b * 7) % 11 < 2:
        x, y = plaats(vx, vy, t)
        zet(im, x, y, WIT)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): zet(im, x + dx, y + dy, knetter)
    r, k = divmod(b, KOLOMMEN)
    blad[r * HOOG:(r + 1) * HOOG, k * BREED:(k + 1) * BREED] = im
  bewaar(naam, blad)


def bol(aantal, snel, tonen, zaad, spreiding=.14):
  """Vonken op een bol, van voren gezien: vol aan de rand, en toch overal wat."""
  rng = random.Random(zaad)
  uit = []
  for i in range(aantal):
    z = 1 - 2 * (i + .5) / aantal
    hoek = i * 2.39996
    r = math.sqrt(1 - z * z)
    v = snel * (1 + rng.uniform(-spreiding, spreiding))
    uit.append((v * r * math.cos(hoek), v * z, tonen[i % len(tonen)], rng.uniform(.75, 1)))
  return uit


def ring(aantal, snel, toon, plat=1.0, draai=0.0, duur=1.0):
  uit = []
  for i in range(aantal):
    a = 2 * math.pi * i / aantal
    x, y = math.cos(a) * snel, math.sin(a) * snel * plat
    uit.append((x * math.cos(draai) - y * math.sin(draai), x * math.sin(draai) + y * math.cos(draai), toon, duur * (.9 + .1 * (i % 2))))
  return uit


def bewaar(naam, blad):
  im = Image.fromarray(blad)
  im = im.resize((im.width * VERGROOT, im.height * VERGROOT), 0)
  pad = os.path.join(ROOT, f'middernacht-{naam}.png')
  im.save(pad, optimize=True)
  print(naam, im.size, os.path.getsize(pad))


GOUDEN = [WIT, STEEN, GEEL, GEEL, GOUD, ORANJE, BAKSTEEN]
RODE = [WIT, PERZIK, ROOS, ROOD, ROOD, BAKSTEEN]
BLAUWE = [WIT, LILA, WATER, BLAUW, BLAUW, PAARS]
PAARSE = [WIT, LILA, ROOS, PAARS, PAARS, BLAUW]
GROENE = [WIT, STEEN, GRAS, GRAS, GROEN, GROEN]
WITTE = [WIT, WIT, STEEN, GEEL, GOUD, KOPER]

# ── De knallen ──────────────────────────────────────────────────────────────
# Een pioen: een volle gouden bol met een rood hart.
knal('goud', bol(74, 66, [0], 3) + bol(22, 30, [1], 4), [GOUDEN, RODE], GEEL, spoor=5, zaad=5)
# Een dahlia in roze en rood, met dikke stralen.
knal('rood', bol(46, 70, [0, 0, 1], 7, .06), [RODE, WITTE], ROOS, spoor=8, rem=2.8, zaad=8)
# Een treurwilg: lange gouden slierten die blijven hangen.
knal('wilg', [(vx * 1.0, vy * .8 - 10, t, d) for vx, vy, t, d in bol(40, 58, [0], 11, .2)], [WITTE], GOUD, spoor=16, rem=2.5, val=19, leven=2.0, zaad=12)
# Een ring rond een witte kern.
knal('ring', ring(34, 76, 0, .42, -.35) + bol(26, 34, [1], 14), [PAARSE, WITTE], PAARS, spoor=4, zaad=15)
# Een blauwe bol die op het einde knettert.
knal('blauw', bol(64, 68, [0], 17), [BLAUWE], WATER, spoor=4, knetter=WATER, zaad=18)
# Een palm: een paar dikke groene bladeren.
def palm():
  uit = []
  for i in range(11):
    a = 2 * math.pi * i / 11 + .2
    for k in range(4):
      v = 74 - k * 7
      uit.append((v * math.cos(a + k * .02), v * math.sin(a + k * .02) - 6, 0 if k else 1, 1 - k * .06))
  return uit
knal('groen', palm(), [GROENE, WITTE], GRAS, spoor=9, rem=2.7, val=22, zaad=20)

# ── De cijfers ──────────────────────────────────────────────────────────────
# Voor het aftellen en voor het jaar: vonken die samen een cijfer worden, even blijven staan, en vallen.
# Elke rij is een cijfer, elke kolom een beeld: 0 tot 5 vormt het zich, 6 tot 9 fonkelt het, daarna valt het.
CIJFERS = ['01110 10001 10001 10001 10001 10001 01110', '00100 01100 00100 00100 00100 00100 01110',
           '01110 10001 00001 00110 01000 10000 11111', '11111 00010 00100 00010 00001 10001 01110',
           '00010 00110 01010 10010 11111 00010 00010', '11111 10000 11110 00001 00001 10001 01110',
           '00110 01000 10000 11110 10001 10001 01110', '11111 00001 00010 00100 01000 01000 01000',
           '01110 10001 10001 01110 10001 10001 01110', '01110 10001 10001 01111 00001 00010 01100']
CB, CH, CBEELDEN = 18, 26, 16


def cijfers():
  blad = np.zeros((CH * 10, CB * CBEELDEN, 4), np.uint8)
  for n, vorm in enumerate(CIJFERS):
    rng = random.Random(40 + n)
    punten = [(x, y) for y, rij in enumerate(vorm.split()) for x, aan in enumerate(rij) if aan == '1']
    lot = [(rng.uniform(-1, 1), rng.uniform(-1, 1), rng.random()) for _ in punten]
    for b in range(CBEELDEN):
      im = np.zeros((CH, CB, 4), np.uint8)
      for i, (px, py) in enumerate(punten):
        x, y = 4 + px * 2, 5 + py * 2
        dx, dy, r = lot[i]
        if b < 6:                                                           # uit het midden naar zijn plaats
          k = 1 - (1 - (b + 1) / 6) ** 2
          x, y = 9 + (x - 9) * k + dx * 4 * (1 - k), 12 + (y - 12) * k + dy * 4 * (1 - k)
          kleur = WIT if b > 3 or r > .5 else GEEL
        elif b < 10:
          kleur = WIT if (i * 5 + b * 3) % 7 == 0 else GEEL
        else:                                                               # elk blokje valt op zijn beurt en dooft
          v = (b - 9) / 6
          if r < v * 1.1 - .1: continue
          y += v * v * 7 * (.4 + r); x += dx * v * 1.5
          kleur = [GEEL, GOUD, ORANJE, BAKSTEEN][min(3, int(v * 4))]
        breed = 2 if b >= 4 and b < 14 else 1
        for ex in range(breed):
          for ey in range(breed): zet(im, x + ex, y + ey, kleur)
      blad[n * CH:(n + 1) * CH, b * CB:(b + 1) * CB] = im
  bewaar('cijfers', blad)


cijfers()
