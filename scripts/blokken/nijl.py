"""De Nijl (december 2026): het standbeeld van Fathi, de eigenaar van de beste kebabzaak in Leuven, naast zijn
kebabrol en de gloeiende grill, in een hoek van zwart marmer zoals in de zaak, met zijn naam op een plaatje ervoor.
Gekozen uit twee rondes van zes op https://claude.ai/artifact/TWihQeCVy4Scw9K5kojvia (ronde 2, versie 1). Op 21
december 2026 kreeg hij een nieuw hoofd en lijf: het hoofd van richting A op het lijf van richting C, uit
https://claude.ai/artifact/3grQpPrdZ3jtwjoyoHn8Wc. En Fathi zelf, als bezoeker die over het eiland wandelt.

Het hoofd is een pixeltekening, overgetrokken van foto's van hem op een raster: smal en hoog bovenaan met diepe
inhammen, breed bij de kaken, grote oren, een lange neus met een brede punt, de leesbril op zijn hoofd. Een
voxelhoofd gaf per blokje een lichte en een donkere helft, en dus strepen en maar elf kolommen. Daarom staat het
hoofd op een doek (`_doek`): een wand van blokjes helemaal vooraan (y = Y-1) met om de twee kolommen een trede in z,
zodat elk blokje precies één pixel van het beeld wordt, in zijn eigen kleur. De duimen zijn ook zo getekend. Lijf,
armen, grill en rol zijn gewone blokjes. Fathi staat naast de rol en niet ervoor, zodat je de gloed ziet.

In zijn eigen assen is `r` naar rechts in het beeld (x+1, y-1) en `f` naar de kijker (x+1, y+1). Het naamplaatje
staat recht: schuin of plat op de grond lazen de letters niet.

Elke kleur heeft hier een eigen naam (`nl...`): `C` is gedeeld, en een naam die al bestaat overschrijven zou een
ander gebouw van kleur doen veranderen.
"""
import math
from vox import V, C, G, ground

C.update(nlhuid='#C68B62', nlhuid2='#A8714C', nlhuid3='#CF9670', nlhaar='#2A211D', nlhaar2='#3A2D27', nllip='#7E3A30',
         nltand='#F2EEE4', nloog='#2A1E1A', nlbril='#6B4429', nlbril2='#A06A3E', nllens='#D6ECF7', nlvlees='#C98A4E',
         nlvlees2='#A86A36', nlvlees3='#DDB077', nlrvs='#C9CFD8', nlrvs2='#A9B0BC', nlgloed='#E0452E', nlbroek='#262B38',
         nlschoen='#1B1B1E', nlcreme='#EBDDBF', nlzwart='#1F1F24', nlmarmer='#26272B', nlader='#DADADA', nlplaat='#C9A24A',
         nlplaat2='#A9842F', nlletter='#2A211D', nlbroek2='#3A3F4A', nlruit='#5B6F9E', nlruit2='#D9DEE8')

# De kleuren van het hoofd en de duimen: een letter in de tekening, een naam `nlk...` in `C`.
KLEUR = {'1': '#EEBC94', '2': '#DEA47C', '3': '#CB8E67', '4': '#B57852', '5': '#9A6042', '6': '#7C4A33',
         'A': '#1B1513', 'B': '#2C231F', 'C': '#463A34', 'D': '#6E635C', 'G': '#3B2414', 'L': '#9BB1BC',
         'P': '#6E3328', 'T': '#C5B79C', 'Y': '#E2B53E', 'Z': '#A98227', 'b': '#2A1D18', 'e': '#1E1410',
         'g': '#7A4A26', 'i': '#3E271D', 'k': '#5A4236', 'l': '#CADDE5', 'm': '#B08C74', 'n': '#977360',
         'o': '#3A1A16', 'p': '#A4594A', 'q': '#B66F51', 'r': '#D48A6B', 't': '#ECE3CE', 'w': '#F4FAFC'}
C.update({'nlk' + k: c for k, c in KLEUR.items()})

