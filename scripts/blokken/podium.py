"""Het podium en de vijftien emblemen van de praesidiumposten (december 2026).

`python3 scripts/blokken/podium.py` schrijft `src/blokken/podium.json`, met:
- de drie blokken (`places`: 1, 2, 3), elk met hun bovenvlak-anker `(cx, cy)`
- de vijftien emblemen (`emblems`), elk met hun voet-anker `(fx, fy)`
- een gedeeld palet (`palette`), in het daglicht zoals de gebouwen in Verzameling.

Elke post staat onder haar DB-slug (`GROUP_SEEDS` in `vtk-website-new`); `groep-5` is
de enige met een streepje.
"""
import json, math, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from PIL import Image
import maak
from vox import V, C

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')

C.update(
  po_navy='#1D2742', po_navy2='#162036', po_geel='#F5C518',
  po_zilver='#C9CED8', po_zilver2='#AEB5C2', po_brons='#C9844A', po_brons2='#B07038',
  po_hout='#9A6B43', po_hout2='#86593A', po_brood='#E2B46B', po_brood2='#CF9C52',
  po_sla='#6DB24A', po_ham='#E58A8A', po_kaas='#F2CC4B',
  po_scherm='#2B3B62', po_code='#7FE0A0', po_bol='#5FA3D9', po_land='#69B05A',
  po_bal='#F7F7F7', po_bal2='#E4E7EE', po_lamp='#FFE27A', po_lamp2='#F2C94C',
  po_rood='#C8372D', po_rood2='#A92C24', po_karton='#C79A5F', po_karton2='#B4864B',
  po_paars='#7E5BA6', po_fluo='#FF7A1F', po_fluo2='#EE6A14',
  po_vgroen='#8FD08A', po_vblauw='#6FA8E0', po_vroze='#F08BB8', po_ster='#FFF3A6',
  po_haai='#3F8496', po_haai2='#356F80', po_buik='#F4F6F7', po_mond='#E79AA0',
  po_fles='#2F5E3E', po_fles2='#244B31', po_fles_licht='#487E59',
  po_folie='#E3BE45', po_folie2='#C9A232', po_etiket='#F3EAD2',
  po_staal='#C6CDD8', po_staal2='#9AA4B4',
  po_wit='#F7F8FA', po_wit2='#DFE3EA', po_vtk='#2E4597', po_ruit='#5D7394',
  po_hoed='#1E2536', po_hoed2='#151A27', po_kwast='#F2C230', po_rol='#F3E9CF',
  po_melk='#FBF8EF', po_glas='#CFE3EE', po_kraag='#8EC5EA', po_kraag2='#74B0DA', po_speen='#E8C590',
  po_feest='#3D57C4', po_feest2='#3249A8', po_feest3='#F7E9B8',
)

