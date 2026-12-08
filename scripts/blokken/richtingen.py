"""De avatars per studierichting (december 2026), het DNA en de heftruck: `python3 scripts/blokken/richtingen.py`.

Schrijft beeldjes van 20 pixels naar `avatars/`, in de stijl van de andere daar: een
pastel vlak en een eenvoudig voorwerp met een donkere rand. `maak.py` vergroot ze daarna,
zoals alle avatars. Wie er een aanpast, draait eerst dit en dan `maak.py`.
"""
import math, os
from PIL import Image

N = 20
HERE = os.path.dirname(os.path.abspath(__file__))

INK = {
  'k': '#0e1a36', 'w': '#ffffff', 'y': '#ffd23f', 'o': '#f0a32e', 'r': '#d5453a', 'R': '#a8322a',
  'b': '#4d8fcb', 'B': '#2b3b62', 'l': '#8cc6f0', 'p': '#6246a3', 'P': '#9a83d6', 'g': '#46a86b',
  'G': '#2f7a4b', 's': '#4a5468', 'c': '#c7ccd6', 'm': '#f39bb0', 'n': '#8a5a3b', 't': '#e3b98a',
}


class Doek:
  def __init__(self, bg):
    self.px = [[None] * N for _ in range(N)]
    self.bg = bg

  def zet(self, x, y, c):
    if 0 <= x < N and 0 <= y < N:
      self.px[y][x] = c

  def ascii(self, rows):
    assert len(rows) == N, len(rows)
    for y, row in enumerate(rows):
      assert len(row) == N, (y, row, len(row))
      for x, c in enumerate(row):
        if c != '.':
          self.zet(x, y, c)

  def rect(self, x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
      for x in range(x0, x1 + 1):
        self.zet(x, y, c)

  def lijn(self, x0, y0, x1, y1, c):
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    while True:
      self.zet(x0, y0, c)
      if (x0, y0) == (x1, y1):
        break
      e2 = 2 * err
      if e2 >= dy:
        err += dy; x0 += sx
      if e2 <= dx:
        err += dx; y0 += sy

  def vorm(self, binnen, c, rand='k'):
    """Vult wat `binnen(x, y)` zegt (op het midden van de pixel) en zet er een rand rond."""
    vol = {(x, y) for y in range(N) for x in range(N) if binnen(x + .5, y + .5)}
    for x, y in vol:
      self.zet(x, y, c)
    if rand:
      for x, y in vol:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
          q = (x + dx, y + dy)
          if q not in vol and 0 <= q[0] < N and 0 <= q[1] < N:
            self.zet(q[0], q[1], rand)
    return vol

  def bewaar(self, naam):
    im = Image.new('RGB', (N, N), self.bg)
    for y in range(N):
      for x in range(N):
        if self.px[y][x]:
          im.putpixel((x, y), Image.new('RGB', (1, 1), INK[self.px[y][x]]).getpixel((0, 0)))
    im.save(os.path.join(HERE, 'avatars', naam + '.png'))
    return im


def segment(px, py, ax, ay, bx, by):
  vx, vy = bx - ax, by - ay
  t = max(0, min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)))
  return math.hypot(px - ax - t * vx, py - ay - t * vy)


def architectuur():
  d = Doek('#c9d8f5')
  d.ascii([
    '....................',
    '....................',
    '.........kk.........',
    '.......kkwwkk.......',
    '.....kkwwwwwwkk.....',
    '...kkwwwwwwwwwwkk...',
    '..kkkkkkkkkkkkkkkk..',
    '..kwwwwwwwwwwwwwwk..',
    '..kkkkkkkkkkkkkkkk..',
    '...wc..wc..wc..wc...',
    '...wc..wc..wc..wc...',
    '...wc..wc..wc..wc...',
    '...wc..wc..wc..wc...',
    '...wc..wc..wc..wc...',
    '...wc..wc..wc..wc...',
    '..kkkkkkkkkkkkkkkk..',
    '.kwwwwwwwwwwwwwwwwk.',
    '.kkkkkkkkkkkkkkkkkk.',
    '....................',
    '....................',
  ])
  return d


