"""Zesenveertig avatars van 30 december 2026, met hun andere stijlen: `python3 scripts/blokken/zesenveertig.py`.

Zes voor Burgie, twintig dieren en twintig voor de plank Varia, door de gebruiker gekozen uit
vijftig voorstellen (https://claude.ai/artifact/2MyyNe8SqcAf3uVXTnS7HH). Een functie met `__` is een
andere stijl van die avatar: `varken__vliegt` wordt `varken-vliegt.png`, en in de app
`varken.vliegt` (`STUDY_AVATAR_VARIANTS` in het contract). Zelfde canvas als `meer.py`: 20 pixels,
een pastel vlak, een navy lijn, en een eigen palet. Draai daarna `vergroot.py` en `status.py`.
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
  'u': '#fffbe8', 'S': '#cf6a2e', 'T': '#94431c', 'a': '#f7b6c8', 'I': '#d9668a', 'd': '#ecc072',
  'D': '#b97f35', 'J': '#b08257', 'K': '#7d5634', 'M': '#9a9aa6', 'N': '#5fe07a', 'U': '#ef7f6c',
  '7': '#335fae', 'f': '#8fd39a', 'j': '#5b3d26', 'F': '#fff0a0', 'Y': '#eab22a', 'C': '#e4e6ec',
  'Q': '#77778a', '6': '#6f8fb0', '8': '#92a3bb', '9': '#cfe08a', 'W': '#f08aa4', 'e': '#1f6b47',
}


class D(Doek):
  def a(self, rows, y0=0):
    for y, r in enumerate(rows):
      assert len(r) <= N, (y, r, len(r))
      self.put(0, y + y0, r)

  def s(self, rows, y0=0):
    """Halve rijen van 10, gespiegeld."""
    for y, r in enumerate(rows):
      assert len(r) == 10, (y, r, len(r))
    self.a([r + r[::-1] for r in rows], y0)

  def put(self, x, y, s):
    for i, c in enumerate(s):
      if c != '.':
        self.zet(x + i, y, None if c == '_' else c)

  def pts(self, c, *ps):
    for x, y in ps:
      self.zet(x, y, c)


def ell(cx, cy, rx, ry):
  return lambda x, y: ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1


def dik(ax, ay, bx, by, r):
  return lambda x, y: segment(x, y, ax, ay, bx, by) <= r


ALLE = {}
def icoon(f):
  ALLE[f.__name__.replace('__', '-')] = f
  return f


# ── Burgie ────────────────────────────────────────────────────────────────
@icoon
def multimeter():
  d = D('#cfe0ee')
  d.rect(4, 0, 13, 19, 'k'); d.rect(3, 1, 14, 18, 'k')
  d.rect(4, 1, 13, 18, 'y'); d.rect(4, 18, 13, 18, 'Y')
  d.rect(5, 2, 12, 6, 'k'); d.rect(6, 3, 11, 5, 'f')
  d.put(6, 3, 'k.kkk.'); d.put(6, 4, 'k.k.kk'); d.put(6, 5, 'k.kkkk')
  d.vorm(ell(9, 11, 2.6, 2.6), 'X')
  d.pts('w', (9, 10), (10, 9), (8, 11))
  d.pts('r', (5, 8), (12, 8)); d.pts('b', (5, 13), (12, 13)); d.pts('k', (6, 16)); d.pts('r', (11, 16))
  d.rect(6, 15, 7, 16, 'k'); d.rect(10, 15, 11, 16, 'r')
  d.lijn(12, 16, 16, 16, 'r'); d.lijn(17, 15, 17, 9, 'r'); d.rect(16, 5, 18, 9, 'r'); d.rect(17, 2, 17, 4, 'c'); d.pts('R', (18, 5), (18, 6), (18, 7), (18, 8), (18, 9))
  return d


@icoon
def printer():
  d = D('#cbebd3')
  d.rect(1, 1, 18, 17, 'k'); d.rect(2, 2, 17, 16, 's'); d.rect(4, 4, 15, 14, 'k'); d.rect(5, 5, 14, 13, 'L')
  d.rect(4, 6, 15, 6, 'X'); d.rect(8, 5, 11, 7, 'O'); d.rect(9, 8, 10, 8, 'k')
  d.put(6, 13, 'kkkkkkkk')
  d.put(7, 12, 'yyyyyy'); d.put(7, 11, 'oooooo'); d.put(8, 10, 'yyyy'); d.put(8, 9, 'o..o')
  d.pts('N', (15, 16)); d.pts('r', (13, 16)); d.rect(4, 16, 8, 16, 'l')
  d.rect(2, 18, 4, 18, 'k'); d.rect(15, 18, 17, 18, 'k')
  return d


@icoon
def weerstand():
  d = D('#cfe6f2')
  d.rect(0, 9, 19, 10, 'c'); d.rect(0, 11, 2, 11, 'M'); d.rect(17, 11, 19, 11, 'M')
  body = lambda x, y: ell(5, 10, 2.8, 4.2)(x, y) or ell(15, 10, 2.8, 4.2)(x, y) or (5 <= x <= 15 and 7 <= y <= 13)
  vol = d.vorm(body, 't')
  for x, y in vol:
    if y >= 12: d.zet(x, y, 'J')
    if x in (4,): d.zet(x, y, 'n')
    if x in (15,): d.zet(x, y, 'y')
    if x == 6: d.zet(x, y, 'r')
    if x == 13: d.zet(x, y, 'p')
  d.pts('k', (8, 9), (11, 9), (8, 8), (11, 8), (9, 11), (10, 11)); d.pts('m', (7, 10), (12, 10))
  d.pts('y', (9, 3), (10, 2), (10, 3), (9, 4)); d.pts('o', (3, 2), (3, 3), (16, 2), (16, 3))
  return d


@icoon
def passer():
  d = D('#ffe08a')
  d.vorm(dik(10, 6, 4.5, 16, 0.9), 'c'); d.vorm(dik(10, 6, 15.5, 16, 0.9), 'g')
  d.rect(8, 12, 11, 12, 'k')
  d.vorm(ell(10, 5, 2.4, 2.4), 'r'); d.rect(9, 0, 10, 2, 'k'); d.pts('c', (9, 1), (10, 1)); d.pts('w', (9, 4), (10, 4), (9, 5), (10, 5))
  d.pts('k', (3, 17), (3, 18), (4, 17))
  d.pts('u', (15, 15), (16, 15), (15, 16), (16, 16), (14, 15)); d.pts('k', (16, 17), (16, 18), (17, 17), (15, 17))
  d.pts('b', (15, 19), (14, 19), (12, 19), (11, 19), (9, 19), (8, 19), (6, 19), (5, 19))
  return d


@icoon
def magneet():
  d = D('#d6ecd2')
  d.s(['......kkkk', '....kkrrrr', '...krrrrrr', '..krwrrrrr', '..krwrrrrr', '.krrrrkkkk', '.krrrk....',
       '.krrrk....', '.krrrk....', '.krrrk....', '.kkkkk....', '.kwwck....', '.kwwck....', '.kkkkk....'], 1)
  for y in range(N):
    for x in range(10, N):
      if d.px[y][x] == 'r': d.zet(x, y, 'b')
  d.pts('k', (8, 4), (11, 4)); d.pts('w', (16, 4), (16, 5))
  d.zet(15, 4, 'b'); d.zet(15, 5, 'b')
  d.pts('o', (2, 16), (3, 17), (2, 18), (16, 16), (17, 17), (16, 18)); d.pts('y', (4, 16), (5, 17), (4, 18), (14, 17), (14, 18), (15, 17))
  d.pts('s', (9, 14), (10, 14), (9, 15), (10, 15), (8, 15), (11, 15), (9, 16), (10, 16)); d.pts('c', (9, 15))
  return d


@icoon
def betonmixer():
  d = D('#cfe6f2')
  d.a(['.....kkkkkk',
       '...kkwwOOwwkk',
       '..kOwwOOwwOOwk',
       '.kkOwOOwwOOwwwk',
       '.kckOOwwOOwwOwkkkkk',
       '.kckOwwOOwwOOkkyyyyk',
       '..kkkwOOwwOOk.kyllwk',
       '....kkkkwwkk..kylllk',
       '......kkkkk...kyyyyk',
       'kkkkkkkkkkkkkkkyyyyk',
       'ksssssssssssskkyyyFk',
       'kkkkkkkkkkkkkkkkkkkk',
       '..kXXk.kXXk...kXXk',
       '..kXck.kXck...kXck',
       '...kk...kk.....kk'], 3)
  d.rect(0, 18, 19, 18, 'M')
  return d


# ── Dieren ────────────────────────────────────────────────────────────────
@icoon
def olifant():
  d = D('#fde3c8')
  d.s(['......kkkk', '.kkk.kMMMM', 'kMMMkMMMMM', 'kMaMMMMMMM', 'kMaaMMMMMM', 'kMaaMMkMMM', 'kMaaMMkMMM',
       'kMaaMMMMMM', 'kMMaMmMMMM', '.kMMkMMMMM', '..kkkkMMMM', '....kwkMMM', '....kwkQQQ', '.....kkMMM',
       '......kQQQ', '......kMMM', '.......kMM', '........kk'], 1)
  return d


@icoon
def giraf():
  d = D('#cfe6f2')
  d.s(['......kk..', '.....kTTk.', '......kyk.', '......kyk.', '.kkk..kykk', 'kymykkyyyy', '.kyyyyySSy',
       '..kkkyySSy', '....kyyyyy', '....kykyyy', '....kykyyS', '....kyyyyS', '.....kyyyy', '.....kuuuu',
       '....kuuuuu', '....kuuTuu', '....kuuuuu', '....kuuuTT', '.....kuuuu', '......kkkk'])
  return d


@icoon
def leeuw():
  d = D('#d6ecd2')
  d.s(['......kkkk', '....kkSSSS', '..kkSSSTSS', '.kyySSSSST', '.kyIySSSSS', '.kSyyyyyyy', 'kSSyyyyyyy',
       'kSTyyyyyyy', 'kSSyykyyyy', 'kSSyykyyyy', 'kSTyyyyyyy', 'kSSyyyuuTT', 'kSSyyuuuuT', '.kSTyuukuT',
       '.kSSSyuukk', '..kSTSuuuu', '...kSSSSSS', '....kkSSTS', '......kkkk'])
  return d


@icoon
def tijger():
  d = D('#cfe0ee')
  d.s(['..kkk.....', '.kOOOk....', '.kOmOOkkkk', '.kOmOOOOOk', '.kOOOOOOOk', '..kOOOOOOk', '..kOOOOOOO',
       '.kkkOkkOOO', '.kOOOkwOOO', '.kkkOOOOOO', '.kOOOzzzmm', '.kkkzzzzzm', '..kOzzzzzk', '..kkzzkzkz',
       '...kkzzkzz', '.....kkkkk'], 2)
  return d


@icoon
def koala():
  d = D('#cbebd3')
  d.s(['..kkk.....', '.kMMMk....', 'kMMMMMkkkk', 'kMaaMMMMMM', 'kMaaaMMMMM', 'kMaaMMMMMM', '.kMMMMMMMM',
       '..kkMMkMMX', '...kMMkMXX', '...kMMMMXX', '...kMmMMXX', '...kMMMMXX', '....kMMMMX', '....kMMkMM',
       '.....kkMkk', '.......kkk'], 2)
  d.pts('w', (9, 10))
  return d


def varkenskop(bg):
  d = D(bg)
  d.s(['..kkk.....', '..kWmkk...', '..kWmmmkkk', '..kWmmmmmm', '...kmmmmmm', '..kmmmmmmm', '..kmmkmmmm',
       '..kmmkmmmm', '..kmmmmIII', '..kWWmIaaa', '..kmmmIaka', '..kmmmIaka', '..kmmmmIII', '...kmmmmmm',
       '....kkmmmm', '......kkkk'], 2)
  return d


@icoon
def varken():
  return varkenskop('#cfe6f2')


def varkenszij(bg, dy):
  d = D(bg)
  d.a(['.......kkkkkkkkk',
       '....kkkmmmmmmkWkk',
       '...kmmmmmmmmmkWWkk',
       'kk.kmaammmmmmmmmmmk',
       '.kkmammmmmmmmkmmkkkk',
       '..kmmmmmmmmmmkmkaaak',
       '..kmmmmmmmmmmmmkakak',
       '..kmmmmmmmmmmWmkkkkk',
       '..kWmmmmmmmmmmmmmk',
       '...kWmmmmmmmmmmkk',
       '....kWWWmmmmmmk',
       '....kmmkkkkkmmk',
       '....kIIk...kIIk',
       '....kkkk...kkkk'], dy)
  return d


@icoon
def varken__spaarpot():
  d = varkenszij('#d6ecd2', 6)
  d.a(['........kkkkk', '.......kFyyyYk', '.......kyyoyYk', '.......kyyoyYk', '.......kyyoyYk', '.......kyyyyYk', '......kkkkkkkkk'], 0)
  return d


@icoon
def varken__vliegt():
  d = varkenszij('#b9d4f0', 4)
  d.a(['..kkk', '.kwwwkkk', '..kwwwwwk', '..kkwwwwwk', '...kwwwwwwk', '....kkCwwwk', '......kkCCk', '........kkk'], 2)
  d.rect(12, 18, 18, 19, 'w'); d.rect(14, 17, 16, 17, 'w'); d.rect(0, 17, 2, 18, 'w')
  d.rect(14, 1, 18, 1, 'w'); d.rect(15, 0, 17, 0, 'w')
  return d


@icoon
def varken__modder():
  d = varkenskop('#cbebd3')
  d.put(8, 5, 'nnn'); d.put(9, 6, 'nnn'); d.put(3, 12, 'nn'); d.put(4, 13, 'nn'); d.put(14, 8, 'nn'); d.put(15, 9, 'nn'); d.put(16, 10, 'n')
  d.put(4, 9, 'm')
  d.a(['....nn........nn....', '..nnnnnn..nnnnnnnn..', 'nnnnjnnnnnnnnnjnnnnn', 'nnnnnnnnnjjnnnnnnnnn'], 16)
  d.pts('n', (1, 13), (18, 14), (17, 12), (0, 11))
  return d


@icoon
def schaap():
  d = D('#cbebd3')
  d.s(['......kkkk', '....kkzzzz', '...kzzzzZz', '..kzzZzzzz', '..kzzzzzzz', 'kkkkzzzzzz', 'kXXXkXXXXX',
       '.kXmXXXXXX', '..kkXXXXXX', '..kzXwwXXX', '..kzXwkXXX', '.kzzXXXXXX', '.kzZXXXXXX', '.kzzzXXmXX',
       '..kzzXXXmm', '..kzZzXXXX', '...kkzzzzz', '.....kkkkk'], 1)
  return d


def kuiken_basis(bg, kuif=True):
  d = D(bg)
  d.s(['.....kkkkk', '....kyyyyy', '...kyFFyyy', '...kyFyyyy', '..kyyykyyy', '..kyyykyyy', '..kyyyyyOO',
       '..kymyyOOO', '.kkyyyyySS', 'kyYyyyyyyy', 'kyYyyyyyyy', '.kkYyyyyyy', '...kYYyyyy', '....kkYYYY',
       '......Okkk', '.....OO...'], 4)
  if kuif:
    d.put(8, 2, '.k.k'); d.put(8, 3, 'kyky'); d.put(8, 4, 'kyyk'); d.pts('k', (12, 3)); d.pts('y', (11, 3), (9, 3), (10, 3))
  return d


@icoon
def kuiken():
  return kuiken_basis('#cfe6f2')


@icoon
def kuiken__ei():
  d = kuiken_basis('#ffd9c2', False)
  # schaal onder, met een gekartelde rand, en een stukje op de kop
  for y in range(13, N):
    for x in range(N): d.zet(x, y, None)
  d.s(['.kk..kk..k', 'kzzkkzzkkz', 'kzzzzzzzzz', 'kzzzzzzzzz', '.kzZzzzzzz', '..kZZzzzzz', '...kkkkkkk'], 13)
  d.pts('y', (3, 13), (4, 13), (7, 13), (8, 13), (11, 13), (12, 13), (15, 13), (16, 13))
  d.s(['.......kkk', '.....kkzzz', '....kzzzzz', '....kzkzzk', '.....k.kk.'], 1)
  d.pts('y', (6, 5), (9, 5), (10, 5), (13, 5))
  return d


@icoon
def kuiken__feest():
  d = kuiken_basis('#e7daf6', False)
  d.s(['.........y', '.........k', '........kI', '.......kII', '.......kFF', '......kIII'], 0)
  d.pts('b', (2, 2), (16, 3), (18, 9)); d.pts('g', (4, 5), (17, 6)); d.pts('r', (1, 7), (14, 1)); d.pts('o', (5, 1), (18, 0))
  return d


@icoon
def kuiken__regen():
  d = kuiken_basis('#cfe0ee', False)
  d.s(['......kkkk', '.....krrrr', '....krwrrr', '....krrrrr', '..kkkRRRRR', '..kRRRRRRR', '...kkkkkkk'], 1)
  d.pts('b', (1, 1), (1, 2), (17, 2), (17, 3), (0, 9), (0, 10), (18, 9), (18, 10), (3, 4), (15, 0))
  d.rect(5, 18, 7, 19, 'r'); d.rect(12, 18, 14, 19, 'r'); d.pts('R', (5, 19), (14, 19))
  return d


@icoon
def haai():
  d = D('#fde3c8')
  d.s(['.........k', '........k6', '.......k66', '......k666', '.....k6666', '.....k6666', '....k66666',
       '....k6k666', '...k66k666', '...k666666', '...k6zzzzz', '..k6zzRRRR', '..k6zRwRwR', '..k6zRRRRR',
       '..k6zRRmmm', '..k6zRwmwm', 'llk6zzRRRR', 'lLlllzzzzz', 'llllllllll', 'bbllLLllbb'])
  return d


@icoon
def walvis():
  d = D('#fff1b8')
  d.a(['...........l..l', '..........l.ll.l', '.............l', '.............l',
       'kk...kk...kkkkkkk',
       'kbk.kbk.kkbbbbbbbkk',
       '.kbkbk.kblbbbbbbbbbk',
       '.kbbbk.kbbbbbbbbbbbk',
       '..kbbkkbbbbbbbbbkbbk',
       '..kbbbbbbbbbbbbbkbbk',
       '..kbbbbbbbbbbbbbbbbk',
       '..k7bbbbbbbbbbbkkkkk',
       '...k7bbbbbbzzzzzzzzk',
       '....k7bbbzzZzzZzzzk',
       '.....kk77kkzZzzZkk',
       '.......kk7bkkkkk',
       '.........kkk'], 1)
  return d


@icoon
def flamingo():
  d = D('#cbebd3')
  d.a(['..........kkkk',
       '.........kWWWWk',
       '........kWWWkWWk',
       '........kWWWWWzzk',
       '........kWWkkkzxk',
       '........kWWk..kxk',
       '.........kWWk..k',
       '..........kWWk',
       '..kkkkk....kWWk',
       '.kWWWWWkkk..kWWk',
       'kWIIIWWWWWkkkWWk',
       '.kWIIIIWWWWWWWWk',
       '..kkWIIIWWWWWWk',
       '....kkWWWWWWkk',
       '......kkkkkk',
       '........I..I',
       '........I.II',
       '........I'], 0)
  d.a(['llllllllIlllllllllll', 'lLLllllIIIllllLLllll'], 18)
  return d


@icoon
def krab():
  d = D('#f3e3c6')
  d.s(['.kk.......', 'krk.kk....', 'krrkrk.kk.', 'krrrrk.wk.', '.krrk..kk.', '..krk..kk.', '..krkkkkkk',
       '...krrrrrr', '..krUrrrrr', '..krUrrrrr', '..krrmrkrr', '..krrrrrkk', '.kkRrrrrrr', 'krkkkRRRRR',
       '.k.krkkkkk', '..krk.....', '...k......'], 2)
  return d


@icoon
def rodepanda():
  d = D('#d6ecd2')
  d.s(['.kkk......', '.kzzkk....', '.kzTzSkkkk', '.kzTTSSSSS', '..kSSSSSSS', '..kSzzSSSS', '.kSSzSSSSS',
       '.kSSSkkSSS', '.kzzSkwSSS', '.kzzzTSzzz', '.kzzzTzzkk', '..kzzTzzzk', '...kzTzkkz', '....kkTzzz',
       '......kkkk'], 2)
  return d


@icoon
def otter():
  d = D('#fff1b8')
  d.s(['...kkk....', '..kJJJkkkk', '..kJJJJJJJ', '...kJJJJJJ', '...kJJkJJJ', '...kJJkuuu', '...kJuuukk',
       '...kJuuuuk', '...kkuukkk', '....kkuuuu', '..kJJkkaaa', '..kJJJkaIa', '.lkJJJJkaI', 'llkkJJJJka',
       'lLlkJuJJJk', 'lllkuuuuuu', 'llLLkuuuuu', 'lllllkkkkk', 'llllllLLll', 'bbllllllbb'])
  return d


@icoon
def ijsbeer():
  d = D('#b9d4f0')
  d.s(['...kk.....', '..kzzkkkkk', '..kzZzzzzz', '..kzzzzzzz', '...kzzzzzz', '..kzzzzzzz', '..kzzkzzzz',
       '..kzzkzCCC', '..kzzzCCkk', '..kzzzCCkk', '..kzzzCCCk', '...kzzCkkC', '....kkzCCC', '...krrrrrr',
       '...kRrrRrr', '....kkkkkk'], 2)
  d.rect(13, 16, 15, 19, 'r'); d.pts('w', (13, 18), (14, 18), (15, 18)); d.lijn(12, 17, 12, 19, 'k'); d.lijn(16, 17, 16, 19, 'k')
  return d


@icoon
def aap():
  d = D('#ffe08a')
  d.s(['......kkkk', '....kknnnn', '...knnnnnn', '...knttntt'.replace('ntt', 'ntt'), '.kkntttttt', 'kttntttttt',
       'ktanttkttt', 'kttnttkttt', '.kkntttttt', '..knttttnt', '..kntttttt', '...kttkttt', '...ktttkkk', '....kttttt',
       '.....kkkkk'], 2)
  return d


@icoon
def duif():
  d = D('#f3e3c6')
  d.a(['...........kkkk',
       '..........k8888k',
       '.........k88k888kyy',
       '.........k88888kssyy',
       '.........k8888k.kyy',
       '.........kggggk..yy',
       '.........kPgPgk',
       '....kkkkkkgPgPk',
       '..kk8888k8Pg888k',
       '.k8888888888888k',
       'k88ss8888888888k',
       'kkk88ss88888888k',
       '...kk88ss88888k',
       '.....kk888888k',
       '.......kkkkkk',
       '........r..r',
       '........r..r',
       '.......rrrrrr'], 1)
  return d


def dino_basis(bg):
  d = D(bg)
  d.a(['..........kkkkkkkk',
       '.........kggggggggk',
       '........Gkggwkggggk',
       '.........kggggggggk',
       '........Gkgggwkwkwk',
       'k........kggggkkkk',
       'kk.....Gkggggggggk',
       'kgk....kgggggkkkk',
       'kggk.Gkggggggkkk',
       '.kggkkggguugggggk',
       '.kggggggguuugkkk',
       '..kggggguuuugk',
       '...kkggggguugk',
       '.....kgggkgggk',
       '.....kggk.kggk',
       '.....kgggkkgggk',
       '.....kkkkkkkkkk'], 3)
  return d


@icoon
def dino():
  return dino_basis('#ffd9d0')


@icoon
def dino__afgestudeerd():
  d = dino_basis('#cfe0ee')
  d.a(['............kkkk', '.........kkkBBBBkkk', '........kBBBBBBBBBBk', '.........kkkkkkkkkk'], 0)
  d.pts('y', (18, 3), (18, 4), (18, 5)); d.pts('o', (18, 6))
  return d


@icoon
def dino__kerst():
  d = dino_basis('#d6ecd2')
  d.a(['..........kkkk', '........kkrrrrk', '.......kwwkrrrrrk', '.......kwwkzzzzzzzk', '........kkkzzzzzzzk'], 0)
  return d


@icoon
def dino__prof():
  d = dino_basis('#e7daf6')
  # een ronde bril, een vlinderdas en een krijtje
  d.put(11, 4, 'xxxx'); d.put(10, 5, 'xxwwxx'); d.put(11, 6, 'xwkx'); d.put(11, 7, 'xxxx')
  d.put(9, 10, 'rr.rr'); d.put(9, 11, 'rrRrr'); d.put(9, 12, 'rr.rr'); d.zet(11, 10, 'k'); d.zet(11, 12, 'g')
  d.pts('w', (17, 10), (17, 11), (17, 12))
  return d


@icoon
def alpaca():
  d = D('#e7daf6')
  d.s(['....kk....', '....kuk.kk', '....kuakuu', '....kuuuuu', '...kuuuuuu', '...kuuuuuu', '...kuutttt',
       '...kuttttt', '...kutkttt', '...kutkttt', '...kumtuuu', '....ktuukk', '....kkuuuk', '....kuukkk',
       '....kkuuuu', '....krbyrb', '....kuuuuu', '...kuuuuuu', '...kuuuuuu', '...kuuuuuu'])
  return d


@icoon
def goudvis():
  d = D('#ffd9d0')
  d.a(['....kkkkkkkkkkkk',
       '....kLLLLLLLLLLk',
       '.....kLLLLLLLLk',
       '...kkLLLLLLLLLLkk',
       '..kLLLLLLLLLLLLLLk',
       '.kllllllllllllllwlk',
       '.klllllOOOOlllllwlk',
       'klOlllOOOOOOllllllwk',
       'klOOlOOOoOOkOlllLllk',
       'klOOOOOooOOOOllllllk',
       'klOOlOOOoOOOSlllLllk',
       'klOlllOOOOOOllllllgk',
       '.klgllllOOllllllglk',
       '.kglglllllllllllggk',
       '..kgdtdtdtdtdtdtgk',
       '...kkdtdtdtdtdtkk',
       '.....kkkkkkkkkk'], 2)
  return d


# ── Vrije keuze ───────────────────────────────────────────────────────────
def frietjes(bg):
  d = D(bg)
  d.a(['......yy...yy',
       '..yy..yF...yF..yy',
       '..yF.yyF.yyyF..yF',
       '..yFyyFyyFyyFyyyF',
       '...yFyFyFyFyFyFyF',
       '...yFyFyFyFyFyFyF',
       '...oFoFoFoFoFoFoF',
       '..kkkkkkkkkkkkkkkk',
       '..krrrrrrrrrrrrrrk',
       '..krrwrrrrrrrrrrRk',
       '...krwrkrrrrkrrRk',
       '...krrrkrrrrkrrRk',
       '...krrmrrkkrrmrRk',
       '....krrrrrrrrrRk',
       '....krrrrrrrrrRk',
       '.....krrrrrrrRk',
       '.....kkkkkkkkkk'], 2)
  return d


@icoon
def friet():
  return frietjes('#cfe6f2')


@icoon
def friet__mayo():
  d = frietjes('#d6ecd2')
  d.a(['........zzzz', '......zzzzzzz', '.....zzuzzzzzz', '....zzzzzzzzuzz', '....zuzzzzzzzzz', '.....zzZzz.ZzZ', '......zZ....z', '.......Z'], 3)
  d.zet(12, 9, 'z')
  return d


@icoon
def friet__stoofvlees():
  d = frietjes('#ffe08a')
  d.a(['.......jjjjj', '.....jjnnjjjjj', '....jjnnjjjnnjj', '....jjjjjnnjnjjj', '.....jjnjnnjjjj', '....j.jjj.jjj.j', '......j...jj', '...........j'], 3)
  d.pts('g', (9, 5), (12, 6), (6, 6))
  return d


@icoon
def pint():
  d = D('#cbebd3')
  d.s(['......kkkk', '....kkzzzz', '...kzzzzzz', '...kzzZzzz', '...kzzzzzZ', '...kzkzzkk', '...kFyyyyy',
       '...kFyyyyy', '...kFykyyy', '....kykyyy', '....kmyykk', '....kFyyyy', '....kFyyyy', '.....kyyyo',
       '.....kFyyy', '.....kyoyy', '.....kcccc', '.....kkkkk'], 1)
  d.pts('F', (9, 8), (12, 13), (10, 16))
  return d


@icoon
def wafel():
  d = D('#cfe0ee')
  d.rect(2, 5, 17, 17, 'k'); d.rect(3, 4, 16, 18, 'k'); d.rect(3, 5, 16, 17, 'd')
  for x in (4, 7, 10, 13):
    for y in (6, 9, 12, 15):
      d.rect(x, y, x + 1, y + 1, 'D')
  d.pts('k', (6, 11), (13, 11), (6, 12), (13, 12), (9, 13), (10, 13))
  d.pts('D', (15, 7), (15, 10), (15, 13), (15, 16))
  d.s(['.........r', '.....zzzrr', '....zzzzrR', '...zzzzzzz', '....zzzzzz', '.....zz.zz'], 1)
  d.pts('g', (9, 0), (10, 0), (8, 1), (11, 1)); d.pts('y', (9, 2)); d.pts('Z', (5, 5), (12, 5), (13, 6), (6, 6))
  return d


@icoon
def pizza():
  d = D('#d9c7ee')
  d.s(['...kkkkkkk', '.kkDddddDd', 'kDddDDDDDD', 'kDDDDkkkkk', '.kkkkyyyyy', '..kyyyrryy', '..kyyrrrry',
       '...kyrrRry', '...kyyrryy', '....kyyyyy', '....kyyyyr', '.....kyyrr', '.....kyyrr', '......kyyr',
       '......kyyy', '.......kyy', '.......kky', '.........k'], 1)
  d.pts('g', (10, 8), (5, 10), (8, 14), (15, 6)); d.pts('G', (9, 8), (12, 14))
  return d


def donut_basis(bg, glazuur, licht, spikkels):
  d = D(bg)
  ring = lambda rx, ry: (lambda x, y: ell(10, 10, rx, ry)(x, y) and not ell(10, 9.6, 2.4, 2.2)(x, y))
  d.vorm(ring(8.6, 8.2), 'd')
  for x, y in [(x, y) for y in range(N) for x in range(N) if ell(10, 9, 7.7, 6.9)(x + .5, y + .5) and d.px[y][x] == 'd']:
    d.zet(x, y, glazuur)
  for x in (4, 5, 9, 10, 14):
    if d.px[16][x] == 'd': d.zet(x, 16, glazuur)
  for x in range(N):
    for y in (16, 17):
      if d.px[y][x] == 'd': d.zet(x, y, 'D')
  d.pts(licht, (5, 5), (6, 4), (7, 3), (4, 6))
  for (x, y), c in zip([(9, 3), (13, 4), (15, 7), (4, 9), (5, 12), (8, 14), (12, 14), (15, 11), (10, 5), (7, 6), (13, 8), (14, 13)], spikkels * 12):
    if d.px[y][x] == glazuur: d.zet(x, y, c)
  return d


@icoon
def donut():
  return donut_basis('#cfe6f2', 'm', 'w', 'wybrgy')


@icoon
def donut__choco():
  return donut_basis('#ffe08a', 'j', 'J', 'mwyl')


@icoon
def donut__hapje():
  d = donut_basis('#ffd9c2', 'P', 'w', 'wywm')
  weg = [(x, y) for y in range(N) for x in range(N) if min(math.hypot(x - a, y - b) for a, b in ((18, 2), (14.5, 1.5), (18, 5.5))) < 3.1]
  for x, y in weg: d.zet(x, y, None)
  for x, y in weg:
    for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
      if q not in weg and 0 <= q[0] < N and 0 <= q[1] < N and d.px[q[1]][q[0]] not in (None, 'k'): d.zet(x, y, 'k')
  return d


@icoon
def avocado():
  d = D('#ffd9d0')
  vorm = lambda f: (lambda x, y: ell(10, 13, 6.6 * f, 6.0 * f)(x, y) or ell(10, 6.5, 4.0 * f, 5.2 * f)(x, y))
  d.vorm(vorm(1.0), 'G')
  d.vorm(vorm(.86), 'g', None); d.vorm(vorm(.74), '9', None)
  d.vorm(ell(10, 13, 3.3, 3.3), 'n', 'K')
  d.pts('J', (8, 11), (9, 11), (8, 12)); d.pts('k', (8, 13), (11, 13), (9, 15), (10, 15))
  d.pts('F', (8, 5), (8, 6), (9, 4))
  return d


def cactus_basis(bg):
  d = D(bg)
  d.a(['.......kkkkkk',
       '......kgfgggGk',
       '......kgfgggGk.kkk',
       '..kkk.kgggggGk.kgGk',
       '.kgfgkkgfgggGk.kgGk',
       '.kgfgkkgggggGk.kgGk',
       '.kggGkkgkggkGkkkgGk',
       '.kgggkkgkggkGggggGk',
       '..kggggmgggmGgGGGk',
       '...kkkkggkkgGkkkk',
       '......kgggggGk',
       '......kgfgggGk'], 1)
  d.a(['....kkkkkkkkkkkk', '....kSSSSSSSSTTk', '....kkkkkkkkkkkk', '.....kSSSSSSTTk', '.....kSSSSSSTTk', '......kSSSSTTk', '......kkkkkkkk'], 13)
  return d


@icoon
def cactus():
  return cactus_basis('#ffe3c2')


@icoon
def cactus__bloem():
  d = cactus_basis('#cfe6f2')
  d.a(['.......II.II', '......IIIyIII'.replace('IIIyIII', 'IIIyIII'), '.......IyyyI', '......IIIyIII', '.......II.II'], 0)
  d.pts('I', (2, 3), (4, 3)); d.pts('y', (3, 3)); d.pts('I', (3, 2), (3, 4)); d.pts('m', (16, 2), (18, 2), (17, 1), (17, 3)); d.pts('y', (17, 2))
  return d


@icoon
def cactus__sombrero():
  d = cactus_basis('#cbebd3')
  d.a(['........kkkk', '.......kyyyyk', '.......krgrgk', '.kk...kyyyyyyk...kk', 'kyykkkyyyyyyyykkkyyk', '.kYryrYyrYryYrYrYyk'.replace('Yy', 'yY'), '..kkkkkkkkkkkkkkkk'], 0)
  d.put(7, 9, 'gjjjjg'); d.put(7, 10, 'jgkkgj')
  return d


@icoon
def cactus__kerst():
  d = cactus_basis('#e7daf6')
  d.pts('y', (9, 0), (10, 0), (8, 1), (9, 1), (10, 1), (11, 1), (9, 2), (10, 2), (8, 2), (11, 2)); d.pts('F', (9, 1))
  d.pts('r', (7, 4), (11, 5), (2, 7), (17, 6), (8, 12)); d.pts('y', (9, 4), (4, 6), (16, 8), (10, 11)); d.pts('l', (3, 9), (11, 12), (16, 5), (8, 5))
  d.rect(5, 14, 14, 14, 'r'); d.rect(6, 16, 13, 17, 'r'); d.rect(7, 18, 12, 18, 'r'); d.rect(9, 14, 10, 18, 'y')
  return d


@icoon
def paddenstoel():
  d = D('#cfe6f2')
  d.s(['......kkkk', '....kkrrww', '...krrrrww', '..krwwrrrr', '.krrwwrrrr', '.krrrrrrrr', 'krrrrrrwww',
       'kRwrrrrwww', 'kkRRRRRRRR', '.kkkkkkkkk', '....kuuuuu', '....kukuuu', '....kukuuu', '....kmuukk',
       '....kuuuuu', '.....kkkkk'], 2)
  d.a(['..g.....................'[:20], '.gg.g..........g.g..', 'gggggggggggggggggggg'], 17)
  for x in range(4, 16):
    if d.px[17][x] is None: pass
  return d


@icoon
def cursussen():
  d = D('#ffd9c2')
  def boek(x0, x1, y, c, donker):
    d.rect(x0, y, x1, y + 3, 'k'); d.rect(x0 + 1, y + 1, x1 - 1, y + 2, c); d.rect(x1 - 2, y + 1, x1 - 1, y + 2, 'u'); d.pts('Z', (x1 - 1, y + 2), (x1 - 2, y + 2)); d.rect(x0 + 1, y + 2, x1 - 3, y + 2, donker)
  boek(1, 17, 15, 'b', '7'); boek(3, 18, 12, 'r', 'R'); boek(2, 16, 9, 'g', 'G'); boek(4, 17, 6, 'P', 'p')
  d.pts('y', (4, 16), (5, 16), (6, 13), (7, 13), (5, 10)); d.pts('w', (7, 7), (8, 7), (9, 7), (10, 7))
  # een kop koffie bovenop
  d.rect(7, 2, 12, 6, 'k'); d.rect(8, 3, 11, 5, 'w'); d.rect(8, 2, 11, 2, 'j'); d.pts('k', (13, 3), (14, 4), (13, 5)); d.pts('r', (9, 4), (10, 4))
  d.pts('M', (9, 0), (10, 1), (11, 0))
  return d


@icoon
def planeet():
  d = D('#b5c3ec')
  a = -.36
  def as_(x, y):
    u, v = x - 10, y - 10
    return u * math.cos(a) + v * math.sin(a), -u * math.sin(a) + v * math.cos(a)
  inring = lambda x, y: ell(0, 0, 10, 2.9)(*as_(x, y)) and not ell(0, 0, 7.6, 1.5)(*as_(x, y))
  d.vorm(inring, 'd')
  def bol(x, y):  # enkel wat voor de achterste helft van de ring ligt
    return ell(10, 10, 5.9, 5.9)(x, y)
  vol = d.vorm(bol, 'O')
  for x, y in vol:
    q = as_(x + .5, y + .5)[1]
    if -4 < q < -2.8 or q > 4: d.zet(x, y, 'S')
    if -1.6 < q < -.6: d.zet(x, y, 'o')
  for y in range(N):
    for x in range(N):
      p, q = as_(x + .5, y + .5)
      if ell(0, 0, 10, 2.9)(p, q) and q > 0.4 and not ell(0, 0, 7.6, 1.5)(p, q): d.zet(x, y, 'F' if q > 1.9 else 'd')
  voor = {(x, y) for y in range(N) for x in range(N) if d.px[y][x] in ('F', 'd')}
  for x, y in voor:
    for q in ((x, y + 1), (x, y - 1)):
      if q in vol and q not in voor: d.zet(q[0], q[1], 'k')
  d.pts('F', (8, 5), (7, 6))
  d.pts('w', (2, 2), (17, 17), (4, 17), (13, 1), (1, 7), (18, 13)); d.pts('y', (15, 18), (5, 1))
  return d


@icoon
def ufo():
  d = D('#a9b7e6')
  d.s(['.......kkk', '......kLLL', '.....kLLNN', '.....kLNkN', '.....kLNNN', '..kkkkkkkk', '.kcccccccc',
       'kcyccrccyc', '.kssssssss', '..kkkkkkkk', '.....FFFFF', '.....FFFFF', '....FFFFFF', '....FFFFFF',
       '...FFFFFFF', '...FFFFFFF', '...FFFFFFF', '..FFFFFFFF', 'gggggggggg'], 1)
  d.a(['.......kz.zzzz', '......mzzkkzzzk', '.........zkzz.k', '.........k..k'], 13)
  d.pts('w', (1, 2), (17, 1), (18, 12), (1, 13), (3, 4)); d.pts('G', (2, 19), (9, 19), (15, 19))
  return d


@icoon
def astronaut():
  d = D('#b5c3ec')
  d.s(['......kkkk', '....kkwwww', '...kwwwwww', '..kwwkkkkk', '..kwkBBBBB', '.kkwkBBBBB', '.kckkBBBBB',
       '.kckkBBBBB', '.kkwkBBBBB', '..kwwkkkkk', '...kcwwwww', '..kkkkkkkk', '.kwwwwwwww', '.kwwkwwkkk',
       'kwwwkwwkrb', 'kwwwkwwkkk', 'kwwckwwwww', 'kcckkcwwww', 'kkkkkcwwww'], 1)
  d.pts('l', (6, 6), (7, 5), (6, 7)); d.pts('w', (12, 6), (9, 8)); d.pts('y', (13, 9), (12, 8)); d.pts('O', (8, 9), (9, 9))
  d.pts('w', (1, 2), (18, 3)); d.pts('y', (17, 1))
  return d


@icoon
def ninja():
  d = D('#f5cfc9')
  d.s(['......kkkk', '....kkXXXX', '...kXXXXXX', '..kXXXXXXX', '..krrrrrrr', '..kRrrrrrr', '..kXtttttt',
       '..kXkktttt', '..kXtwkttt', '..kXtttttt', '..kXXXXXXX', '..kXXXXXXX', '...kXXXXXX', '....kkkXXX',
       '..kkXXkkkk', '.kXXXXXkXX', '.kXXXXXXkX', '.kXXXXXXXk'], 2)
  d.pts('r', (18, 5), (19, 4), (18, 7), (19, 8)); d.pts('R', (18, 6)); d.pts('c', (9, 6), (10, 6), (9, 7), (10, 7), (8, 6), (11, 6))
  return d


@icoon
def tovenaar():
  d = D('#cbebd3')
  d.s(['.........k', '........kp', '........kp', '.......kpp', '......kppp', '......kppp', '.....kpppp',
       '.kkkkooooo', 'kPpppppppp', '.kkkkkkkkk', '...kzttttt', '...kztkttt', '...kzmkttU', '..kzzzzzUU',
       '..kzzzzzzz', '...kzzzzkk', '...kzzZzzz', '....kzzzzZ', '.....kkzzz', '.......kkk'])
  d.pts('y', (10, 3), (8, 5), (12, 5), (9, 6), (3, 8)); d.pts('y', (16, 8)); d.pts('F', (10, 7))
  d.pts('y', (16, 2), (17, 3), (15, 3), (16, 4), (2, 3), (3, 14 - 9)); d.pts('w', (16, 3))
  return d


def sneeuwman_basis(bg, hoed=True):
  d = D(bg)
  d.s(['.....kkkkk', '....kzzzzz', '....kzzzzz', '....kzzkzz', '....kzzzzz', '.....kzzkk', '....krrrrr',
       '....kRrrRr', '...kzzzzzz', '..kzzzzzzk', '..kzzzzzzz', '..kzzzzzzk', '..kZzzzzzz', '...kZZzzzz',
       'wwwwkkkkkk', 'wwwwwwwwww'], 4)
  if hoed:
    d.s(['......kkkk', '......kXXX', '......kXXX', '......krrr', '....kkkkkk'], 0)
  d.put(9, 8, 'OOOO'); d.put(9, 9, 'zzz')
  d.lijn(2, 12, 0, 9, 'n'); d.lijn(17, 12, 19, 9, 'n'); d.pts('n', (0, 11), (19, 11))
  d.rect(13, 11, 14, 14, 'r'); d.pts('R', (13, 14), (14, 14))
  return d


@icoon
def sneeuwman():
  d = sneeuwman_basis('#b9d4f0')
  d.pts('w', (2, 2), (17, 1), (15, 5), (1, 6), (18, 5), (4, 0))
  return d


@icoon
def sneeuwman__smelt():
  d = D('#ffe08a')
  d.a(['..........kkkk', '..........kXXXk', '.........kXXXk', '.........krrrk', '.......kkkkkkkk',
       '......kzzzzzzk', '.....kzzkzzkzzk', '.....kzzzzOOOzk', '.....kzzzkkzzzk', '....krrrrrrrrrk', '...kzRrrRrrRrzzk',
       '..kzzzzkzzzzzzzk', '.llzzzzzzzzzzzzll', 'lllllZzzzzzzzllllll', 'llLLlllllllllllLLlll', '.llllllllllllllllll'], 3)
  d.lijn(1, 14, 0, 12, 'n'); d.lijn(17, 14, 18, 11, 'n'); d.pts('n', (19, 13))
  d.rect(0, 0, 3, 3, 'o'); d.zet(3, 3, None); d.pts('o', (5, 1), (1, 5), (4, 4))
  return d


@icoon
def sneeuwman__zomer():
  d = sneeuwman_basis('#ffd9c2', False)
  d.s(['......kkkk', '.....kdddd', '.....kIIII', '..kkkkkkkk', '..kddddddd', '...kkkkkkk'], 0)
  d.put(5, 6, 'zzzzzzzzzz'); d.put(4, 6, 'k'); d.put(15, 6, 'k'); d.put(4, 7, 'k'); d.put(15, 7, 'k')
  d.put(5, 7, 'xxxxzxxxxx'); d.put(5, 7, 'xLxxxxLxxx'); d.put(5, 8, '.xxxzzxxx.'); d.put(5, 9, 'zzzzOOOzzz')
  d.put(4, 10, 'kIyIbIyIbIyk'); d.put(4, 11, 'kybIyIbIyIbk'); d.put(9, 12, 'Iy')
  d.rect(13, 12, 14, 14, 'z')
  d.rect(0, 18, 19, 19, 'd'); d.pts('D', (3, 19), (9, 19), (15, 19)); d.rect(4, 18, 15, 18, 'k')
  return d


@icoon
def pompoen():
  d = D('#d9c7ee')
  d.s(['..........', '....kkkkkk', '..kkOOSOOO', '.kOOOSOOOO', '.kOOOkOOOO', 'kOOOkykOOO', 'kOOkyyykOO',
       'kOOkkkkkOk', 'kOSOOOOOOO', 'kOSkOOOOOO', 'kOkykkkkkk', 'kOOkyykyyk', 'kSOOkyyyyy', '.kOOOkkkkk', '.kSOOOSOOO',
       '..kkSOOSOO', '....kkkkkk'], 2)
  d.a(['..........kkk', '.........kgGk', '.........kgk', '........kgGk'], 0)
  return d


@icoon
def spelcomputer():
  d = D('#cbebd3')
  d.rect(4, 0, 15, 19, 'k'); d.rect(3, 1, 16, 18, 'k'); d.rect(4, 1, 15, 18, 'P'); d.rect(4, 18, 15, 18, 'p'); d.rect(15, 1, 15, 18, 'p')
  d.rect(5, 2, 14, 9, 'k'); d.rect(6, 3, 13, 8, 'f')
  d.put(7, 4, 'e.ee.e'); d.put(7, 4, 'e....e'); d.put(7, 5, 'e....e'); d.put(7, 7, '.eeee'); d.put(7, 6, 'e....e'); d.zet(7, 4, 'f'); d.zet(12, 4, 'f'); d.zet(7, 6, 'e'); d.zet(12, 6, 'e')
  d.put(7, 4, 'e....e'); d.put(7, 6, 'fe..ef'); d.put(7, 7, 'ffeeff')
  d.rect(6, 12, 6, 14, 'k'); d.rect(5, 13, 7, 13, 'k')
  d.rect(12, 11, 13, 12, 'y'); d.rect(10, 13, 11, 14, 'r')
  d.pts('k', (8, 16), (9, 16), (11, 16), (12, 16))
  return d


@icoon
def fiets():
  d = D('#fff1b8')
  for cx in (4.5, 15.5):
    d.vorm(lambda x, y: 2.9 <= math.hypot(x - cx, y - 13.5) <= 4.4, 'k', None)
    d.pts('M', (int(cx), 13)); d.pts('M', (int(cx), 11), (int(cx), 15), (int(cx) - 2, 13), (int(cx) + 2, 13))
  d.lijn(4, 13, 7, 7, 'r'); d.lijn(4, 13, 9, 13, 'r'); d.lijn(9, 13, 7, 7, 'r'); d.lijn(9, 13, 14, 7, 'r'); d.lijn(7, 7, 14, 7, 'r')
  d.lijn(15, 13, 13, 5, 'r')
  d.rect(5, 5, 9, 5, 'k'); d.zet(7, 6, 'k'); d.lijn(12, 4, 16, 4, 'k'); d.zet(16, 5, 'k')
  d.rect(14, 5, 18, 8, 'n'); d.rect(14, 5, 18, 5, 'J'); d.pts('J', (15, 7), (17, 7)); d.pts('g', (15, 4), (17, 3), (17, 4)); d.pts('r', (15, 3), (16, 4)); d.pts('y', (18, 4))
  d.pts('k', (9, 13), (9, 14), (10, 15), (11, 15), (8, 12), (7, 12)); d.rect(0, 18, 19, 18, 'M')
  return d


@icoon
def cassette():
  d = D('#ffd9d0')
  d.rect(1, 4, 18, 15, 'k'); d.rect(2, 3, 17, 16, 'k'); d.rect(2, 4, 17, 15, 'B')
  d.rect(3, 5, 16, 12, 'u'); d.rect(3, 5, 16, 5, 'O'); d.rect(3, 6, 16, 6, 'y'); d.rect(3, 12, 16, 12, 'g'); d.rect(3, 11, 16, 11, 'l')
  d.rect(4, 7, 15, 10, 'k')
  for x in (5, 12): d.rect(x, 7, x + 2, 9, 'w'); d.zet(x + 1, 8, 'k')
  d.rect(9, 9, 10, 9, 'w')
  d.pts('k', (6, 8), (13, 8))
  d.rect(5, 14, 14, 16, 'k'); d.rect(6, 14, 13, 15, 's'); d.pts('c', (7, 15), (12, 15), (3, 14), (16, 14))
  return d


@icoon
def discobal():
  d = D('#d9c7ee')
  d.rect(9, 0, 10, 2, 'X'); d.rect(8, 2, 11, 2, 'k')
  vol = d.vorm(ell(10, 10.5, 7.3, 7.3), 'c')
  tint = 'clwcPlmcwlcI'
  for x, y in vol:
    i, j = (x - 2) // 3, (y - 3) // 3
    d.zet(x, y, tint[(i * 5 + j * 7) % len(tint)])
    if (x - 2) % 3 == 2 or (y - 3) % 3 == 2: d.zet(x, y, '8' if x + y < 21 else 'Q')
  d.pts('w', (6, 6), (7, 6), (6, 7), (1, 4), (18, 5), (2, 16), (17, 17), (0, 4), (2, 4), (1, 3), (1, 5)); d.pts('y', (18, 14), (17, 1), (3, 0))
  return d


if __name__ == '__main__':
  for naam, teken in ALLE.items():
    d = teken()
    im = Image.new('RGB', (N, N), d.bg)
    for y in range(N):
      for x in range(N):
        if d.px[y][x]:
          h = KLEUR[d.px[y][x]]
          im.putpixel((x, y), tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)))
    im.save(os.path.join(HERE, 'avatars', naam + '.png'))
  print(len(ALLE), 'tekeningen in', os.path.join(HERE, 'avatars'))
