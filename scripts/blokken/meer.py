"""Meer avatars voor de winkel (21 december 2026): `python3 scripts/blokken/meer.py`.

Negen dieren (capibara, axolotl, luiaard, slak, octopus, eekhoorn, konijn, corgi en
wasbeer) en drie voor de plank Burgie (oscilloscoop, microscoop en zonnepaneel), gekozen
uit 25 voorstellen op https://claude.ai/artifact/RcchUXF32TdtqLxqC4nq37.

Zelfde stijl als de rest van `avatars/`: 20 pixels, een pastel vlak, vlakke kleuren en een
navy lijn waar dat de vorm leesbaar maakt. Dit script heeft zijn eigen palet (`KLEUR`) en
raakt `INK` van `richtingen.py` niet aan: `dieren.py` en `eenden.py` zetten daar letters
anders, en dan zou een kleur hier afhangen van wat eerst draaide. Draai daarna de stap
van `maak.py` die de avatars vergroot, en `status.py`.
"""
import math, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from richtingen import Doek, N, segment

HERE = os.path.dirname(os.path.abspath(__file__))

KLEUR = {
  'k': '#0e1a36', 'w': '#ffffff', 'y': '#ffd23f', 'o': '#f0a32e', 'r': '#d5453a', 'R': '#a8322a',
  'b': '#4d8fcb', 'B': '#2b3b62', 'l': '#8cc6f0', 'p': '#6246a3', 'P': '#9a83d6', 'g': '#46a86b',
  'G': '#2f7a4b', 's': '#4a5468', 'c': '#c7ccd6', 'm': '#f39bb0', 'n': '#8a5a3b', 't': '#e3b98a',
  'O': '#ef7d2a', 'z': '#f4f4f2', 'Z': '#d8d8d4', 'x': '#24242c', 'X': '#3a3a46', 'L': '#c9e6fa',
  'u': '#fffbe8', 'S': '#cf6a2e', 'T': '#94431c',
  'a': '#f7b6c8', 'I': '#d9668a', 'd': '#ecc072', 'D': '#b97f35', 'J': '#b08257', 'K': '#7d5634',
  'M': '#9a9aa6', 'N': '#5fe07a', 'U': '#ef7f6c', '1': '#a9b98a', '2': '#7c8f62', '3': '#a48b6b',
  '4': '#5e4a37', '5': '#e8d6b4', '7': '#335fae',
}


def ellips(cx, cy, rx, ry):
  return lambda x, y: ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1


def dik(ax, ay, bx, by, r):
  return lambda x, y: segment(x, y, ax, ay, bx, by) <= r


def bewaar(d, naam):
  im = Image.new('RGB', (N, N), d.bg)
  for y in range(N):
    for x in range(N):
      c = d.px[y][x]
      if c:
        h = KLEUR[c]
        im.putpixel((x, y), tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)))
  im.save(os.path.join(HERE, 'avatars', naam + '.png'))


# ── Burgie ────────────────────────────────────────────────────────────────

def oscilloscoop():
  d = Doek('#cbebd3')
  wave = {4: 9, 5: 8, 6: 7, 7: 8, 8: 9, 9: 10, 10: 11, 11: 10}
  d.rect(1, 3, 18, 15, 'k')
  d.rect(2, 4, 17, 14, 'c')
  d.rect(3, 5, 12, 13, 'k')
  d.rect(4, 6, 11, 12, 'B')
  for x in range(4, 12, 2):
    d.zet(x, 9, 's')
  for x in (6, 9):
    for y in range(6, 13, 2):
      d.zet(x, y, 's')
  for x, y in wave.items():
    d.zet(x, y, 'N')
  d.rect(14, 6, 15, 7, 'r'); d.zet(14, 6, 'R')
  d.rect(14, 9, 15, 10, 'y'); d.zet(14, 9, 'o')
  d.zet(14, 12, 'b'); d.zet(16, 12, 'g')
  d.rect(2, 16, 3, 16, 'k'); d.rect(16, 16, 17, 16, 'k')
  # de probe die eruit hangt
  d.lijn(13, 14, 13, 17, 'X'); d.lijn(13, 17, 16, 18, 'X')
  d.zet(17, 18, 'c'); d.zet(18, 18, 'k')
  return d


