"""De avatars per studierichting (december 2026), het DNA, de heftruck, het kristal, kernenergie en kernfusie: `python3 scripts/blokken/richtingen.py`.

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

  def centreer(self):
    """Schuift de tekening zodat ze in het midden staat, op een hele pixel na."""
    vol = [(x, y) for y in range(N) for x in range(N) if self.px[y][x]]
    xs, ys = [x for x, _ in vol], [y for _, y in vol]
    dx = (N - 1 - max(xs) - min(xs)) // 2
    dy = (N - 1 - max(ys) - min(ys)) // 2
    oud = self.px
    self.px = [[None] * N for _ in range(N)]
    for x, y in vol:
      self.zet(x + dx, y + dy, oud[y][x])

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
  # Een hacker in een hoodie (december 2026; het schild met een slot vond niemand iets):
  # in de kap enkel twee groen gloeiende ogen, en voor hem een laptop met groene code.
  d = Doek('#cbebd3')
  d.ascii([
    '....................',
    '.......kkkkkk.......',
    '.....kkBBBBBBkk.....',
    '....kBBBBBBBBBBk....',
    '...kBBBBkkkkBBBBk...',
    '...kBBkkkkkkkkBBk...',
    '..kBBkkkkkkkkkkBBk..',
    '..kBBkkgGkkgGkkBBk..',
    '..kBBkkGgkkGgkkBBk..',
    '..kBBkkkkkkkkkkBBk..',
    '..kBBBkkkkkkkkBBBk..',
    '...kBBBkkkkkkBBBk...',
    '..kBBBBBBkkBBBBBBk..',
    '.kBBBBBBwBBwBBBBBBk.',
    '.kBBBBkkkkkkkkkBBBk.',
    'kBBBBkssssssssskBBBk',
    'kBBBBksgsGgsgssk BBk'.replace(' ', 'B'),
    'kBBBBksGgsgGsgsk BBk'.replace(' ', 'B'),
    'kkkkkkkkkkkkkkkkkkkk',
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
  d.centreer()
  return d

def energie():
  # Een batterij die oplaadt (december 2026; het zonnepaneel was saai): drie groene
  # streepjes van vier, en de bliksem erover.
  d = Doek('#cbebd3')
  d.rect(1, 5, 16, 14, 'k')
  d.rect(2, 6, 15, 13, 'w')
  d.rect(17, 8, 18, 11, 'k')
  for x0 in (3, 6, 9):
    d.rect(x0, 7, x0 + 2, 12, 'g')
  d.rect(12, 7, 14, 12, 'c')
  bolt = [(10, 2), (6, 10), (9, 10), (7, 17), (13, 8), (10, 8), (12, 2)]
  def binnen(x, y):
    inside = False
    for i in range(len(bolt)):
      (x1, y1), (x2, y2) = bolt[i], bolt[(i + 1) % len(bolt)]
      if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
        inside = not inside
    return inside
  d.vorm(binnen, 'y')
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
  # Smeden (december 2026; de trekstaaf was saai): een hamer op een gloeiende staaf op
  # een aambeeld, met vonken.
  d = Doek('#d6dce8')
  d.ascii([
    '....................',
    '.....kkkkk..........',
    '.....kcssk..........',
    '.....kcsskkkkkkkkkk.',
    '.....kcssknnnnnnnnk.',
    '.....kcsskkkkkkkkkk.',
    '.....kcssk..........',
    '.....kkkkk..........',
    '..y.......y.........',
    '...y..y.....y.......',
    '....kkkkkkkkkkk.y...',
    '....kryyyyyyyork....',
    'kkkkkkkkkkkkkkkkkkk.',
    '.kkcccccccccccccccsk',
    '...kkssssssssssssssk',
    '.......kssssssssk...',
    '.......kssssssssk...',
    '......kssssssssssk..',
    '.....kkkkkkkkkkkkkk.',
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
  # Kwantum (december 2026; de zeshoeken waren saai): de ket |psi> van een toestand.
  d = Doek('#cde9f7')
  d.rect(2, 3, 3, 16, 'k')
  for ox in (0, 1):
    d.lijn(14 + ox, 3, 17 + ox, 9, 'k')
    d.lijn(17 + ox, 10, 14 + ox, 16, 'k')
  d.rect(9, 2, 10, 17, 'p')
  for x in (5, 6, 13, 14):
    d.rect(x, 5, x, 10, 'p')
  for x, y in ((6, 11), (7, 11), (7, 12), (8, 12), (12, 11), (13, 11), (11, 12), (12, 12), (8, 13), (11, 13)):
    d.zet(x, y, 'p')
  d.rect(8, 13, 11, 13, 'p')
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

def kristal():
  # Een geslepen diamant met schittering (december 2026; het vorige kristal las als niets).
  d = Doek('#c9d8f5')
  d.ascii([
    '....................',
    '..w.................',
    '.www................',
    '..w...kkkkkkkkk.....',
    '.....kwllwwbllwk..w.',
    '....kwllwwbbllwwk...',
    '...kwwllwbbbllwwlk..',
    '..kkkkkkkkkkkkkkkkk.',
    '..kllbbblllbbbllbbk.',
    '...kllbbllbbblbbk...',
    '....klbbllbbblbk....',
    '.....klbblbbblk.....',
    '......klbblbbk......',
    '.......klbbbk.......',
    '........klbk........',
    '.........kk.....w...',
    '...............www..',
    '................w...',
    '....................',
    '....................',
  ])
  return d


def kernenergie():
  # Het stralingssymbool (december 2026): drie bladen van zestig graden rond een kern.
  d = Doek('#ffe48a')
  def blad(x, y):
    dx, dy = x - 10, y - 10
    r = math.hypot(dx, dy)
    if r < 2.1:
      return True
    if r < 3.0 or r > 9.2:
      return False
    a = math.degrees(math.atan2(dy, dx)) % 360
    return any(abs((a - m + 180) % 360 - 180) < 30 for m in (90, 210, 330))
  d.vorm(blad, 'k', None)
  return d


def fusie():
  # Kernfusie (december 2026): twee kernen van protonen (rood) en neutronen (blauw) die
  # samensmelten tot een gloeiende ster.
  d = Doek('#e7daf6')
  for a in range(8):
    ang = a * math.pi / 4 + math.pi / 8
    for k in (5, 6):
      d.zet(int(10 + k * math.cos(ang)), int(10 + k * math.sin(ang)), 'o')
  d.vorm(lambda x, y: math.hypot(x - 10, y - 10) < 3.9, 'y', 'o')
  d.vorm(lambda x, y: math.hypot(x - 10, y - 10) < 2, 'w', None)
  for x0, y0 in ((1, 1), (12, 12)):
    for i, (dx, dy) in enumerate(((0, 0), (3, 0), (0, 3), (3, 3))):
      d.vorm(lambda x, y, cx=x0 + dx + 1, cy=y0 + dy + 1: math.hypot(x - cx, y - cy) < 1.5, 'r' if i in (0, 3) else 'b', 'k')
  return d


ALLE = dict(architectuur=architectuur, biomedisch=biomedisch, bouwkunde=bouwkunde, chemie=chemie, computer=computer,
            cyber=cyber, humanities=humanities, elektro=elektro, energie=energie, ai=ai, materialen=materialen,
            mobiliteit=mobiliteit, nano=nano, urbanisme=urbanisme, wiskunde=wiskunde, werktuigkunde=werktuigkunde, dna=dna,
            heftruck=heftruck, kristal=kristal, kernenergie=kernenergie, fusie=fusie)

if __name__ == '__main__':
  for naam, teken in ALLE.items():
    teken().bewaar(naam)
  print(len(ALLE), 'avatars in', os.path.join(HERE, 'avatars'))