def biomedisch():
  d = Doek('#f5cfc9')
  d.ascii([
    '....................',
    '....................',
    '....................',
    '....................',
    '....RRRR....RRRR....',
    '...RrrrrR..RrrrrR...',
    '..RrwwrrrRRrrrrrrR..',
    '..RrwrrrrrrrrrrrrR..',
    '..RrrrrrrrrrrrrrrR..',
    '..RrrrrrrrrrrrrrrR..',
    '..RrrrrrrrrrrrrrrR..',
    '...RrrrrrrrrrrrrR...',
    '....RrrrrrrrrrrR....',
    '.....RrrrrrrrrR.....',
    '......RrrrrrrR......',
    '.......RrrrrR.......',
    '........RrrR........',
    '.........RR.........',
    '....................',
    '....................',
  ])
  # De hartslag, in het wit over het hart.
  for x in range(0, 6):
    d.zet(x, 11, 'w')
  d.zet(6, 10, 'w'); d.zet(7, 11, 'w'); d.zet(8, 12, 'w')
  for y in range(6, 13):
    d.zet(9, y, 'w')
  for y in range(6, 15):
    d.zet(10, y, 'w')
  for y in range(11, 15):
    d.zet(11, y, 'w')
  for x in range(12, 20):
    d.zet(x, 11, 'w')
  d.zet(14, 10, 'w'); d.zet(15, 10, 'w'); d.zet(14, 11, 'r'); d.zet(15, 11, 'r')
  return d


def bouwkunde():
  d = Doek('#bfe0f2')
  d.ascii([
    '....................',
    '.....kkk............',
    '.....kyk............',
    '.kkkkkkkkkkkkkkkkkk.',
    '.kyykyykyykyykyykyk.',
    '.kkkkkkkkkkkkkkkkkk.',
    '.sss.kyk.bb.....k...',
    '.sss.kyk.bb.....k...',
    '.....kyk........k...',
    '.....kyk........k...',
    '.....kyk.......kkk..',
    '.....kyk...kkkkkkkk.',
    '.....kyk...krrrrrrk.',
    '.....kyk...kkkkkkkk.',
    '.....kyk............',
    '.....kyk............',
    '.....kyk............',
    '...kkkkkkk..........',
    '...ksssssk..........',
    '....................',
  ])
  return d


def chemie():
  d = Doek('#e7daf6')
  d.ascii([
    '....................',
    '....kkkkkkk.........',
    '....kwcccckkkkkkk...',
    '....kwcccck....kk...',
    '....kkkkkkk....kk...',
    '....kwggggk....kk...',
    '....kwgwggk....kk...',
    '....kkkkkkk....kk...',
    '....kwggggk....kk...',
    '....kwggwgk...kkkkk.',
    '....kkkkkkk...klllk.',
    '....kwggggk...klllk.',
    '....kwgwggk...klwlk.',
    '....kkkkkkk...klllk.',
    '....kwggggk...kkkkk.',
    '....kwggggk....ss...',
    '...kkkkkkkkk..ssss..',
    '...ksssssssk........',
    '...kkkkkkkkk........',
    '....................',
  ])
  return d


def computer():
  d = Doek('#d6dce8')
  d.ascii([
    '....................',
    '....................',
    '....................',
    '..kkkkkkkkkkkkkkkk..',
    '..kBBBBBBBBBBBBBBk..',
    '..kBBBBBBBBBBBBBBk..',
    '..kBBBBBBBBBBBBBBk..',
    '..kBBBBBBBBBBBBBBk..',
    '..kBBBBBBBBBBBBBBk..',
    '..kBBBBBBBBBBBBBBk..',
    '..kBBBBBBBBBBBBBBk..',
    '..kBBBBBBBBBBBBBBk..',
    '..kkkkkkkkkkkkkkkk..',
    '.kcccccccccccccccck.',
    'kcccccccssssccccccck',
    'kkkkkkkkkkkkkkkkkkkk',
    '....................',
    '....................',
    '....................',
    '....................',
  ])
  for x, y in ((7, 5), (6, 6), (5, 7), (6, 8), (7, 9), (11, 5), (11, 6), (10, 7), (9, 8), (9, 9), (12, 5), (13, 6), (14, 7), (13, 8), (12, 9)):
    d.zet(x, y, 'y')
  # '/' tussen '<' en '>': iets naar links, en de '>' een plaats op.
  for x, y in ((12, 5), (13, 6), (14, 7), (13, 8), (12, 9)):
    d.zet(x, y, 'B')
  for x, y in ((13, 5), (14, 6), (15, 7), (14, 8), (13, 9)):
    d.zet(x, y, 'y')
  return d