def microscoop():
  d = Doek('#e9dccb')
  d.ascii([
    '....................',
    '.......kkkk.........',
    '.......kXXk.........',
    '.......kkkk.........',
    '.......kwck.........',
    '.......kwck..kkk....',
    '.......kwck.kssk....',
    '......kkkkkkksk.....',
    '......kkkkkkssk.....',
    '.......kwck..ksk....',
    '.......kXXk...ksk...',
    '........kk....ksk...',
    '....kkkkkkkkkkssk...',
    '....kccclccccksk....',
    '....kkkkkkkkkssk....',
    '............kssk....',
    '...kkkkkkkkkkkkkkk..',
    '...kXXXXXXXXXXXXXk..',
    '...kkkkkkkkkkkkkkk..',
    '....................',
  ])
  return d


def zonnepaneel():
  d = Doek('#cfe6f2')
  # zon
  d.vorm(ellips(4.5, 4, 2.6, 2.6), 'y', 'o')
  for x, y in ((4, 0), (0, 4), (8, 4), (1, 1), (7, 1), (1, 7)):
    d.zet(x, y, 'o')
  T, Bt = 7.5, 15.5
  def inside(x, y):
    v = (y - T) / (Bt - T)
    if not 0 <= v <= 1:
      return False
    xl, xr = 7 - 5 * v, 19 - 3 * v
    u = (x - xl) / (xr - xl)
    return 0 <= u <= 1
  vol = d.vorm(inside, '7')
  for x, y in vol:
    v = (y + .5 - T) / (Bt - T)
    xl, xr = 7 - 5 * v, 19 - 3 * v
    u = (x + .5 - xl) / (xr - xl)
    if any(abs(u - g) * (xr - xl) < .5 for g in (1 / 4, 2 / 4, 3 / 4)) or abs(v - .5) * (Bt - T) < .5:
      d.zet(x, y, 'l')
  d.zet(12, 9, 'w'); d.zet(13, 9, 'w'); d.zet(11, 10, 'L')
  d.rect(9, 17, 9, 18, 's'); d.rect(6, 19, 12, 19, 'X')
  return d


# ── Dieren ────────────────────────────────────────────────────────────────

def capibara():
  d = Doek('#cbebd3')
  d.ascii([
    '.........kkg........',
    '........kkoogg......',
    '.......kooooook.....',
    '.......koowoook.....',
    '...kk..kooooook..kk.',
    '..kKKkkkkkkkkkkkKKk.',
    '..kJKJJJJJJJJJJJKJk.',
    '..kJJJJJJJJJJJJJJJk.',
    '..kJJkkJJJJJJJkkJJk.',
    '..kJJkwJJJJJJJkwJJk.',
    '..kJJJJJJJJJJJJJJJk.',
    '..kJJJKKKKKKKKKJJJk.',
    '..kJJKKKKKKKKKKKJJk.',
    '..kJJKKkKKKKKkKKJJk.',
    '..kJJKKKKKKKKKKKJJk.',
    '..kJJKKKKkkkKKKKJJk.',
    '...kJJKKKKKKKKKJJk..',
    '....kJJJJJJJJJJJk...',
    '.....kkkkkkkkkkk....',
    '....................',
  ])
  d.centreer()
  return d


def axolotl():
  d = Doek('#cfe6f2')
  for (ax, ay, bx, by) in ((4, 7, 1, 4), (3.5, 10, 0.5, 9.5), (4, 13, 1, 15),
                           (15.5, 7, 18.5, 4), (16, 10, 19, 9.5), (15.5, 13, 18.5, 15)):
    d.vorm(dik(ax, ay, bx, by, 0.9), 'I')
  d.vorm(ellips(10, 10.5, 6.6, 5.2), 'a')
  d.zet(6, 9, 'k'); d.zet(6, 10, 'k'); d.zet(13, 9, 'k'); d.zet(13, 10, 'k')
  d.zet(5, 12, 'I'); d.zet(14, 12, 'I')
  for x in range(8, 12):
    d.zet(x, 13, 'k')
  d.zet(7, 12, 'k'); d.zet(12, 12, 'k')
  d.zet(8, 7, 'w'); d.zet(11, 7, 'w')
  # voorpootjes
  d.zet(7, 16, 'k'); d.zet(12, 16, 'k')
  d.zet(7, 15, 'a'); d.zet(12, 15, 'a')
  return d


