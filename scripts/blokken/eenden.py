"""Andere tekeningen van de eenden (18 december 2026): `python3 scripts/blokken/eenden.py`.

Wie de badeend heeft, kiest ook de eend met een zonnebril, als piraat of als cowboy. Wie een
wilde eend heeft (de woerd of het vrouwtje), kiest ook de heer, de piloot of de koning. Het zijn
varianten zoals de panda's (`STUDY_AVATAR_VARIANTS` in het contract): je koopt de gewone, de
rest hoort erbij. Gekozen uit vijftien voorstellen per eend
(https://claude.ai/artifact/3tT9VwNuQH1xStv3AL4UxH en https://claude.ai/artifact/RUky7qP7URfgFEHz429wNx).

De badeend is hier opnieuw getekend, met een schaduw en een glimlicht; de gewone `eend.png`
blijft zoals ze is. De wilde eenden bouwen op `woerd` en `eendvrouw` uit `dieren.py`, zodat
elk accessoire op allebei past. Schrijft naar `avatars/` als `eend-cowboy.png` enzovoort;
`maak.py` vergroot ze en `status.py` kent ze daarna als `eend.cowboy`.
"""
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image
import dieren
from richtingen import INK, N

HERE = os.path.dirname(os.path.abspath(__file__))

# ── De badeend, van voren ───────────────────────────────────────────────
# Een eigen palet: de letters van `richtingen.py` en `dieren.py` betekenen hier iets anders.
BAD = {
  'y': '#ffd23f', 'h': '#fff0a0', 'Y': '#eab22a', 'D': '#f08a2c', 'd': '#cf6a1c',
  'k': '#0e1a36', 'w': '#ffffff', 'l': '#8cc6f0', 'L': '#c9e6fa', 'x': '#24242c',
  'r': '#d5453a', 'g': '#f5b81c', 'G': '#b9801a', 'Q': '#8a5a12', 'n': '#8a5a3b', 'H': '#f1e6c8',
}

BADEEND = [
  '....................',
  '....................',
  '....................',
  '....................',
  '.......yyyyyy.......',
  '......yhhyyyyy......',
  '.....yhyyyyyyyy.....',
  '.....ywkyyyywky.....',
  '.....ykkyyyykkY.....',
  '.....yyDDDDDDyY.....',
  '.....yDDDDDDDDY.....',
  '......YddddddY......',
  '....yyyyyyyyyyyy....',
  '...yhyyyyyyyyyyyY...',
  '..yhyyyyyyyyyyyyYY..',
  '..yyYyyyyyyyyyyYYY..',
  '...YYYYYYYYYYYYYY...',
  '..llllllllllllllll..',
  '..llLLllllllllLLll..',
  '....................',
]


class Bad:
  def __init__(self, bg):
    self.bg = bg
    self.px = [[None if c == '.' else c for c in rij] for rij in BADEEND]

  def put(self, x, y, s):
    for i, c in enumerate(s):
      if c != '.':
        self.px[y][x + i] = c

  def bewaar(self, naam):
    im = Image.new('RGB', (N, N), self.bg)
    for y in range(N):
      for x in range(N):
        if self.px[y][x]:
          im.putpixel((x, y), kleur(BAD[self.px[y][x]]))
    im.save(os.path.join(HERE, 'avatars', naam + '.png'))


def kleur(h):
  return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def zonnebril():
  d = Bad('#ffd3b4')
  d.put(4, 6, 'xxxxxxxxxxxx')
  d.put(5, 7, 'xLxx'); d.put(11, 7, 'xLxx')
  d.put(6, 8, 'xxx'); d.put(11, 8, 'xxx')
  return d