FONT = {1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111']}
HOOGTE = {1: 22, 2: 17, 3: 13}
BAND = {1: ('gold', 'po_geel'), 2: ('po_zilver', 'po_zilver2'), 3: ('po_brons', 'po_brons2')}


def kolom(place, N=16):
  h = HOOGTE[place]
  a, b = BAND[place]
  v = V(N, N, h)
  v.box(0, 0, 0, N, N, h, 'cream', 'cream2')
  v.box(0, 0, h - 2, N, N, h, a, b)
  v.box(0, 0, 0, N, N, 1, 'stone2')
  rows = FONT[place]
  z0 = h - 4
  for j, row in enumerate(rows):
    for i, ch in enumerate(row):
      if ch == '1':
        for dx in (0, 1):
          x = 5 + i * 2 + dx
          lift = (x - 5) // 2  # tegen de helling van het zijvlak in, zodat het cijfer rechtop staat
          for dz in (0, 1):
            v.p(x, N - 1, z0 - j * 2 - dz + lift - 1, 'po_navy')
  return v


def vaandel():  # groep-5: de vlag van VTK
  v = V(10, 10, 22)
  v.box(1, 4, 0, 4, 7, 1, 'slate')
  v.box(2, 5, 0, 3, 6, 21, 'po_hout')
  v.box(3, 5, 11, 10, 6, 20, 'po_geel')
  v.box(3, 5, 14, 10, 6, 17, 'po_navy')
  v.p(2, 5, 21, 'gold')
  return v


def panda():  # activiteiten: de knuffelpanda, zittend, met een grote ronde kop, zwarte oren, oogvlekken, armen en benen
  N, H = 24, 32
  v = V(N, N, H)
  S2 = math.sqrt(2)
  mid = (N - 1) / 2

  def lokaal(x, y):
    # rechts op het scherm en naar de kijker toe
    return (x - mid - (y - mid)) / S2, (x - mid + (y - mid)) / S2

  def bol(cr, cf, cz, rr, rf, rz, kleur):
    for x in range(N):
      for y in range(N):
        r, f = lokaal(x, y)
        for z in range(H):
          if ((r - cr) / rr) ** 2 + ((f - cf) / rf) ** 2 + ((z - cz) / rz) ** 2 <= 1:
            c = kleur(r, f, z) if callable(kleur) else kleur
            if c:
              v.p(x, y, z, c)

  zwart = lambda r, f, z: 'po_hoed2' if f < -1.5 else 'po_hoed'
  # Het lijf: wit en peervormig, bovenaan in de schaduw van de kop
  bol(0, 0, 8.0, 4.9, 4.4, 6.6, lambda r, f, z: 'po_wit2' if z > 13.5 else 'po_bal')
  # De benen: zwart, gestrekt naar voren, met een lichte zool
  for sr in (-1, 1):
    bol(sr * 3.0, 3.4, 2.4, 2.4, 3.4, 2.4, 'po_hoed')
  # De armen: zwart, van de schouder langs de zij naar voren
  for sr in (-1, 1):
    bol(sr * 4.6, 1.0, 9.0, 2.2, 2.4, 4.4, zwart)
  # De kop: groot en rond, zoals bij een knuffel
  hz, R = 20.5, 7.4

  def kop(r, f, z):
    dr, df, dz = r, f - 0.4, (z - hz) / 0.9
    d = math.sqrt(dr * dr + df * df + dz * dz) or 1
    u, w, voor = dr / d, dz / d, df / d
    if voor > 0.2:
      for k in (-1, 1):
        # oogvlek: een schuine druppel die naar buiten toe zakt
        a, b = u - k * 0.33, w - 0.52
        p1 = a * 0.94 + b * 0.34 * k
        p2 = -a * 0.34 * k + b * 0.94
        if (p1 / 0.2) ** 2 + (p2 / 0.3) ** 2 <= 1:
          return 'po_hoed'
    return 'po_bal'

  bol(0, 0.4, hz, R, R * 0.95, R * 0.9, kop)
  # De snuit: een wit bolletje vooraan, met een zwarte neus erop
  bol(0, 6.4, hz - 0.6, 2.4, 1.7, 1.8, lambda r, f, z: 'po_hoed' if z > hz - 0.2 and abs(r) < 1.3 else 'po_bal')
  # De oren: zwart, bovenaan opzij en een beetje naar achter
  for sr in (-1, 1):
    bol(sr * 5.2, -0.8, hz + 5.4, 2.4, 1.8, 2.3, zwart)
  return v


def cava():  # bedrijvenrelaties: enkel een cavafles met goudfolie en etiket
  v = V(12, 12, 26)
  cx, cy = 5.5, 5.5
  for x in range(12):
    for y in range(12):
      d = math.hypot(x - cx, y - cy)
      for z in range(0, 25):
        if z < 13:
          r = 3.5
        elif z < 17:
          r = 3.5 - (z - 13) * 0.52
        elif z < 23:
          r = 1.45
        else:
          r = 1.65  # de kurk/kop onder het folie
        if d <= r:
          if z >= 17:
            c = 'po_folie' if (x + z) % 4 else 'po_folie2'
          elif 4 <= z <= 9:
            c = 'po_etiket' if z not in (4, 9) else 'po_folie'
          elif x + y < 8 and z >= 12:
            c = 'po_fles_licht'
          else:
            c = 'po_fles' if (x + y) % 5 else 'po_fles2'
          v.p(x, y, z, c)
  # Klein rood merkje op de voorkant van het etiket
  for x, z in ((4, 7), (5, 7), (6, 7), (5, 6), (6, 6)):
    v.p(x, 8, z, 'po_rood')
  return v


def fluovest():  # communicatie: het fluovestje
  # Geen bies: een grote bleke ster met de bovenste punt in de V-hals, groen
  # linksboven, lichtblauw rechtsboven, roze tussen de onderste punten, oranje opzij.
  vest = [  # van boven (z = 16) naar onder (z = 1), 16 breed; de kleuren lopen tot aan de rand
    '..gggg....bbbb..',
    '..gggg....bbbb..',
    '.ggggg....bbbbb.',
    '.ggggg....bbbbb.',
    'ggggggg..bbbbbbb',
    'ggggggg**bbbbbbb',
    'gggggg****bbbbbb',
    'ggggg******bbbbb',
    '****************',
    'oo************oo',
    'ooo**********ooo',
    'oooo********oooo',
    'oooo***pp***oooo',
    'ooo***pppp***ooo',
    'oo***pppppp***oo',
    'o***pppppppp***o',
  ]
  kleur = {'o': 'po_fluo', '*': 'po_ster', 'g': 'po_vgroen', 'b': 'po_vblauw', 'p': 'po_vroze'}
  # Enkel het vest zelf, één laag dik: geen romp, geen schouders, geen rug.
  v = V(16, 1, 17)
  for r, row in enumerate(vest):
    for u, ch in enumerate(row):
      if ch in kleur:
        c = 'white' if ch == '*' and (u + r) % 5 == 0 else kleur[ch]
        v.p(u, 0, 16 - r, c)
  return v


def blahaj():  # cultuur: de haai van IKEA
  v = V(22, 10, 13)
  for x in range(22):
    t = (x - 12) / 10 if x >= 12 else (x - 12) / 11.5
    r = 3.6 * max(0, 1 - t * t) ** 0.5
    if x < 4:
      r = max(r, 1.1)
    for y in range(10):
      for z in range(13):
        d = ((y - 4.5) / 1.0) ** 2 + ((z - 4.5) / 1.05) ** 2
        if d <= r * r:
          belly = z < 4.5 - r * 0.25 and x > 5
          v.p(x, y, z, 'po_buik' if belly else ('po_haai' if (x + z) % 4 else 'po_haai2'))
  for x in range(10, 16):  # rugvin
    for z in range(8, 8 + max(0, (x - 9) if x < 14 else 16 - x) + 1):
      v.p(x, 4, z, 'po_haai')
      v.p(x, 5, z, 'po_haai')
  for z in range(1, 11):  # staart
    w = abs(z - 5.5)
    if w >= 1.5:
      for x in range(0, 3):
        v.p(x, 4, z, 'po_haai2')
        v.p(x, 5, z, 'po_haai2')
  for y in (0, 9):  # borstvinnen
    for x in range(12, 16):
      v.p(x, y, 2, 'po_haai')
    for x in range(13, 15):
      v.p(x, y, 1, 'po_haai')
  v.p(18, 7, 5, 'dark')
  v.p(18, 2, 5, 'dark')
  for x in range(17, 21):
    v.p(x, 7, 3, 'po_mond')
  for x in (17, 19):
    v.p(x, 7, 2, 'white')
  return v


def boeken():  # cursusdienst: een stapel cursussen
  v = V(14, 10, 16)
  cs = [('po_rood', 'po_rood2'), ('po_navy', 'po_navy2'), ('green', 'green2'), ('po_geel', 'gold')]
  z = 0
  for i, (a, b) in enumerate(cs):
    o = [0, 2, 1, 3][i]
    v.box(o, 0, z, o + 10, 10, z + 3, a, b)
    v.box(o, 9, z + 1, o + 10, 10, z + 2, 'white')
    v.box(o + 9, 0, z + 1, o + 10, 10, z + 2, 'white2')
    z += 3
  v.box(5, 2, 12, 6, 8, 13, 'po_rood')
  return v


def lamp():  # development: een gloeilamp die brandt
  v = V(14, 14, 22)
  for x in range(14):
    for y in range(14):
      for z in range(0, 22):
        d = (x - 6.5) ** 2 + (y - 6.5) ** 2
        if z <= 1:
          ok = d <= 2.3
          c = 'dark'
        elif z <= 6:
          ok = d <= 6.5
          c = 'po_staal' if z % 2 else 'po_staal2'
        elif z <= 9:
          ok = d <= (2.6 + (z - 6) * 0.9) ** 2
          c = 'po_lamp'
        else:
          ok = d + (z - 14) ** 2 * 1.0 <= 28
          c = 'po_lamp'
        if not ok:
          continue
        if c == 'po_lamp':
          if x + y < 10 and z > 14:
            c = 'white'
          elif x + y > 16:
            c = 'po_lamp2'
        v.p(x, y, z, c)
  return v


def kelk():  # fakbar: de kelk van de toog, een bierglas op een voet met schuimkraag, gouden boord en rood etiket
  N, H = 14, 33
  v = V(N, N, H)
  cx = cy = (N - 1) / 2

  def straal(z):
    if z <= 1:
      return (3.9, 3.0)[z]  # de voet, breed en plat
    if z <= 11:
      return 1.6 if z in (6, 7) else 0.9  # de dunne steel met zijn geslepen knop
    if z <= 15:
      return (2.2, 3.3, 4.0, 4.5)[z - 12]  # de ronde onderkant van de kelk
    if z <= 30:
      return 4.6 + 0.8 * (z - 16) / 14  # de kelk wijkt naar boven toe open
    return 4.2  # de kop van het schuim, net boven de rand

  for z in range(0, 32):
    r = straal(z)
    for x in range(N):
      for y in range(N):
        dx, dy = x - cx, y - cy
        d = math.hypot(dx, dy)
        if d > r:
          continue
        voor = (dx + dy) / math.sqrt(2) / max(d, 0.01)  # 1 vooraan, -1 achteraan
        rechts = (dx - dy) / math.sqrt(2) / max(r, 0.01)  # -1 links, 1 rechts op het scherm
        schuim = 'po_bal' if (x * 3 + y + z) % 5 else 'po_bal2'
        if z <= 11:
          c = 'po_kraag2' if rechts > 0.45 else ('po_kraag' if rechts > -0.1 else 'po_glas')
        elif z >= 26:
          # schuim, met de gouden boord rond de rand van het glas
          c = 'po_kwast' if z == 30 and d > r - 1.0 and voor > 0.2 else schuim
        else:
          c = 'po_kaas' if rechts < -0.35 else ('po_folie2' if rechts > 0.55 else 'po_folie')
          # het rode etiket vooraan, met een gouden rand en een witte naam
          if 17 <= z <= 23 and voor > 0.5 and abs(rechts) < 0.62:
            if z in (17, 23) or abs(rechts) >= 0.48:
              c = 'po_kwast'
            elif z == 20 and abs(rechts) < 0.36:
              c = 'po_wit'
            else:
              c = 'po_rood'
          # het sterretje boven het etiket
          if z == 25 and voor > 0.8 and abs(rechts) < 0.12:
            c = 'po_rood'
        v.p(x, y, z, c)
  return v


def wereldbol():  # internationaal
  v = V(14, 14, 22)
  v.box(5, 5, 0, 9, 9, 1, 'po_hout')
  v.box(6, 6, 1, 8, 8, 4, 'po_hout')
  for x in range(14):
    for y in range(14):
      for z in range(4, 18):
        if (x - 6.5) ** 2 + (y - 6.5) ** 2 + (z - 11) ** 2 <= 40:
          land = ((x * 3 + y * 5 + z * 7) % 11) < 4 or (abs(x - y) < 3 and z > 12)
          v.p(x, y, z, 'po_land' if land else 'po_bol')
  v.box(6, 6, 18, 8, 8, 19, 'gold')
  return v


def scherm():  # IT
  v = V(16, 8, 16)
  v.box(5, 2, 0, 11, 6, 1, 'slate')
  v.box(7, 3, 1, 9, 5, 4, 'slate')
  v.box(0, 3, 4, 16, 5, 15, 'slate', 'slate2')
  v.box(1, 4, 5, 15, 5, 14, 'po_scherm')
  for z, (a, b) in zip(range(12, 6, -2), [(2, 8), (3, 11), (3, 7)]):
    for x in range(a, b):
      v.p(x, 4, z, 'po_code')
  v.p(10, 4, 8, 'white')
  return v


def bestelwagen():  # logistiek: de kar, de bestelwagen van VTK
  v = V(24, 10, 17)
  Y = 10
  v.box(0, 0, 2, 19, Y, 16, 'po_wit', 'po_wit2')
  v.box(0, Y - 1, 5, 19, Y, 16, 'po_wit')  # de zijkant effen, zodat het schild erop leest
  v.box(19, 0, 2, 23, Y, 10, 'po_wit', 'po_wit2')
  for z in range(10, 14):
    v.box(19, 0, z, 22 - (z - 10), Y, z + 1, 'po_wit')
  for z in range(8, 12):
    v.box(22 - (z - 9) if z > 9 else 22, 1, z, 23 - (z - 9) if z > 9 else 23, Y - 1, z + 1, 'po_ruit')
  v.box(19, Y - 1, 7, 22, Y, 11, 'po_ruit')
  v.box(0, 0, 4, 23, Y, 5, 'po_hoed')
  v.box(22, 0, 2, 24, Y, 4, 'po_hoed')
  v.p(23, 1, 6, 'po_ster')
  v.p(23, Y - 2, 6, 'po_ster')
  v.p(0, 1, 6, 'po_rood')
  v.p(0, Y - 2, 6, 'po_rood')
  for wx in (3, 17):
    for y in (0, Y - 1):
      v.box(wx, y, 0, wx + 4, y + 1, 3, 'dark')
      v.p(wx + 1, y, 1, 'steel')
      v.p(wx + 2, y, 1, 'steel')
  # Het schild van VTK op de zijkant, zoals op de echte kar: links passer en hamer onder
  # een dwarslijn, rechts de leeuw, en het geheel in een schild dat onderaan smaller wordt.
  f = Y - 1
  schild = [
    '###############',
    '#......#......#',
    '#...#..#.##...#',
    '#..#.#.#####..#',
    '#..###.#.###..#',
    '#.#...##.####.#',
    '#.#...##..###.#',
    '.#.....#.#..#.#',
    '..#....#.....#.',
    '...####.#####..',
  ]
  for r, row in enumerate(schild):
    for i, ch in enumerate(row):
      if ch == '#':
        v.p(2 + i, f, 14 - r, 'po_vtk')
  return v


def baret():  # onderwijs: een afstudeerhoed met een kwast, en een diploma
  v = V(16, 16, 14)
  for x in range(16):
    for y in range(16):
      if (x - 6.5) ** 2 + (y - 6.5) ** 2 <= 3.6 ** 2:
        for z in range(3, 8):
          v.p(x, y, z, 'po_hoed' if (x + y) % 5 else 'po_hoed2')
  v.box(0, 0, 8, 14, 14, 9, 'po_hoed', 'po_hoed2')
  v.p(7, 7, 9, 'po_kwast')
  for i in range(7):
    v.p(7 + i, 7 + i, 9, 'po_kwast')
  for z in range(3, 9):
    v.p(13, 13, z, 'po_kwast')
  v.p(13, 13, 2, 'po_folie')
  v.p(14, 13, 3, 'po_kwast')
  for x in range(4, 15):
    for y in range(13, 16):
      for z in range(0, 3):
        if (y - 14) ** 2 + (z - 1) ** 2 <= 1.6:
          v.p(x, y, z, 'po_rol' if x not in (8, 9) else 'po_rood')
  return v


def papfles():  # onthaal: een papfles
  v = V(10, 10, 22)
  for x in range(10):
    for y in range(10):
      d = (x - 4.5) ** 2 + (y - 4.5) ** 2
      for z in range(0, 21):
        if z < 12 and d <= 3.6 ** 2:
          c = 'po_melk' if z < 9 else 'po_glas'
        elif 12 <= z < 14 and d <= 3.9 ** 2:
          c = 'po_kraag' if (x + y + z) % 4 else 'po_kraag2'
        elif 14 <= z < 20 and d <= (2.0 if z < 16 else 1.5 if z < 18 else 1.0) ** 2:
          c = 'po_speen'
        else:
          continue
        v.p(x, y, z, c)
  for z in (3, 5, 7):
    v.p(3, 9, z, 'po_kraag2')
    v.p(4, 9, z, 'po_kraag2')
  v.p(9, 4, 10, 'white')
  v.p(9, 4, 6, 'white')
  return v


def voetbal():  # sport: een voetbal met twaalf gelijke zwarte vlakken op de hoeken van een twintigvlak
  v = V(14, 14, 14)
  phi = (1 + math.sqrt(5)) / 2
  raw_verts = [
    (0, 1, phi), (0, -1, phi), (0, 1, -phi), (0, -1, -phi),
    (1, phi, 0), (-1, phi, 0), (1, -phi, 0), (-1, -phi, 0),
    (phi, 0, 1), (-phi, 0, 1), (phi, 0, -1), (-phi, 0, -1),
  ]
  # Draai iets zodat er duidelijk vlakken vooraan en bovenaan zichtbaar zijn
  ca, sa = math.cos(0.35), math.sin(0.35)
  verts = []
  for vx, vy, vz in raw_verts:
    rx = vx * ca - vy * sa
    ry = vx * sa + vy * ca
    n = math.sqrt(rx * rx + ry * ry + vz * vz)
    verts.append((rx / n, ry / n, vz / n))
  thresh = math.cos(0.36)  # vaste hoekstraal op de bol -> alle vlekken even groot
  cx, cy, cz = 6.5, 6.5, 6.5
  for x in range(14):
    for y in range(14):
      for z in range(14):
        dx, dy, dz = x - cx, y - cy, z - cz
        r = math.sqrt(dx * dx + dy * dy + dz * dz)
        if 0 < r <= 6.35:
          ux, uy, uz = dx / r, dy / r, dz / r
          spot = any(ux * vx + uy * vy + uz * vz >= thresh for vx, vy, vz in verts)
          v.p(x, y, z, 'po_hoed' if spot else ('po_bal' if (x + y + z) % 5 else 'po_bal2'))
  return v


def broodje():  # theokot: een belegd broodje
  v = V(16, 8, 9)
  v.box(1, 1, 0, 15, 7, 1, 'white2')
  for x in range(16):
    for y in range(8):
      for z in range(1, 9):
        if ((x - 7.5) / 7) ** 2 + ((y - 3.5) / 3) ** 2 <= 1:
          if z <= 2:  # de onderkant, dunner dan de bovenkant
            v.p(x, y, z, 'po_brood2' if z == 1 else 'po_brood')
          elif z == 3:
            v.p(x, y, z, 'po_sla')
          elif z == 4:
            v.p(x, y, z, 'po_kaas' if x % 3 else 'po_ham')
          elif z == 5:
            v.p(x, y, z, 'po_ham')
          elif ((x - 7.5) / 7) ** 2 + ((y - 3.5) / 3) ** 2 <= 1 - (z - 5) * 0.28:
            v.p(x, y, z, 'po_brood2' if (x + y) % 4 == 0 else 'po_brood')
  return v


POSTEN = {
  'groep-5': vaandel,
  'activiteiten': panda,
  'bedrijvenrelaties': cava,
  'communicatie': fluovest,
  'cultuur': blahaj,
  'cursusdienst': boeken,
  'development': lamp,
  'fakbar': kelk,
  'internationaal': wereldbol,
  'it': scherm,
  'logistiek': bestelwagen,
  'onderwijs': baret,
  'onthaal': papfles,
  'sport': voetbal,
  'theokot': broodje,
}


def encode_model(v, anchor):
  """Codeert `v` met zijn anker `(cx, cy)` in pixels vanaf linksboven na het bijsnijden."""
  raw = maak.iso_raw(v)
  rows = np.nonzero((raw >= 0).any(axis=1))[0]
  cols = np.nonzero((raw >= 0).any(axis=0))[0]
  r0, r1 = int(rows[0]), int(rows[-1]) + 1
  c0, c1 = int(cols[0]), int(cols[-1]) + 1
  im = raw[r0:r1, c0:c1]
  ax, ay, az = anchor
  cx = int(round(ax - ay + v.Y - c0 + 1))
  cy = int(round((ax + ay) / 2.0 - az + v.Z - r0 + 1))
  return dict(maak.encode(im), ax=cx, ay=cy)


def preview_png(v):
  im = maak.iso_index(v)
  h, w = im.shape
  rgba = np.zeros((h, w, 4), np.uint8)
  for i, (c, s) in enumerate(maak.KEYS):
    m = im == i
    if m.any():
      rgba[m, :3] = maak.color('gewoon', False, c, s)
      rgba[m, 3] = 255
  return Image.fromarray(rgba).resize((w * 4, h * 4), 0)


if __name__ == '__main__':
  if '--preview' in sys.argv:
    out = sys.argv[sys.argv.index('--preview') + 1]
    os.makedirs(out, exist_ok=True)
    for k, f in POSTEN.items():
      preview_png(f()).save(f'{out}/{k}.png')
    # Ook een voorbeeldpodium van (2, 1, 3) met de gewijzigde emblemen
    cols = {}
    for p, slug in ((2, 'fakbar'), (1, 'activiteiten'), (3, 'communicatie')):
      col = kolom(p)
      em = POSTEN[slug]()
      Z = col.Z + em.Z
      comb = V(max(16, em.X), max(16, em.Y), Z)
      ox = (comb.X - 16) // 2
      oy = (comb.Y - 16) // 2
      comb.a[ox:ox + 16, oy:oy + 16, :col.Z] = col.a
      ex = (comb.X - em.X) // 2
      ey = (comb.Y - em.Y) // 2
      occ = em.a[..., 3] > 0
      comb.a[ex:ex + em.X, ey:ey + em.Y, col.Z:col.Z + em.Z][occ] = em.a[occ]
      cols[p] = preview_png(comb)
    H = max(im.height for im in cols.values())
    W = sum(im.width for im in cols.values()) + 16
    sheet = Image.new('RGBA', (W, H), (245, 247, 250, 255))
    x = 0
    for p in (2, 1, 3):
      sheet.paste(cols[p], (x, H - cols[p].height), cols[p])
      x += cols[p].width + 8
    sheet.save(f'{out}/podium-preview.png')
    print('preview in', out)
  else:
    places = {str(p): encode_model(kolom(p), (8, 8, HOOGTE[p])) for p in (1, 2, 3)}
    emblems = {}
    for slug, fn in POSTEN.items():
      m = fn()
      emblems[slug] = encode_model(m, (m.X / 2.0, m.Y / 2.0, 0))
    palette = ''.join('%02x%02x%02x' % maak.color('gewoon', False, c, s) for c, s in maak.KEYS)
    out = os.path.join(ROOT, 'src', 'blokken', 'podium.json')
    json.dump(dict(palette=palette, places=places, emblems=emblems), open(out, 'w'), separators=(',', ':'))
    print('podium.json', os.path.getsize(out) // 1024, 'kB,', len(maak.KEYS), 'kleuren')