def luiaard():
  d = Doek('#d6ecd2')
  d.rect(0, 2, 19, 3, 'k'); d.rect(0, 2, 19, 2, 'n');
  for x in (2, 3, 16, 17):
    d.zet(x, 1, 'g')
  d.zet(3, 0, 'g'); d.zet(17, 0, 'G'); d.zet(1, 1, 'G')
  d.vorm(dik(5, 3, 6, 9, 1.4), '3')
  d.vorm(dik(14, 3, 13, 9, 1.4), '3')
  d.zet(4, 2, 'u'); d.zet(6, 2, 'u'); d.zet(13, 2, 'u'); d.zet(15, 2, 'u')
  d.vorm(ellips(9.5, 12, 6.4, 5.6), '3')
  d.vorm(ellips(9.5, 12.5, 4.8, 3.9), '5', None)
  for x, y in ((5, 11), (6, 11), (6, 12), (7, 12), (13, 11), (14, 11), (12, 12), (13, 12)):
    d.zet(x, y, '4')
  d.zet(7, 11, 'k'); d.zet(12, 11, 'k')
  d.zet(9, 13, 'k'); d.zet(10, 13, 'k')
  d.zet(8, 15, 'k'); d.zet(9, 15, '4'); d.zet(10, 15, '4'); d.zet(11, 15, 'k')
  d.zet(8, 9, '3'); d.zet(11, 9, '3')
  return d


def slak():
  d = Doek('#fff1b8')
  d.vorm(lambda x, y: 2 <= x <= 18.6 and 13.5 <= y <= 16.4 or ellips(4, 12, 2.3, 3.2)(x, y), '1')
  for x in range(3, 18):
    d.zet(x, 16, '2')
  d.vorm(ellips(11.5, 8.5, 5.4, 5.6), 'd')
  # spiraal
  for k in range(0, 60):
    t = k / 60 * 2.6 * math.pi
    r = 4.4 - t * 0.48
    if r < .3:
      break
    x, y = 11.5 + r * math.cos(t + 1.2), 8.7 + r * math.sin(t + 1.2)
    d.zet(int(x), int(y), 'D')
  d.zet(13, 4, 'u'); d.zet(12, 4, 'u')
  # oogsteeltjes
  d.lijn(3, 9, 2, 5, 'k'); d.lijn(5, 9, 6, 5, 'k')
  d.zet(2, 4, 'k'); d.zet(6, 4, 'k'); d.zet(1, 4, 'k'); d.zet(7, 4, 'k')
  d.zet(3, 12, 'k'); d.zet(4, 13, 'm')
  return d


def octopus():
  d = Doek('#cfe0ee')
  d.ascii([
    '....................',
    '.......kkkkkk.......',
    '.....kkUUUUUUkk.....',
    '....kUUUUUUUwwUk....',
    '...kUUUUUUUUUwUUk...',
    '...kUUUUUUUUUUUUk...',
    '...kUUkkUUUUkkUUk...',
    '...kUUkwUUUUkwUUk...',
    '...kUmUUUUUUUUmUk...',
    '...kUUUUUkkUUUUUk...',
    '....kUUUUUUUUUUk....',
    '...kUUkUUkkUUkUUk...',
    '..kUUkkUkUUkUkkUUk..',
    '.kUUkkUUkUUkUUkkUUk.',
    '.kUk.kUkkUUkkUk.kUk.',
    '.kUk.kUk.kk.kUk.kUk.',
    '..kUkkUk....kUkkUk..',
    '...kk..kUk.kUk..kk..',
    '........kk.kk.......',
    '....................',
  ])
  return d


