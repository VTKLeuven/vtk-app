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


def feesthoed():  # activiteiten: een duidelijk feesthoedje met een witte rand, stippen op de voorkant en een grote pompon
  v = V(14, 14, 24)
  # Witte en zachtgele rand onderaan (stekt af tegen zowel goud als zilver/brons)
  for z in (0, 1, 2):
    r_rim = 5.9 if z < 2 else 5.4
    for x in range(14):
      for y in range(14):
        d = math.hypot(x - 6.5, y - 6.5)
        if 3.0 <= d <= r_rim:
          v.p(x, y, z, 'po_wit' if z != 1 else 'po_rood')
  # Koningsblauwe kegel (z=2..17)
  for z in range(2, 18):
    r = 4.9 * (1 - (z - 2) / 16.0) + 0.5
    for x in range(14):
      for y in range(14):
        if (x - 6.5) ** 2 + (y - 6.5) ** 2 <= r * r:
          v.p(x, y, z, 'po_feest' if (x + y + z) % 5 else 'po_feest2')
  # Felle stippen langs de voorkant (hoeken rond +x,+y zodat ze in isometrie goed zichtbaar zijn)
  for z, ang, c in (
    (5, 0.15, 'po_geel'), (5, 0.85, 'po_wit'), (5, 1.55, 'po_vroze'),
    (9, 0.45, 'po_rood'), (9, 1.25, 'po_geel'),
    (13, 0.8, 'po_wit'),
    (6, 2.4, 'po_geel'), (7, -0.7, 'po_rood'),
  ):
    r = 4.9 * (1 - (z - 2) / 16.0) + 0.5
    px = int(round(6.5 + r * math.cos(ang)))
    py = int(round(6.5 + r * math.sin(ang)))
    for dx in (-1, 0, 1):
      for dy in (-1, 0, 1):
        for dz in (0, 1):
          xx, yy, zz = px + dx, py + dy, z + dz
          if 0 <= xx < 14 and 0 <= yy < 14 and 3 <= zz < 17 and v.a[xx, yy, zz, 3] > 0:
            if abs(dx) + abs(dy) <= 1:
              v.p(xx, yy, zz, c)
  # Grote witte pompon op de top
  for x in range(14):
    for y in range(14):
      for z in range(17, 23):
        if (x - 6.5) ** 2 + (y - 6.5) ** 2 + (z - 19.5) ** 2 <= 6.2:
          v.p(x, y, z, 'po_wit' if (x + y + z) % 3 else 'po_feest3')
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


def fluovest():  # communicatie: oranje bies helemaal rondom, gele ster, groen linksboven, blauw rechtsboven, roze onderaan, oranje opzij
  W, D, H = 18, 2, 22
  v = V(W, D, H)
  cx = 8.5
  cz = 7.2

  def inside(x, z):
    if z <= 9:
      return 1 <= x <= 16
    if z <= 14:
      # Armgaten aan de zijkant en de V-hals hoog genoeg zodat de bovenste sterpunt vrij blijft
      arm = 1 + (z - 9) * 0.6
      neck = (z - 11.8) * 0.85 if z >= 12 else 0
      return (arm <= x <= 16 - arm) and abs(x - cx) >= neck
    if z <= 18:
      return (3 <= x <= 6) or (11 <= x <= 14)
    return False

  def ster(x, z, R=4.6, r=1.8):
    a = math.atan2(z - cz, x - cx)
    d = math.hypot(x - cx, z - cz)
    k = (a - math.pi / 2) % (2 * math.pi / 5)
    t = abs(k - math.pi / 5) / (math.pi / 5)
    return d <= r + (R - r) * t

  for x in range(W):
    for z in range(H):
      if not inside(x, z):
        continue
      border = not (inside(x - 1, z) and inside(x + 1, z) and inside(x, z - 1) and inside(x, z + 1))
      if border:
        c = 'po_fluo'
      elif ster(x, z):
        c = 'po_ster' if (x + z) % 5 else 'white'
      elif z > cz + 0.1:
        # Boven de zijarmen van de ster: links groen, rechts lichtblauw
        c = 'po_vgroen' if x < cx else 'po_vblauw'
      else:
        # Onder de zijarmen van de ster: midden (tussen de twee benen van de ster) roze, opzij oranje!
        dx = abs(x - cx)
        leg_limit = 0.6 + (cz - z) * 0.52
        c = 'po_vroze' if dx <= leg_limit else ('po_fluo' if (x + z) % 4 else 'po_fluo2')
      for y in range(D):
        v.p(x, y, z + 1, c)
  # Het haakje bovenaan
  for x in (5, 12):
    v.p(x, 0, 19, 'steel')
    v.p(x, 1, 19, 'steel')
  v.box(5, 0, 20, 13, 2, 21, 'steel')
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
  v = V(14, 14, 24)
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
  for x, y, z in ((12, 7, 15), (11, 8, 11), (6, 12, 15)):
    v.p(x, y, z, 'po_kwast')
  for x, y, z in ((13, 13, 20), (13, 0, 22), (0, 13, 22), (13, 6, 23), (6, 13, 23)):
    v.p(x, y, z, 'po_geel')
  return v