def cyber():
  d = Doek('#cbebd3')
  d.ascii([
    '....................',
    '....................',
    '...kkkkkkkkkkkkkk...',
    '...kBBBBBBBBBBBBk...',
    '...kBBBBccccBBBBk...',
    '...kBBBcBBBBcBBBk...',
    '...kBBBcBBBBcBBBk...',
    '...kBByyyyyyyyBBk...',
    '...kBByyykkyyyBBk...',
    '...kBByyykkyyyBBk...',
    '...kBByyykkyyyBBk...',
    '...kBByyyyyyyyBBk...',
    '....kBBBBBBBBBBk....',
    '....kBBBBBBBBBBk....',
    '.....kBBBBBBBBk.....',
    '......kBBBBBBk......',
    '.......kBBBBk.......',
    '........kkkk........',
    '....................',
    '....................',
  ])
  return d


def humanities():
  d = Doek('#ffe9a8')
  d.ascii([
    '....................',
    '....................',
    '................p...',
    '..............b.....',
    '.............y...b..',
    '.kkkkkkkk..kkkkkkkk.',
    '.kwwwwwwwkkwwwwwwwk.',
    '.kwcccccwkkwwbwwpwk.',
    '.kwwwwwwwkkwwwwwwwk.',
    '.kwccccwwkkwbwwywwk.',
    '.kwwwwwwwkkwwwwwbwk.',
    '.kwcccccwkkwwpwwwwk.',
    '.kwwwwwwwkkwwwwwwwk.',
    '.kwccccwwkkwywwbwwk.',
    '.kwwwwwwwkkwwwwwwwk.',
    '.kkkkkkkkkkkkkkkkkk.',
    '..nnnnnnnkknnnnnnn..',
    '....................',
    '....................',
    '....................',
  ])
  return d


def elektro():
  d = Doek('#c9d8f5')
  pts = [(12, 1), (6, 10), (10, 10), (7, 18), (15, 8), (11, 8), (14, 1)]
  def binnen(x, y):
    # Een veelhoek: oneven aantal snijpunten.
    inside = False
    for i in range(len(pts)):
      (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % len(pts)]
      if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
        inside = not inside
    return inside
  d.vorm(binnen, 'y')
  return d


def energie():
  d = Doek('#ffe48a')
  d.vorm(lambda x, y: math.hypot(x - 5, y - 5) < 2.7, 'o', None)
  for a in range(8):
    ang = a * math.pi / 4
    d.zet(round(5 + 4.2 * math.cos(ang) - .5), round(5 + 4.2 * math.sin(ang) - .5), 'o')
  d.ascii([
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '.....kkkkkkkkkkkkkk.',
    '.....kbbblbbbblbbbk.',
    '.....kblbbbblbbbbbk.',
    '.....kllllllllllllk.',
    '.....kbbbblbbbblbbk.',
    '.....kbblbbbblbbbbk.',
    '.....kkkkkkkkkkkkkk.',
    '...........ss.......',
    '...........ss.......',
    '...........ss.......',
    '.........ssssss.....',
    '....................',
    '....................',
  ])
  return d


def ai():
  d = Doek('#e7daf6')
  lagen = [(4, (6, 14)), (10, (3, 10, 17)), (16, (6, 14))]
  for (xa, ya), (xb, yb) in zip(lagen, lagen[1:]):
    for y1 in ya:
      for y2 in yb:
        d.lijn(xa, y1, xb, y2, 'P')
  for x, ys in lagen:
    for y in ys:
      d.rect(x - 1, y - 1, x + 1, y + 1, 'k')
      d.zet(x, y, 'y')
  return d


