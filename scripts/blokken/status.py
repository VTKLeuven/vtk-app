"""Maakt de statussen van de avatars: `python3 scripts/blokken/status.py`.

Hoe lang je vandaag al studeerde, staat rond je avatar in de ranglijst van je groep
(december 2026, richting A "Vuur" uit https://claude.ai/artifact/Wf2gjZaw2Gki7APkcq11Y9):
zes beelden, genoemd naar 2, 4, 6, 8, 10 en 12 uur. Een vonkje, concentratielijnen, opstijgende
vonken, dan navy met vlammetjes langs de kant, en in het laatste staat de tegel in brand.
Sinds 15 december 2026 schuift elk beeld twee uur op (de tegel in brand op 10 uur) en wordt
het vonkje van 2 uur niet meer getoond: welk beeld op welk uur, kiest `STUDY_STATUS_STEPS` in `status.ts`.

Wat voor elke avatar gelijk is, staat hier al getekend in `src/blokken/status.json`: de
randen, het vuur, de vonken (`outer`, per trede acht beelden) en de concentratielijnen
(`focus`, een masker op de tegel). Wat van de avatar afhangt (welke pixels achtergrond
zijn en welke de figuur), rekent de app zelf (`src/blokken/status.ts`), zodat het ook
werkt rond een tekening, en rond een figuur of een foto enkel de buitenkant.
De pixels van de avatars zelf staan er ook in (`avatars`), want de app kan een PNG niet lezen.

Het vuur is een kleine vuursimulatie met een vast zaadje. Het blijft binnen `TOP` pixels
boven de tegel en wordt daar naar boven toe smaller, zodat het in de ruimte tussen twee
rijen van de ranglijst past en niet over de naam van wie erboven staat valt.

`--preview pad.png` tekent daarnaast elke avatar in elke trede, om na te kijken.
"""
import glob, json, math, os, random, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')

# Het beeld: de tegel van 20 met `SIDE` pixels links en rechts, `TOP` erboven en `BOTTOM` eronder.
T = 20
SIDE, TOP, BOTTOM = 3, 6, 2
W, H = T + 2 * SIDE, T + TOP + BOTTOM
TX, TY = SIDE, TOP
F = 8
TIERS = (2, 4, 6, 8, 10, 12)

NAVY = (14, 26, 54); NAVY2 = (36, 53, 95)
# Voor een figuur die zelf navy is (de kat, de vleermuis): anders verdwijnt ze in het vlak.
LIFT = (52, 70, 118); LIFT2 = (78, 98, 152)
Y = (255, 210, 63); YD = (237, 189, 34); OR = (240, 122, 34); RD = (200, 55, 43); DR = (122, 28, 36)
AMBER = (255, 170, 40); HOT = (255, 244, 190); WH = (255, 255, 255)

# De hoek van de tegel, zoals `borderRadius: size * 0.28` in de app.
R = 5
def inside(x, y):
  for cx, cy, qx, qy in ((R, R, x < R, y < R), (T - R, R, x >= T - R, y < R), (R, T - R, x < R, y >= T - R), (T - R, T - R, x >= T - R, y >= T - R)):
    if qx and qy:
      return (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 <= R * R + .5
  return True
MASK = [[inside(x, y) for x in range(T)] for y in range(T)]
TILE = {(TX + x, TY + y) for y in range(T) for x in range(T) if MASK[y][x]}
N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))

def rings(n):
  cur = set(TILE); seen = set(cur); out = []
  for _ in range(n):
    nxt = set()
    for x, y in cur:
      for dx, dy in N4:
        p = (x + dx, y + dy)
        if p not in seen and 0 <= p[0] < W and 0 <= p[1] < H:
          nxt.add(p)
    seen |= nxt; out.append(nxt); cur = nxt
  return out
RING0, RING1 = rings(2)

def blank():
  return [[None] * W for _ in range(H)]

def put(img, x, y, c):
  if 0 <= x < W and 0 <= y < H and (x, y) not in TILE:
    img[y][x] = c

# ── Het vuur ────────────────────────────────────────────────────────────
FIREPAL = [None, None, DR, RD, RD, OR, OR, AMBER, Y, Y, HOT]