# Het hoofd van voren, 30 breed (de oren erbij): 1 tot 6 is huid van licht naar donker, A tot D haar, G en g de bril
# met l, L en w het glas, b en k de wenkbrauwen, e en i de ogen, P en p de lippen, o en t, T de mond en de tanden,
# m en n grijze stoppels, r en q de wangen. Het licht komt van links, zoals in de stad.
HOOFD = [
  '.........BBCCCBBB.............',
  '.......GGGGGCCBGGGGG..........',
  '.....gGGwllGGgGGlwLGGg........',
  '....BBCGGGGG1DDGGGGGBB........',
  '...BBC2D1121DD12CCCBBBB.......',
  '...BBB42222222333345BBA.......',
  '...BB4222211122233445BBA......',
  '...BB42211111112234445BBA.....',
  '...BC42211111112234445BA......',
  '...BD42211111112234445CA......',
  '...BD42211111112234445CA......',
  '..BD422233133332334445CA......',
  '..BD422222322233334445C455....',
  '..43422222223333334445C5545...',
  '.4324222kbbb3333bbbk45B5656...',
  '.425422b2222b23b3344b455656...',
  '.32542224444423335555555546...',
  '.32542425eee423335eee556556...',
  '.435425244i44234355i556556....',
  '.345222254443234335556456.....',
  '..4522rr222232343344qq45......',
  '...52rrr222232343344qqq5......',
  '...422222252421153644455......',
  '...422222255321125644455......',
  '...422222625m444n5664455......',
  '...4222225PPPPPPPPP644456.....',
  '...4222252ottttttto464456.....',
  '....4222222oTTTTTo444n56......',
  '....422m2225ppppp5444456......',
  '.....42222223m333344n56.......',
  '......422m423333n34456........',
  '........452m333333456.........',
  '.........45555555356..........',
  '...........6666666............',
]

DUIM = [            # een vuist met de duim omhoog en de trouwring, van voren (de linker; de rechter is gespiegeld)
  '...445...',
  '..42215..',
  '..31125..',
  '..32225..',
  '.5322245.',
  '543222345',
  '432112245',
  '455555556',
  '432222346',
  '4YZ555556',
  '432222346',
  '555555556',
  '.4322345.',
]

def _staaf(v, p0, p1, r, c):
  """Een arm: bollen van straal `r` langs een lijn."""
  n = int(max(abs(p1[i] - p0[i]) for i in range(3)) * 2) + 1
  for i in range(n + 1):
    t = i / n; q = [p0[j] + (p1[j] - p0[j]) * t for j in range(3)]; R = int(r) + 1
    for x in range(int(q[0]) - R, int(q[0]) + R + 1):
      for y in range(int(q[1]) - R, int(q[1]) + R + 1):
        for z in range(int(q[2]) - R, int(q[2]) + R + 1):
          if (x + .5 - q[0]) ** 2 + (y + .5 - q[1]) ** 2 + (z + .5 - q[2]) ** 2 <= r * r: v.p(x, y, z, c)

def _kebab(v, cx, cy, z0, h=24, r0=3.2, r1=5.2):
  """De verticale spit met een rol vlees die bovenaan breder is, op een plaat."""
  v.box(cx - 5, cy - 5, z0, cx + 6, cy + 6, z0 + 1, 'nlrvs2'); v.box(cx - 4, cy - 4, z0 + 1, cx + 5, cy + 5, z0 + 2, 'nlrvs')
  v.box(cx, cy, z0, cx + 1, cy + 1, z0 + h + 9, 'nlrvs'); v.box(cx - 1, cy - 1, z0 + h + 8, cx + 2, cy + 2, z0 + h + 9, 'nlrvs2')
  v.p(cx, cy, z0 + h + 10, 'nlrvs2')
  b = z0 + 4
  for z in range(b, b + h):
    t = (z - b) / (h - 1); r = r0 + (r1 - r0) * t ** .8 + .35 * math.sin(z * 1.7)        # de lagen vlees
    for x in range(cx - 7, cx + 8):
      for y in range(cy - 7, cy + 8):
        d = math.hypot(x - cx, y - cy)
        if d <= r: v.p(x, y, z, 'nlvlees3' if (z + x * 2 + y) % 5 == 0 else ('nlvlees2' if d > r - 1 and (x + y + z) % 3 == 0 else 'nlvlees'))
  v.box(cx - 2, cy - 2, b - 1, cx + 3, cy + 3, b, 'nlrvs2')
  for z in range(b + 3, b + h - 2):                                                       # de kant waar gesneden wordt
    t = (z - b) / (h - 1); r = r0 + (r1 - r0) * t ** .8; x = int(math.floor(cx - r + .5))
    v.p(x, cy + 1, z, 'nlvlees3'); v.p(x + 1, cy + 2, z, 'nlvlees3')