def materialen():
  d = Doek('#d6dce8')
  d.ascii([
    '....................',
    '....................',
    '....................',
    '..kkkkkk....kkkkkk..',
    '..kwwwwk....kwwwwk..',
    '..kcccckkkkkkcccck..',
    '..kcccwwwwwwwwccck..',
    '..kcccccccccccccck..',
    '..kcccssssssssccck..',
    '..kcccckkkkkkcccck..',
    '..kssssk....kssssk..',
    '..kkkkkk....kkkkkk..',
    '....................',
    '....................',
    '..r..............r..',
    '.rr..............rr.',
    'rrrrrr........rrrrrr',
    '.rr..............rr.',
    '..r..............r..',
    '....................',
  ])
  return d


def mobiliteit():
  # Een vrachtwagen met oplegger van opzij: een gele container met ribben, een rode cabine
  # met een raam, en kleine wielen zodat hij niet op een speelgoedauto lijkt.
  d = Doek('#d6e6c8')
  d.ascii([
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    'kkkkkkkkkkkkk.......',
    'kyoyyoyyoyyok.......',
    'kyoyyoyyoyyokkkkk...',
    'kyoyyoyyoyyoklllkk..',
    'kyoyyoyyoyyoklllwk..',
    'kyoyyoyyoyyokrrrrrk.',
    'kyoyyoyyoyyokrrrrrk.',
    'kkkkkkkkkkkkkrrrRrk.',
    '.kssssssssssskkkkkk.',
    '..kcck.kcck....kcck.',
    '..kcck.kcck....kcck.',
    '...kk...kk......kk..',
    '....................',
    '....................',
    '....................',
  ])
  return d


def nano():
  d = Doek('#cde9f7')
  r, w = 4, 2 * 4 * math.cos(math.pi / 6)
  midden = [(10 - w / 2, 6), (10 + w / 2, 6), (10, 12.2)]
  hoeken = set()
  for cx, cy in midden:
    pts = [(cx + r * math.cos(math.pi / 2 + k * math.pi / 3), cy - r * math.sin(math.pi / 2 + k * math.pi / 3)) for k in range(6)]
    pts = [(round(x), round(y)) for x, y in pts]
    for i in range(6):
      d.lijn(*pts[i], *pts[(i + 1) % 6], 's')
    hoeken.update(pts)
  for x, y in hoeken:
    d.rect(x, y, x, y, 'p')
    d.zet(x + 1, y, 'p') if (x + 1, y) not in hoeken else None
  return d


def urbanisme():
  d = Doek('#cbebd3')
  d.ascii([
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '..kkkkkkkkkkkkkkkk..',
    '..kgggwwwwwwwwlllk..',
    '..kgggwwwwwwwlllwk..',
    '..kgggwwwwwwlllwwk..',
    '..kyyyyyyyyyllyyyk..',
    '..kwwwwwwwwllwwwwk..',
    '..kwwwwwwwllwwgggk..',
    '..kwwwwwwllwwwgggk..',
    '..kwwwwwllwwwwgggk..',
    '..kkkkkkkkkkkkkkkk..',
    '....................',
    '....................',
    '....................',
  ])
  d.vorm(lambda x, y: math.hypot(x - 9, y - 5) < 3 or (5 < y < 11 and abs(x - 9) < (11 - y) * .5), 'r')
  d.zet(8, 4, 'w'); d.zet(9, 4, 'w'); d.zet(8, 5, 'w'); d.zet(9, 5, 'w')
  return d