def fire(seed, sources, level, levels, above):
  """Doom-vuur: elke cel geeft haar hitte aan die erboven, iets verschoven en afgekoeld.
  `above` koelt boven de tegel extra af, per rij hoger een kans meer, zodat de vlammen
  smaller worden en nooit tegen de bovenrand van het beeld botsen."""
  rnd = random.Random(seed)
  g = [[0] * W for _ in range(H)]
  frames = []
  for step in range(160 + F * 2):
    for x, y in sources:
      g[y][x] = level - rnd.randint(0, 2)
    for y in range(1, H):
      for x in range(W):
        dx = min(W - 1, max(0, x + (rnd.randint(-1, 1) if rnd.random() < .6 else 0)))
        if (dx, y - 1) in sources:
          continue
        cool = rnd.choice((0, 1, 1, 2))
        if y - 1 < TY:
          cool += 1 if rnd.random() < above * (TY - y + 1) else 0
        g[y - 1][dx] = max(0, g[y][x] - cool)
    if step >= 160 and (step - 160) % 2 == 0:
      n = len(FIREPAL) - 1
      fr = [[FIREPAL[min(n, round(v * n / levels))] if v > 0 else None for v in row] for row in g]
      # Geen vlammen tegen de bovenrand, en geen losse pixels: enkel wat aan iets vastzit.
      for x in range(W):
        fr[0][x] = None
      for _ in range(2):
        clean = blank()
        for y in range(H):
          for x in range(W):
            if fr[y][x] is None:
              continue
            k = sum(1 for dx, dy in N4 if 0 <= x + dx < W and 0 <= y + dy < H and (fr[y + dy][x + dx] is not None or (x + dx, y + dy) in TILE))
            if k >= 2:
              clean[y][x] = fr[y][x]
        fr = clean
      # Het donkerste rood enkel als rand van een vlam, nooit als losse vlek.
      for y in range(H):
        for x in range(W):
          if fr[y][x] == DR and not any(0 <= x + dx < W and 0 <= y + dy < H and fr[y + dy][x + dx] not in (None, DR) for dx, dy in N4):
            fr[y][x] = None
      frames.append(fr)
  return frames

SIDES_LOW = {(x, y) for x, y in RING0 if (x < TX or x >= TX + T) and y >= TY + 4}
FIRE = {
  8: fire(3, SIDES_LOW, 11, 13, 0.0),
  10: fire(4, RING0, 10, 13, 0.30),
  12: fire(5, RING0 | TILE, 15, 15, 0.16),
}

def plus(img, x, y, big):
  if big:
    put(img, x, y, WH)
    for dx, dy in N4:
      put(img, x + dx, y + dy, Y)
  else:
    put(img, x, y, Y)

def embers(img, f, n, seed, cols, colors, ymax):
  rnd = random.Random(seed)
  for i in range(n):
    x = rnd.choice(cols); y = (rnd.randint(0, ymax) - f * 3) % (ymax + 1)
    if y >= 1:
      put(img, x, y, colors[i % len(colors)])

SPARKS = [(W - 2, 2), (1, TY + 3)]

def outer(tier, f):
  """Alles buiten de tegel: vuur, randen, vonken."""
  img = blank()
  if tier in FIRE:
    for y in range(H):
      for x in range(W):
        if FIRE[tier][f][y][x]:
          put(img, x, y, FIRE[tier][f][y][x])
  for x, y in RING0:
    put(img, x, y, HOT if tier >= 10 else Y)
  if tier >= 4:
    for x, y in RING1:
      if tier < 8:
        put(img, x, y, YD)
      elif img[y][x] is None:
        put(img, x, y, OR)
  if tier <= 4:
    for i, (sx, sy) in enumerate(SPARKS[: 1 if tier == 2 else 2]):
      ph = (f + i * 3) % F
      if ph < 2:
        plus(img, sx, sy, True)
      elif ph < 4:
        plus(img, sx, sy, False)
  if tier == 6:
    embers(img, f, 7, 11, [0, 1, W - 2, W - 1], [OR, Y, YD], H - 4)
  if tier == 12:
    embers(img, f, 5, 7, list(range(TX + 2, TX + T - 2)), [Y, OR], TY - 2)
  return img

def focus(x, y, f):
  """Twaalf korte stralen op de tegel, die van de rand naar binnen schuiven."""
  c = (T - 1) / 2
  dx, dy = x - c, y - c
  n = (math.atan2(dy, dx) / (2 * math.pi) * 12) % 12
  if n - int(n) >= 0.22:
    return False
  r = max(abs(dx), abs(dy))
  lo = 9.5 - (f % 4)
  return lo - 3 <= r <= lo and r >= 5.5