def _scherm(v, x, y, z):
  """Waar blokje (x, y, z) in het beeld staat (linksboven van zijn 2 bij 2), zoals `iso_raw` in `maak.py` tekent."""
  return x - y + v.Y, (x + y) // 2 - z + v.Z

def _doek(v, tekening, sx0, sy0):
  """Zet een pixeltekening met linksboven op schermpixel (sx0, sy0), elke pixel als één blokje op de voorste rij
  (y = Y-1, of wat verder naar achter als ze anders rechts buiten het raster valt). Zo wint ze altijd van wat
  erachter staat, en tekent `iso_raw` elk blokje als één pixel in zijn eigen kleur."""
  Y0 = v.Y - 1
  while sx0 + len(tekening[0]) - 1 + Y0 - v.Y >= v.X: Y0 -= 1
  for i, rij in enumerate(tekening):
    for j, ch in enumerate(rij):
      if ch == '.': continue
      x = sx0 + j + Y0 - v.Y
      z = (x + Y0) // 2 + v.Z - (sy0 + i) + 1
      assert 0 <= x < v.X and 0 <= z < v.Z, (x, z)
      v.p(x, Y0, z, 'nlk' + ch)

def _trui(k, TH):
  """De zwarte trui met de twee brede crème banden; `k` telt van de heupen naar de schouders."""
  t = k / (TH - 1)
  return 'nlcreme' if (.14 <= t < .33 or .55 <= t < .78) else 'nlzwart'

