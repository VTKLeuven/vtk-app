"""De Nijl (december 2026): het standbeeld van Fathi, de eigenaar van de beste kebabzaak in Leuven, die vlees
van de kebabrol snijdt, in kleur voor de grill in een hoek van zwart marmer zoals in de zaak, met zijn naam op een
plaatje ervoor. Gekozen uit twee rondes van zes op https://claude.ai/artifact/TWihQeCVy4Scw9K5kojvia (ronde 2,
versie 1, met de duim omhoog in plaats van de pita). En Fathi zelf, als bezoeker die over het eiland wandelt.

Fathi staat schuin in het raster: zijn voorkant ligt op de diagonaal x+y, zodat elk blokje van zijn gezicht in het
beeld een vol pixel wordt en hij recht naar je kijkt. In zijn eigen assen is `r` naar rechts in het beeld (x+1, y-1)
en `f` naar de kijker (x+1, y+1). Het naamplaatje staat wel recht: schuin of plat op de grond lazen de letters niet.

Elke kleur heeft hier een eigen naam (`nl...`): `C` is gedeeld, en een naam die al bestaat overschrijven zou een
ander gebouw van kleur doen veranderen.
"""
import math
from vox import V, C, G, ground

C.update(nlhuid='#C68B62', nlhuid2='#A8714C', nlhuid3='#CF9670', nlhaar='#2A211D', nlhaar2='#3A2D27', nllip='#7E3A30',
         nltand='#F2EEE4', nloog='#2A1E1A', nlbril='#6B4429', nlbril2='#A06A3E', nllens='#D6ECF7', nlvlees='#C98A4E',
         nlvlees2='#A86A36', nlvlees3='#DDB077', nlrvs='#C9CFD8', nlrvs2='#A9B0BC', nlgloed='#E0452E', nlbroek='#262B38',
         nlschoen='#1B1B1E', nlcreme='#EBDDBF', nlzwart='#1F1F24', nlmarmer='#26272B', nlader='#DADADA', nlplaat='#C9A24A',
         nlplaat2='#A9842F', nlletter='#2A211D')

def _vrij(v, x, y, z): return 0 <= x < v.X and 0 <= y < v.Y and 0 <= z < v.Z and v.a[x, y, z, 3] > 0

def _trui(k):
  """De zwarte trui met de brede crème banden; `k` telt van de heupen naar de schouders, van 0 tot 15."""
  return 'nlcreme' if 4 <= k <= 7 or 11 <= k <= 13 else 'nlzwart'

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