def elixir():  # fakbar: het logo van 't ElixIr (zwarte sikkel links en over de top met wit 't, en ElixIr ernaast op een bord)
  W, D, H = 26, 2, 16
  v = V(W, D, H)
  # Donker lijstje rond het witte uithangbord, op een smal voetstuk
  v.box(8, 0, 0, 18, D, 1, 'po_hoed')
  v.box(0, 0, 1, W, D, H, 'po_hoed', 'po_hoed2')
  v.box(1, 0, 2, W - 1, D, H - 1, 'po_wit', 'po_wit2')
  f = D - 1
  # De sikkel: links rond, onderaan spits bij x=6 z=3, en de bovenste boog hoog genoeg boven ElixIr
  for x in range(2, 25):
    for z in range(3, 14):
      out_e = ((x - 14.0) / 12.0) ** 2 + ((z - 7.8) / 5.7) ** 2 <= 1.0
      in_e = ((x - 16.8) / 9.8) ** 2 + ((z - 6.7) / 4.7) ** 2 <= 1.0
      if out_e and not in_e and (z >= 10 or x <= 7):
        v.p(x, f, z, 'po_hoed')
  # Wit 't binnenin het dikke linkerdeel van de sikkel
  for x, z in ((3, 8), (3, 7), (4, 8), (4, 7), (4, 6), (4, 5), (4, 4), (5, 7), (5, 4)):
    v.p(x, f, z, 'po_wit')
  # 'ElixIr' in zwarte letters (z=3..7, x=8..24) onder de boog
  glyphs = {
    'E': ['###', '#..', '##.', '#..', '###'],
    'l': ['#', '#', '#', '#', '#'],
    'i': ['#', '.', '#', '#', '#'],
    'x': ['...', '#.#', '.#.', '#.#', '#.#'],
    'I': ['###', '.#.', '.#.', '.#.', '###'],
    'r': ['...', '##.', '#..', '#..', '#..'],
  }
  x0 = 8
  for ch in 'ElixIr':
    rows = glyphs[ch]
    for r, row in enumerate(rows):
      for i, q in enumerate(row):
        if q == '#':
          v.p(x0 + i, f, 7 - r, 'po_hoed')
    x0 += len(rows[0]) + 1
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
  v = V(24, 10, 16)
  Y = 10
  v.box(0, 0, 2, 19, Y, 15, 'po_wit', 'po_wit2')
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
  f = Y - 1
  for z in range(8, 14):
    v.p(5, f, z, 'po_vtk')
    v.p(16, f, z, 'po_vtk')
  for x in range(5, 17):
    v.p(x, f, 14, 'po_vtk')
  for i in range(6):
    v.p(5 + i, f, 7 - i // 2, 'po_vtk')
    v.p(16 - i, f, 7 - i // 2, 'po_vtk')
  lion = ['.##..', '####.', '.###.', '.####', '.#..#']
  for j, row in enumerate(lion):
    for i, ch in enumerate(row):
      if ch == '#':
        v.p(10 + i, f, 12 - j, 'po_vtk')
  for x, z in ((7, 13), (8, 12), (7, 11)):
    v.p(x, f, z, 'po_vtk')
  for x, z in ((19, 6), (20, 6), (21, 6), (20, 7), (19, 7), (21, 5)):
    v.p(x, f, z, 'po_vtk')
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
  v = V(16, 8, 10)
  v.box(1, 1, 0, 15, 7, 1, 'white2')
  for x in range(16):
    for y in range(8):
      for z in range(1, 9):
        if ((x - 7.5) / 7) ** 2 + ((y - 3.5) / 3) ** 2 <= 1:
          if z <= 3:
            v.p(x, y, z, 'po_brood')
          elif z == 4:
            v.p(x, y, z, 'po_sla')
          elif z == 5:
            v.p(x, y, z, 'po_kaas' if x % 3 else 'po_ham')
          elif z == 6:
            v.p(x, y, z, 'po_ham')
          elif ((x - 7.5) / 7) ** 2 + ((y - 3.5) / 3) ** 2 <= 1 - (z - 6) * 0.28:
            v.p(x, y, z, 'po_brood2' if (x + y) % 4 == 0 else 'po_brood')
  return v


POSTEN = {
  'groep-5': vaandel,
  'activiteiten': feesthoed,
  'bedrijvenrelaties': cava,
  'communicatie': fluovest,
  'cultuur': blahaj,
  'cursusdienst': boeken,
  'development': lamp,
  'fakbar': elixir,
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