def wiskunde():
  d = Doek('#ffe9a8')
  for y in range(2, 17):
    d.zet(4, y, 'k')
  for x in range(3, 18):
    d.zet(x, 16, 'k')
  d.zet(3, 3, 'k'); d.zet(5, 3, 'k'); d.zet(16, 15, 'k'); d.zet(16, 17, 'k')
  vorige = None
  for x in range(5, 18):
    y = round(13 - (x - 11) ** 2 * 0.27)
    if vorige:
      d.lijn(vorige[0], vorige[1], x, y, 'b')
    vorige = (x, y)
  # Het minimum, als stip op de curve: optimaliseren.
  d.rect(10, 12, 12, 14, 'k')
  d.zet(11, 13, 'r')
  return d


def werktuigkunde():
  d = Doek('#ffd9c2')
  def binnen(x, y):
    steel = segment(x, y, 4.5, 15.5, 11, 9) < 1.9
    kop = math.hypot(x - 13.2, y - 6.8) < 4.2
    # De bek: een gleuf schuin naar rechtsboven.
    u, v = (x - 13.2), (y - 6.8)
    a, b = (u + (-v)) / math.sqrt(2), (u - (-v)) / math.sqrt(2)
    bek = a > -0.5 and abs(b) < 1.6
    staart = math.hypot(x - 4.5, y - 15.5) < 2.4
    return (steel or kop or staart) and not bek
  d.vorm(binnen, 'c')
  d.vorm(lambda x, y: math.hypot(x - 4.5, y - 15.5) < 1, 's', None)
  for i in range(4):
    d.zet(7 + i, 11 - i, 'w')
  return d


def dna():
  d = Doek('#c9d8f5')
  for y in range(1, 19):
    fase = (y - 1) / 17 * 2 * math.pi * 1.25
    a = 10 + 4.5 * math.sin(fase)
    b = 10 - 4.5 * math.sin(fase)
    voor = math.cos(fase) > 0
    if y % 2 == 0 and abs(a - b) > 2:
      lo, hi = sorted((round(a - .5), round(b - .5)))
      for x in range(lo + 1, hi):
        d.zet(x, y, 'y' if x < (lo + hi) / 2 else 'g')
    for x, c, boven in ((a, 'b', voor), (b, 'r', not voor)):
      if not boven:
        d.zet(round(x - .5), y, c)
    for x, c, boven in ((a, 'b', voor), (b, 'r', not voor)):
      if boven:
        d.zet(round(x - .5), y, c)
        d.zet(round(x - .5) + 1, y, c)
  return d


def heftruck():
  # Van opzij, met een krat op de vorken en een zwaailicht op het dak.
  d = Doek('#c9d8f5')
  d.ascii([
    '....................',
    '......oo....kkk.....',
    '..kkkkkkkkk.ksk.....',
    '..kBBBBBBBk.ksk.....',
    '..kkkkkkkkk.ksk.....',
    '...k.....k..ksk.....',
    '...k.....k..ksk.....',
    '...k.....k..kskkkkk.',
    '...kss...k..ksktttk.',
    '.kkkkkkkkkk.ksknnnk.',
    '.ksyyyyyyyk.ksktttk.',
    '.ksyyyyyyyk.kskkkkk.',
    '.ksyyyyyyykkkskkkkk.',
    '.ksyyyyyyyyyksk.....',
    '.kkkkkkkkkkkkkk.....',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
  ])
  for cx in (4.5, 10.5):
    d.vorm(lambda x, y, cx=cx: math.hypot(x - cx, y - 15.5) < 1.9, 's')
    d.vorm(lambda x, y, cx=cx: math.hypot(x - cx, y - 15.5) < .8, 'c', None)
  return d

ALLE = dict(architectuur=architectuur, biomedisch=biomedisch, bouwkunde=bouwkunde, chemie=chemie, computer=computer,
            cyber=cyber, humanities=humanities, elektro=elektro, energie=energie, ai=ai, materialen=materialen,
            mobiliteit=mobiliteit, nano=nano, urbanisme=urbanisme, wiskunde=wiskunde, werktuigkunde=werktuigkunde, dna=dna,
            heftruck=heftruck)

if __name__ == '__main__':
  for naam, teken in ALLE.items():
    teken().bewaar(naam)
  print(len(ALLE), 'avatars in', os.path.join(HERE, 'avatars'))