def fathi(v, cx, cy, oz, kdx=9, kdf=1, r1=5.2):
  """Fathi voor zijn grill, met de rol rechts achter hem en het mes aan de kant die je ziet."""
  def W(r, f): return cx + r + f, cy - r + f
  def L(x, y): return ((x - cx) - (y - cy)) / 2, ((x - cx) + (y - cy)) / 2
  def vul(z, test, kl):
    for x in range(cx - 18, cx + 19):
      for y in range(cy - 18, cy + 19):
        r, f = L(x, y)
        if test(r, f): v.p(x, y, z, kl(r, f) if callable(kl) else kl)
  # de grill tegen de muur, met gloeiende platen
  kx, ky = (int(q) for q in W(kdx, kdf))
  for z in range(oz, oz + 36):
    vul(z, lambda r, f: abs(r - kdx) <= 5 and kdf - 6 <= f <= kdf - 4.5, 'nlrvs')
    if oz + 5 <= z < oz + 30 and (z - oz) % 3 != 0: vul(z, lambda r, f: abs(r - kdx) <= 4 and kdf - 4.5 < f <= kdf - 4, 'nlgloed')
  for z in (oz + 36, oz + 37): vul(z, lambda r, f: abs(r - kdx) <= 5.5 and kdf - 6 <= f <= kdf - 2.5, 'nlrvs2')
  _kebab(v, kx, ky, oz, r1=r1)
  # benen en schoenen
  for z in range(oz, oz + 10):
    for lr in (-3, 3):
      if z < oz + 2: vul(z, lambda r, f, lr=lr: (r - lr) ** 2 / 6.5 + (f - .8) ** 2 / 6.5 <= 1, 'nlschoen')
      else: vul(z, lambda r, f, lr=lr: (r - lr) ** 2 + f * f <= 5, 'nlbroek')
  # een rond lijf, met een buik die naar voren komt
  rz = oz + 9
  for k in range(16):
    rx = 7.2 if k < 12 else 7.2 - (k - 11) * .8
    buik = max(0, 1 - ((k - 5.44) / 7.04) ** 2); ry0, ry1 = 3.6, 3.6 + 2.8 * buik
    vul(rz + k, lambda r, f: (r / rx) ** 2 + (f / (ry1 if f > 0 else ry0)) ** 2 <= 1, _trui(k))
  nz = rz + 15
  for z in (nz, nz + 1): vul(z, lambda r, f: r * r + f * f <= 5, 'nlhuid')
  # een groot, rond hoofd
  hz = nz + 2
  WH = [2.6, 3.6, 4.4, 5, 5.3, 5.5, 5.5, 5.5, 5.4, 5.2, 5, 4.7, 4.3, 3.8]
  DH = [2.5, 3, 3.5, 3.5, 4, 4, 4, 4, 4, 4, 4, 4, 3.5, 3.5]
  for k in range(14):
    vul(hz + k, lambda r, f, k=k: abs(r) <= WH[k] and -DH[k] <= f <= 1 and not (abs(r) > WH[k] - 1 and f > 0), 'nlhuid')
  # kort, dicht en donker haar, met een volle kuif en hoge inhammen
  HW = [5.6, 5.9, 6, 6.1, 6.1, 6, 5.6, 4.6]
  for k in range(9, 17):
    def t(r, f, k=k):
      w = HW[k - 9]
      if abs(r) > w or f < -4.6: return False
      if k == 16 and f < -3.5: return False
      if k == 9: return f < -2
      if k == 10: return f < -1.5
      if k == 11: return f < -1.2
      if k == 12: return f < -.8 and not (f > -2 and abs(r) > 4)
      if k == 13: return f < -.5 or (abs(r) <= 2.5 and f <= .5)
      if k == 14: return f <= 1 and (f <= 0 or abs(r) <= 4)
      return f <= 1 and not (f > 0 and abs(r) > w - 1)
    vul(hz + k, t, lambda r, f, k=k: 'nlhaar2' if (int(r * 2) + k * 3 + int(f * 2)) % 5 == 0 else 'nlhaar')
  vul(hz + 15, lambda r, f: abs(r) <= 2.5 and 1 < f <= 1.5, 'nlhaar2')
  # de leesbril, opgeschoven tot boven op zijn hoofd
  def topz(x, y):
    zs = [z for z in range(v.Z) if v.a[x, y, z, 3] > 0]; return max(zs) if zs else None
  bril = {}
  for x in range(cx - 12, cx + 13):
    for y in range(cy - 12, cy + 13):
      r, f = L(x, y)
      if abs(r) <= 5 and -2 <= f <= -.5: bril[(x, y)] = 'nllens' if (0 < abs(r) < 4.5 and abs(r) == int(abs(r)) and f == -1) else 'nlbril'
  bz = max(topz(x, y) for (x, y) in bril if topz(x, y) is not None) + 1
  for (x, y), c in bril.items():
    t0 = topz(x, y)
    if t0 is None: continue
    for z in range(t0 + 1, bz): v.p(x, y, z, 'nlhaar')
    v.p(x, y, bz, c)
  # grote oren
  for k in range(4, 9):
    ver = 6.5 + (.5 if 5 <= k <= 7 else -.5)
    vul(hz + k, lambda r, f, ver=ver: 5 < abs(r) <= ver and -2.5 <= f <= -1, 'nlhuid')
  # het gezicht: de brede lach met de tanden bloot, en lachende ogen
  GZ = {}
  def g(i, k, c): GZ[(i, k)] = c
  for i in range(-3, 4): g(i, 3, 'nltand')
  for i in range(-2, 3): g(i, 2, 'nllip')
  g(-3, 2, 'nlhuid2'); g(3, 2, 'nlhuid2'); g(-4, 3, 'nllip'); g(4, 3, 'nllip'); g(-4, 4, 'nlhuid2'); g(4, 4, 'nlhuid2')
  for i in (-1, 0, 1): g(i, 4, 'nlhuid2')
  g(-1, 5, 'nlhuid2'); g(1, 5, 'nlhuid2')
  for i in (-4, -3, 3, 4): g(i, 5, 'nlhuid3')
  g(-3, 6, 'nlhuid3'); g(3, 6, 'nlhuid3')
  for i in (-3, -2, 2, 3): g(i, 7, 'nloog')
  for i in (-4, -3, -2, 2, 3, 4): g(i, 9, 'nlhaar2')
  for x in range(cx - 12, cx + 13):
    for y in range(cy - 12, cy + 13):
      r, f = L(x, y)
      if f < 0 or r != int(r): continue
      for k in range(13):
        c = GZ.get((int(r), k))
        if c and v.a[x, y, hz + k, 3] > 0: v.p(x, y, hz + k, c)
  for k in (5, 6, 7):                                                                     # een brede neus, een blok naar voren
    for i in ((-1, 0, 1) if k < 7 else (0,)):
      x, y = W(i, 2); v.p(int(x), int(y), hz + k, 'nlhuid2' if (k == 5 and i) else 'nlhuid')
  # rechterarm met het mes tegen de rol, linkerarm met de duim omhoog
  sh = nz - 2
  def w3(r, f, z): x, y = W(r, f); return (x, y, z)
  hzz = min(sh - 4, oz + 25)
  R = 3.2 + (r1 - 3.2) * ((hzz - oz - 4) / 23) ** .8
  hx, hy = kx - int(math.floor(R * .7 + .5)) - 1, ky + int(math.floor(R * .7 + .5)) + 1
  el = w3(8.8, 1, (sh + hzz) // 2 - 3)
  _staaf(v, w3(6.5, 0, sh), el, 2, 'nlcreme'); _staaf(v, el, (hx, hy, hzz), 1.6, 'nlcreme')
  v.box(hx - 1, hy - 1, hzz - 1, hx + 2, hy + 2, hzz + 2, 'nlhuid')
  v.box(hx, hy + 1, hzz + 1, hx + 1, hy + 2, hzz + 4, 'nlzwart')
  v.box(hx, hy + 1, hzz - 10, hx + 1, hy + 2, hzz + 1, 'nlrvs'); v.box(hx + 1, hy + 1, hzz - 9, hx + 2, hy + 2, hzz, 'nlrvs')
  lr = -9
  el = w3(lr, 1, sh - 8); hd = w3(lr, 4.5, sh - 5)
  _staaf(v, w3(-6.5, 0, sh), el, 2, 'nlcreme'); _staaf(v, el, hd, 1.6, 'nlcreme')
  _staaf(v, w3(lr, 5.5, sh - 5), w3(lr, 5.5, sh - 4), 1.6, 'nlhuid')
  _staaf(v, w3(lr, 5.5, sh - 3), w3(lr, 5.5, sh + 1), .9, 'nlhuid')

LETTERS = {'F': ['1111', '1000', '1110', '1000', '1000', '1000'], 'A': ['0110', '1001', '1001', '1111', '1001', '1001'],
           'T': ['1111', '0110', '0110', '0110', '0110', '0110'], 'H': ['1001', '1001', '1111', '1001', '1001', '1001'],
           'I': ['11'] * 6}

def nijl():
  v = V(60, 36, 74); ground(v, 'cobble', 'cobble2')
  cx, cy = 28, 20
  def L(x, y): return ((x - cx) - (y - cy)) / 2, ((x - cx) + (y - cy)) / 2
  # de hoek van zwart marmer met witte aders, zoals de tegels in de zaak
  for x in range(3, 58):
    for z in range(G, G + 46): v.box(x, 0, z, x + 1, 3, z + 1, 'nlader' if (x + z) % 15 == 0 or ((x - 2 * z) % 37 == 0 and z % 3) else 'nlmarmer')
  for y in range(0, 30):
    for z in range(G, G + 46): v.box(0, y, z, 3, y + 1, z + 1, 'nlader' if (y + z) % 13 == 0 or ((2 * y - z) % 31 == 0 and z % 3) else 'nlmarmer')
  v.box(0, 0, G + 46, 58, 4, G + 47, 'nlrvs'); v.box(0, 0, G + 46, 4, 31, G + 47, 'nlrvs')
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