def piraat():
  # Een hoed met gekruiste beenderen, een ooglap met een band en een gouden oorring
  d = Bad('#d2e7ee')
  d.put(8, 0, 'xxxx')
  d.put(6, 1, 'xxwxxwxx')
  d.put(5, 2, 'xxxxwwxxxx')
  d.put(3, 3, 'gxxxxwxxwxxxxg')
  d.put(4, 4, 'gggggggggggg')
  d.put(5, 7, 'xxx'); d.put(5, 8, 'xxx')
  d.put(8, 6, 'x'); d.put(9, 5, 'x')
  d.put(4, 9, 'x')
  d.put(14, 10, 'g'); d.put(14, 11, 'G')
  return d


def cowboy():
  # Een hoed met een deuk en een omgekrulde rand, en een rode bandana met witte stippen
  d = Bad('#f3dcc0')
  d.put(7, 1, 'nn..nn')
  d.put(7, 2, 'nnHnnn')
  d.put(7, 3, 'QQQQQQ')
  d.put(2, 3, 'n'); d.put(17, 3, 'n')
  d.put(3, 4, 'nnnnnnnnnnnnnn')
  d.put(5, 12, 'rrrrrrrrrr')
  d.put(7, 13, 'rwrrwr')
  d.put(8, 14, 'rrrr')
  d.put(9, 15, 'rr')
  return d


# ── De wilde eend, van opzij ────────────────────────────────────────────
INK.update({'1': '#f5b81c', '2': '#9a6512', '6': '#6b4226', 'T': '#7fe6f0'})


def put(d, x, y, s):
  for i, c in enumerate(s):
    if c != '.' and 0 <= x + i < N and 0 <= y < N:
      d.px[y][x + i] = c


def piloot(d):
  # Een leren muts met oorflap, de vliegbril omhoog, en een rode sjaal die naar achter waait
  put(d, 11, 3, '66666')
  put(d, 11, 4, '66'); put(d, 11, 5, '6'); put(d, 11, 6, '6')
  put(d, 12, 2, 'cTTc'); put(d, 12, 1, '.cc')
  put(d, 8, 8, 'rrrrrrr')
  put(d, 4, 7, 'rrrrRr')
  put(d, 3, 6, 'rr')


def heer(d):
  # Een hoge hoed, een gouden monocle met een kettinkje, en een strikje op een witte kraag
  put(d, 12, 0, 'xxx'); put(d, 12, 1, 'xxx'); put(d, 12, 2, 'rrr')
  put(d, 11, 3, 'xxxxx')
  put(d, 13, 4, '1'); put(d, 15, 4, '1'); put(d, 14, 5, '1'); put(d, 13, 5, '1')
  put(d, 13, 6, '1'); put(d, 13, 7, '1')
  put(d, 11, 9, 'w'); put(d, 12, 9, 'rRr')


def koning(d):
  # Een gouden kroon met juwelen, en de vleugel wordt een rode mantel met een kraag van hermelijn
  put(d, 11, 0, '1.1.1')
  put(d, 11, 1, '11111')
  put(d, 11, 2, '2r2b2')
  mantel = {'q': 'r', 'Q': 'R', 'H': 'r', 'j': 'R'}
  for y in range(9, 14):
    for x in range(0, 12):
      d.px[y][x] = mantel.get(d.px[y][x], d.px[y][x])
  for x in range(4, 11):
    if d.px[9][x] or d.px[10][x]:
      put(d, x, 9, 'k' if x % 3 == 0 else 'w')


BADEENDEN = {'zonnebril': zonnebril, 'piraat': piraat, 'cowboy': cowboy}
WILDE = {'heer': ('#e9e0d0', heer), 'piloot': ('#fde7c8', piloot), 'koning': ('#f5e3c4', koning)}

if __name__ == '__main__':
  for naam, teken in BADEENDEN.items():
    teken().bewaar('eend-' + naam)
  for eend, basis in (('woerd', dieren.woerd), ('eendvrouw', dieren.eendvrouw)):
    for naam, (bg, teken) in WILDE.items():
      d = basis()
      d.bg = bg
      teken(d)
      d.bewaar(eend + '-' + naam)
  print(len(BADEENDEN) + 2 * len(WILDE), 'eenden in', os.path.join(HERE, 'avatars'))