def fathi(v, cx, cy, oz):
  """Fathi links, kort en rond met de duimen omhoog, de grill met de rol rechts van hem."""
  def W(r, f): return cx + r + f, cy - r + f
  def L(x, y): return ((x - cx) - (y - cy)) / 2, ((x - cx) + (y - cy)) / 2
  def vul(z, test, kl):
    for x in range(v.X):
      for y in range(v.Y):
        r, f = L(x, y)
        if test(r, f): v.p(x, y, z, kl(r, f) if callable(kl) else kl)
  def w3(r, f, z): x, y = W(r, f); return (x, y, z)
  # de grill tegen de muur, met gloeiende platen, en de rol ervoor
  kdx, kdf = 10.5, -.5
  kx, ky = (int(q) for q in W(kdx, kdf))
  for z in range(oz, oz + 44):
    vul(z, lambda r, f: abs(r - kdx) <= 4.5 and kdf - 6 <= f <= kdf - 4.5, 'nlrvs')
    if oz + 5 <= z < oz + 37 and (z - oz) % 3 != 0: vul(z, lambda r, f: abs(r - kdx) <= 4 and kdf - 4.5 < f <= kdf - 4, 'nlgloed')
  for z in (oz + 44, oz + 45): vul(z, lambda r, f: abs(r - kdx) <= 5.5 and kdf - 6 <= f <= kdf - 2.5, 'nlrvs2')
  _kebab(v, kx, ky, oz + 2, h=31, r1=5.2)
  # korte benen en schoenen
  r0, RX, LB, TH = -4, 7.0, 8, 17
  for z in range(oz, oz + LB):
    for lr in (-.42 * RX, .42 * RX):
      if z < oz + 2: vul(z, lambda r, f, lr=lr: (r - r0 - lr) ** 2 / 7 + (f - 1) ** 2 / 7 <= 1, 'nlschoen')
      else: vul(z, lambda r, f, lr=lr: (r - r0 - lr) ** 2 + f * f <= 6.5, 'nlbroek2')
  # een rond lijf met een buik naar voren
  rz = oz + LB
  for k in range(TH):
    t = k / (TH - 1)
    rx = RX if t < .78 else RX - (t - .78) / .22 * (RX * .32)
    buik = max(0, 1 - ((t - .32) / .42) ** 2); ry0, ry1 = 4, 3.8 + 3.4 * buik
    vul(rz + k, lambda r, f, rx=rx, ry0=ry0, ry1=ry1: ((r - r0) / rx) ** 2 + (f / (ry1 if f > 0 else ry0)) ** 2 <= 1,
        _trui(k, TH))
  nz = rz + TH
  # de hals, met de kraag van het geruite hemd eronder
  for z in (nz, nz + 1): vul(z, lambda r, f: (r - r0) ** 2 + f * f <= 9, 'nlhuid2')
  for z in range(nz - 2, nz + 2):
    vul(z, lambda r, f: 2.4 <= math.hypot(r - r0, f) <= 3.6 and f > -1.5,
        lambda r, f, z=z: 'nlruit' if (int((r - r0) * 2) + z - nz) % 2 else 'nlruit2')
  # twee armen met de duim omhoog; de vuisten zijn een tekening
  sh = nz - 3
  for s in (-1, 1):
    el = w3(r0 + s * (RX + 1.6), 1.5, sh - 9); hd = w3(r0 + s * (RX + 1.2), 6, sh - 5)
    _staaf(v, w3(r0 + s * (RX - .2), 0, sh), el, 2.4, 'nlzwart'); _staaf(v, el, hd, 2, 'nlzwart')
    hx, hy = _scherm(v, *(int(q) for q in hd))
    tek = DUIM if s < 0 else [rij[::-1] for rij in DUIM]
    _doek(v, tek, hx - len(tek[0]) // 2 + 1, hy - len(tek) + 4)
  # het hoofd: de kin net boven de kraag
  x, y = W(r0 + 2, 2)
  sx, sy = _scherm(v, round(x), round(y), nz + 1)
  _doek(v, HOOFD, sx + 1 - len(HOOFD[0]) // 2, sy - (len(HOOFD) - 1))

ZNIJL = 81                     # de hoogte van het raster: het hoogste blokje, vooraan op het doek van het hoofd

LETTERS = {'F': ['1111', '1000', '1110', '1000', '1000', '1000'], 'A': ['0110', '1001', '1001', '1111', '1001', '1001'],
           'T': ['1111', '0110', '0110', '0110', '0110', '0110'], 'H': ['1001', '1001', '1111', '1001', '1001', '1001'],
           'I': ['11'] * 6}

def nijl():
  v = V(60, 36, ZNIJL); ground(v, 'cobble', 'cobble2')
  cx, cy = 28, 19
  def L(x, y): return ((x - cx) - (y - cy)) / 2, ((x - cx) + (y - cy)) / 2
  # de hoek van zwart marmer met witte aders, zoals de tegels in de zaak; hoog genoeg voor zijn hoofd
  M = 62
  for x in range(3, 58):
    for z in range(G, G + M): v.box(x, 0, z, x + 1, 3, z + 1, 'nlader' if (x + z) % 15 == 0 or ((x - 2 * z) % 37 == 0 and z % 3) else 'nlmarmer')
  for y in range(0, 30):
    for z in range(G, G + M): v.box(0, y, z, 3, y + 1, z + 1, 'nlader' if (y + z) % 13 == 0 or ((2 * y - z) % 31 == 0 and z % 3) else 'nlmarmer')
  v.box(0, 0, G + M, 58, 4, G + M + 1, 'nlrvs'); v.box(0, 0, G + M, 4, 31, G + M + 1, 'nlrvs')
  # een lage sokkel, schuin zoals hij staat
  H = 4
  for x in range(60):
    for y in range(36):
      r, f = L(x, y)
      if -10 <= r <= 13.5 and -6.5 <= f <= 4.5:
        rand = r <= -9.5 or r >= 13 or f <= -6 or f >= 4
        for z in range(G, G + H):
          ader = (int(r * 2) + z) % 9 == 0 and f >= 3.5
          v.p(x, y, z, 'nlrvs' if (rand and z == G + H - 1) or z == G else ('nlader' if ader else 'nlmarmer'))
  # zijn naam op een laag plaatje voor de sokkel
  x0, x1, y0, y1 = 18, 44, 32, 35
  v.box(x0, y0, G, x1, y1, G + 9, 'nlmarmer'); v.box(x0, y0, G + 9, x1, y1, G + 10, 'nlrvs')
  v.box(x0 + 1, y1 - 1, G + 1, x1 - 1, y1, G + 9, 'nlplaat')
  for x in range(x0 + 1, x1 - 1): v.p(x, y1 - 1, G + 1, 'nlplaat2')
  x = x0 + 2
  for ch in 'FATHI':
    for j, row in enumerate(LETTERS[ch]):
      for i, b in enumerate(row):
        if b == '1': v.p(x + i, y1 - 1, G + 7 - j, 'nlletter')
    x += len(LETTERS[ch][0]) + 1
  fathi(v, cx, cy, G + H)
  return v

def wandelaar():
  """Fathi als bezoeker op straat, niet veel groter dan de andere: rond, in de trui met de banden, de bril op zijn
  hoofd, de brede lach, het mes in de ene hand en de duim omhoog met de andere. Hij staat schuin zoals het beeld,
  zodat hij je aankijkt."""
  v = V(8, 8, 15); cx = cy = 4
  def L(x, y): return ((x - cx) - (y - cy)) / 2, ((x - cx) + (y - cy)) / 2
  def W(r, f): return int(cx + r + f), int(cy - r + f)
  def vul(z, test, kl):
    for x in range(v.X):
      for y in range(v.Y):
        r, f = L(x, y)
        if test(r, f): v.p(x, y, z, kl)
  vul(0, lambda r, f: abs(r) <= 1 and -.5 <= f <= .5 and r != 0, 'nlschoen')
  vul(1, lambda r, f: abs(r) <= 1 and abs(f) <= .5, 'nlbroek')
  for k in range(6):                                                                       # een ronde buik
    vul(2 + k, lambda r, f: abs(r) <= (1 if k in (0, 5) else 1.5) and -1 <= f <= (1.5 if 1 <= k <= 3 else 1),
        'nlcreme' if k in (1, 2, 4) else 'nlzwart')
  for k in range(4):                                                                       # het hoofd
    vul(8 + k, lambda r, f: abs(r) <= (1 if k == 0 or f > .5 else 1.5) and -1 <= f <= 1, 'nlhuid')
  for r in (-2, 2): x, y = W(r, 0); v.p(x, y, 10, 'nlhuid')            # grote oren
  def g(i, k, c):
    x, y = W(i, 1); v.p(x, y, 8 + k, c)
  g(-1, 0, 'nllip'); g(0, 0, 'nltand'); g(1, 0, 'nllip'); g(0, 1, 'nlhuid2')               # de brede lach, de neus
  g(-1, 2, 'nloog'); g(1, 2, 'nloog')                                                      # lachende ogen
  vul(12, lambda r, f: abs(r) <= 1.5 and -1 <= f <= .5, 'nlhaar')                         # kort en dicht
  vul(11, lambda r, f: abs(r) <= 1.5 and -1 <= f <= -.5, 'nlhaar')
  for i, c in ((-1, 'nllens'), (0, 'nlbril'), (1, 'nllens')): x, y = W(i, 0); v.p(x, y, 13, c)   # de bril bovenop
  x, y = W(2, 1); v.p(x, y, 4, 'nlhuid')                                                # rechts het mes
  for z in (1, 2, 3): v.p(x, y, z, 'nlrvs')
  x, y = W(-2, 1); v.p(x, y, 5, 'nlhuid'); v.p(x, y, 6, 'nlhuid')                       # links de duim omhoog
  return v