# ── Wat de app per avatar doet (`src/blokken/status.ts`), hier enkel voor het voorbeeld ──
def mix(a, b, t):
  return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))

def tile(px, tier, f):
  bg = px[0][0]
  fig = [[px[y][x] != bg for x in range(T)] for y in range(T)]
  def near(x, y, mask):
    return any(0 <= x + dx < T and 0 <= y + dy < T and mask[y + dy][x + dx] for dx, dy in N4)
  n1 = [[not fig[y][x] and near(x, y, fig) for x in range(T)] for y in range(T)]
  figs = [px[y][x] for y in range(T) for x in range(T) if fig[y][x]]
  dark = sum(1 for c in figs if sum((c[i] - NAVY[i]) ** 2 for i in range(3)) < 70 ** 2) > 0.3 * max(1, len(figs))
  base, line = (LIFT, LIFT2) if dark else (NAVY, NAVY2)
  out = [[None] * T for _ in range(T)]
  for y in range(T):
    for x in range(T):
      if not MASK[y][x]:
        continue
      c = px[y][x]
      if not fig[y][x]:
        on = focus(x, y, f)
        if tier == 4 and on:
          c = mix(c, NAVY, .2)
        elif tier == 6 and on:
          c = mix(c, OR, .45)
        elif tier >= 8:
          if n1[y][x]:
            c = Y if tier == 8 else HOT
          else:
            c = line if on else base
      out[y][x] = c
  return out

def main():
  avatars = {}
  pixels = {}
  for path in sorted(glob.glob(os.path.join(HERE, 'avatars', '*.png'))):
    # Een variant (`panda-bamboe.png`) heet in de app `panda.bamboe` (`STUDY_AVATAR_VARIANTS`).
    key = os.path.splitext(os.path.basename(path))[0].replace('-', '.')
    im = Image.open(path).convert('RGB')
    assert im.size == (T, T), path
    px = [[im.getpixel((x, y)) for x in range(T)] for y in range(T)]
    pal = []
    d = ''
    for y in range(T):
      for x in range(T):
        if px[y][x] not in pal:
          pal.append(px[y][x])
        d += '0123456789abcdefghijklmnopqrstuvwxyz'[pal.index(px[y][x])]
    assert len(pal) <= 36, key
    avatars[key] = {'p': ['#%02x%02x%02x' % c for c in pal], 'd': d}
    pixels[key] = px

  palette = []
  def idx(c):
    if c is None:
      return '.'
    if c not in palette:
      palette.append(c)
    return '0123456789abcdefghijklmnopqrstuvwxyz'[palette.index(c)]
  layers = {str(t): [''.join(idx(c) for row in outer(t, f) for c in row) for f in range(F)] for t in TIERS}
  focusmask = [''.join('1' if MASK[y][x] and focus(x, y, f) else '0' for y in range(T) for x in range(T)) for f in range(4)]
  data = {
    'w': W, 'h': H, 'x': TX, 'y': TY, 'tile': T, 'frames': F,
    'palette': ['#%02x%02x%02x' % c for c in palette],
    'outer': layers,
    'focus': focusmask,
    'avatars': avatars,
  }
  with open(os.path.join(ROOT, 'src', 'blokken', 'status.json'), 'w') as fh:
    json.dump(data, fh, separators=(',', ':'))
    fh.write('\n')

  if '--preview' in sys.argv:
    target = sys.argv[sys.argv.index('--preview') + 1]
    frame = int(sys.argv[sys.argv.index('--frame') + 1]) if '--frame' in sys.argv else 0
    keys = sys.argv[sys.argv.index('--keys') + 1].split(',') if '--keys' in sys.argv else sorted(pixels)
    S = 5
    sheet = Image.new('RGBA', (W * 7 * S, H * len(keys) * S), (239, 242, 248, 255))
    for r, key in enumerate(keys):
      for c, t in enumerate((0,) + TIERS):
        im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        lay = outer(t, frame) if t else blank()
        tl = tile(pixels[key], t, frame) if t else [[pixels[key][y][x] if MASK[y][x] else None for x in range(T)] for y in range(T)]
        for y in range(H):
          for x in range(W):
            col = lay[y][x]
            if (x, y) in TILE:
              col = tl[y - TY][x - TX]
            if col:
              im.putpixel((x, y), col + (255,))
        sheet.alpha_composite(im.resize((W * S, H * S), Image.NEAREST), (c * W * S, r * H * S))
    sheet.save(target)

main()
