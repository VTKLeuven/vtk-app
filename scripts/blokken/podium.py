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


def panda():  # activiteiten: de knuffelpanda, zittend, met zwarte oren, ogen, armen en benen
  N = 18
  v = V(N, N, 26)
  S2 = math.sqrt(2)

  def bol(cx, cy, cz, rx, ry, rz, kleur):
    for x in range(N):
      for y in range(N):
        for z in range(26):
          if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1:
            c = kleur(x, y, z) if callable(kleur) else kleur
            if c:
              v.p(x, y, z, c)

  zacht = lambda a, b: lambda x, y, z: a if (x * 2 + y + z) % 5 else b
  wit = zacht('po_bal', 'po_bal2')
  zwart = zacht('po_hoed', 'po_hoed2')
  # Buik en rug, wit, met zwarte schouders achteraan
  bol(8, 8, 7, 5.6, 5.6, 6.6, lambda x, y, z: ('po_hoed' if (x + y) < 13 and z > 7 else wit(x, y, z)))
  # Benen: zwart, naar voren gestoken
  for ox, oy in ((13.2, 7.0), (7.0, 13.2)):
    bol(ox, oy, 2.4, 2.6, 2.6, 2.4, zwart)
  # Armen: zwart, langs de zij naar voren
  for ox, oy in ((12.6, 3.4), (3.4, 12.6)):
    bol(ox, oy, 8.5, 2.3, 2.3, 3.6, zwart)
  # Kop
  hx, hy, hz, R = 8.6, 8.6, 17.5, 5.4
  ogen = [(-0.38, 0.04), (0.38, 0.04)]

  def kop(x, y, z):
    dx, dy, dz = x - hx, y - hy, z - hz
    d = math.sqrt(dx * dx + dy * dy + dz * dz) or 1
    # De kijker kijkt langs (1, 1, 1): dat is vooraan; rechts en omhoog zoals op het scherm.
    voor = (dx + dy + dz) / math.sqrt(3) / d
    u = (dx - dy) / S2 / d
    w = (2 * dz - dx - dy) / math.sqrt(6) / d
    if voor > 0.45:
      if u * u * 0.6 + (w + 0.3) ** 2 < 0.014:
        return 'po_hoed'  # neus
      for eu, ew in ogen:
        a, b = u - eu, w - ew
        # schuine vlek, naar buiten en naar onder gekanteld zoals bij een panda
        k = 1 if eu > 0 else -1
        p1 = (a * 0.94 - b * 0.34 * k)
        p2 = (a * 0.34 * k + b * 0.94)
        if (p1 / 0.19) ** 2 + (p2 / 0.26) ** 2 <= 1:
          return 'dark' if (p1 ** 2 + (p2 - 0.03) ** 2) < 0.004 else 'po_hoed'
    return wit(x, y, z)

  bol(hx, hy, hz, R, R, R * 0.92, kop)
  # Oren: zwart, bovenaan links en rechts
  for su in (-1, 1):
    ox = hx + su * 3.6 / S2 - 0.6
    oy = hy - su * 3.6 / S2 - 0.6
    bol(ox, oy, hz + 4.2, 1.9, 1.9, 1.7, zwart)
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


def fluovest():  # communicatie: het fluovestje, gedragen over een donkere trui zoals op de foto's
  # Oranje bies rondom, een grote bleke ster met de bovenste punt in de V-hals, groen
  # linksboven, lichtblauw rechtsboven, roze tussen de onderste punten, oranje opzij.
  vest = [  # van boven (z = 16) naar onder (z = 1), 16 breed
    '..OOOO....OOOO..',
    '..OggO....ObbO..',
    '.OgggO....ObbbO.',
    '.OgggO....ObbbO.',
    'OggggOO..OObbbbO',
    'OgggggO**ObbbbbO',
    'Oggggg****bbbbbO',
    'Ogggg******bbbbO',
    'O**************O',
    'Oo************oO',
    'Ooo**********ooO',
    'Oooo********oooO',
    'Oooo***pp***oooO',
    'Ooo***pppp***ooO',
    'Oo***pppppp***oO',
    'OOOOOOOOOOOOOOOO',
  ]
  kleur = {'O': 'po_fluo2', 'o': 'po_fluo', '*': 'po_ster', 'g': 'po_vgroen', 'b': 'po_vblauw', 'p': 'po_vroze'}
  X0, W, F = 1, 16, 6
  v = V(X0 + W + 1, F + 1, 19)
  # De romp in een donkere trui, met afgeronde schouders en een halsje
  for z in range(0, 17):
    inset = 0 if z < 14 else (1 if z < 16 else 3)
    v.box(X0 + inset, 2, z, X0 + W - inset, F, z + 1, 'po_hoed', 'po_hoed2')
  v.box(X0 + 6, 3, 17, X0 + W - 6, 5, 18, 'po_hoed')
  for r, row in enumerate(vest):
    for u, ch in enumerate(row):
      if ch in kleur:
        c = 'white' if ch == '*' and (u + r) % 5 == 0 else kleur[ch]
        v.p(X0 + u, F, 16 - r, c)
  # De zijkant van het vest, oranje, tot onder het armsgat
  for y in range(2, F + 1):
    for z in range(1, 11):
      v.p(X0 + W, y, z, 'po_fluo2' if z in (1, 10) or y == F else 'po_fluo')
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


def kelk():  # fakbar: een groot bierglas op een voet (kelk), met schuimkraag en rood etiket
  N = 16
  v = V(N, N, 30)
  cx = cy = 7.5

  def straal(z):
    if z <= 1:
      return 4.4 if z == 0 else 2.4  # de voet, plat
    if z <= 9:
      return 2.1 if z in (5, 6) else 1.5  # de steel met zijn knop
    if z <= 13:
      return (2.2, 3.5, 4.5, 5.2)[z - 10]  # de ronde onderkant van de kelk
    if z <= 25:
      return 5.5 + 0.45 * math.sin((z - 13) / 13 * math.pi)  # bol, en bovenaan weer iets smaller
    return 5.4

  for z in range(0, 28):
    r = straal(z)
    for x in range(N):
      for y in range(N):
        dx, dy = x - cx, y - cy
        d = math.hypot(dx, dy)
        if d > r:
          continue
        voor = (dx + dy) / math.sqrt(2) / max(d, 0.01)  # 1 vooraan, -1 achteraan
        rechts = (dx - dy) / math.sqrt(2) / max(r, 0.01)  # -1 links, 1 rechts op het scherm
        if z <= 9:
          c = 'po_kraag2' if rechts > 0.45 else ('po_kraag' if rechts > -0.1 else 'po_glas')
        elif z >= 25:
          c = 'po_bal' if (x * 3 + y + z) % 5 else 'po_bal2'  # schuim
        else:
          c = 'po_kaas' if rechts < -0.4 else 'po_folie'
          if rechts > 0.6:
            c = 'po_folie2'
          if z <= 12 and rechts > -0.4:
            c = 'po_folie2' if z == 10 else 'po_folie'
          # rood etiket met een gouden rand, vooraan
          if 15 <= z <= 21 and voor > 0.55 and abs(rechts) < 0.55:
            c = 'po_kwast' if z in (15, 21) else ('po_wit' if z == 18 and abs(rechts) < 0.4 else 'po_rood')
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