def eekhoorn():
  d = Doek('#f3e3c6')
  # staart achter, als een krul
  d.vorm(lambda x, y: (math.hypot(x - 13.5, y - 8) <= 5.3 and not math.hypot(x - 12, y - 9.5) <= 2.0
                       and x >= 10.5) or dik(12, 15, 15, 12, 2.0)(x, y), 'S')
  for x, y in ((15, 4), (16, 5), (17, 7), (17, 8), (16, 10)):
    d.zet(x, y, 'T')
  d.vorm(ellips(8.5, 13, 3.6, 4.6), 'S')
  d.vorm(ellips(7.5, 6.5, 3.4, 3.0), 'S')
  d.vorm(ellips(8.5, 14, 2.1, 3.0), 'u', None)
  d.zet(8, 1, 'k'); d.zet(8, 2, 'S'); d.zet(9, 2, 'k'); d.zet(7, 2, 'k'); d.zet(8, 0, 'T')
  d.zet(6, 6, 'k'); d.zet(6, 5, 'k')
  d.zet(4, 7, 'k'); d.zet(4, 8, 'u'); d.zet(5, 8, 'u')
  # eikel in de pootjes
  d.rect(5, 11, 7, 11, 'n'); d.zet(6, 10, 'k')
  d.rect(5, 12, 7, 13, 'd'); d.zet(6, 14, 'd')
  d.zet(4, 12, 'k'); d.zet(4, 13, 'k'); d.zet(8, 12, 'S'); d.zet(5, 14, 'k'); d.zet(7, 14, 'k'); d.zet(6, 15, 'k')
  d.zet(4, 11, 'k'); d.zet(8, 11, 'k')
  d.rect(6, 18, 10, 18, 'k'); d.zet(6, 17, 'T'); d.zet(10, 17, 'T')
  return d


def konijn():
  d = Doek('#e7daf6')
  d.ascii([
    '.....kk......kk.....',
    '....kzzk....kzzk....',
    '....kzmk....kmzk....',
    '....kzmk....kmzk....',
    '....kzmk....kmzk....',
    '....kzmk....kmzk....',
    '....kzzk....kzzk....',
    '...kkzzkkkkkkzzkk...',
    '..kzzzzzzzzzzzzzzk..',
    '..kzzzzzzzzzzzzzzk..',
    '..kzzkkzzzzzzkkzzk..',
    '..kzzkwzzzzzzkwzzk..',
    '..kmmzzzzmmzzzzmmk..',
    '..kzzzzzzkkzzzzzzk..',
    '...kzzzzkzzkzzzzk...',
    '....kzzzzzzzzzzk....',
    '.....kkkkkkkkkk.....',
    '....................',
    '....................',
    '....................',
  ])
  d.centreer()
  return d


def corgi():
  d = Doek('#cfe6f2')
  d.ascii([
    '....................',
    '..kk............kk..',
    '..kOk..........kOk..',
    '..kOmk........kmOk..',
    '..kOmOk......kOmOk..',
    '..kOOOOkkkkkkOOOOk..',
    '..kOOOOOOzzOOOOOOk..',
    '..kOOOOOOzzOOOOOOk..',
    '..kOOkkOOzzOOkkOOk..',
    '..kOOkwOzzzzOkwOOk..',
    '..kOOOOzzzzzzOOOOk..',
    '...kOOzzzkkzzzOOk...',
    '...kOzzzzkkzzzzOk...',
    '....kzzzkzzkzzzk....',
    '.....kzzzmmzzzk.....',
    '......kkkmmkkk......',
    '.........kk.........',
    '....................',
    '....................',
    '....................',
  ])
  d.centreer()
  return d


def wasbeer():
  d = Doek('#d6e6c8')
  d.ascii([
    '....................',
    '...kkk........kkk...',
    '..kMxMk......kMxMk..',
    '..kMMMkkkkkkkkMMMk..',
    '..kMMMMMMMMMMMMMMk..',
    '.kMMMzzMMMMMMzzMMMk.',
    '.kMMzzzzMMMMzzzzMMk.',
    '.kMxxxxxxMMxxxxxxMk.',
    '.kxxxkwxxzzxxkwxxxk.',
    '.kxxxkkxxzzxxkkxxxk.',
    '..kxxxxzzzzzzxxxxk..',
    '...kMzzzzkkzzzzMk...',
    '....kzzzzkkzzzzk....',
    '.....kzzzkkzzzk.....',
    '......kkkkkkkk......',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
  ])
  d.centreer()
  return d


ALLE = dict(oscilloscoop=oscilloscoop, microscoop=microscoop, zonnepaneel=zonnepaneel, capibara=capibara,
            axolotl=axolotl, luiaard=luiaard, slak=slak, octopus=octopus, eekhoorn=eekhoorn, konijn=konijn,
            corgi=corgi, wasbeer=wasbeer)

if __name__ == '__main__':
  for naam, teken in ALLE.items():
    bewaar(teken(), naam)
  print(len(ALLE), 'avatars in', os.path.join(HERE, 'avatars'))
