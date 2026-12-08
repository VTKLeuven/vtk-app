"""De avatars die je niet koopt maar verdient (december 2026): `python3 scripts/blokken/verdiend.py`.

Zes figuren voor de zes grote bouwwerken (wie er een afwerkt, krijgt die avatar) en twee
verborgen dieren, voor wie opvallend studeert: de vleermuis en de egel. Welke regel wat
geeft, staat op de site (`lib/app-api/studyEarned.ts`). Zelfde stijl en grootte als
`richtingen.py`; `maak.py` vergroot ze daarna, zoals alle avatars.
"""
import math, os
from richtingen import Doek, INK, HERE

INK.update({
  'h': '#e9c9a0', 'H': '#d4ac7e', 'a': '#a3a9b5', 'A': '#7c8290', 'e': '#6b4429', 'f': '#3f8a63',
  'x': '#2b2633', 'X': '#5a4f6b', 'q': '#f2e2c4', 'z': '#a9784c', 'Z': '#7a5233',
})


def bibliothecaris():
  # De Universiteitsbibliotheek: een knot, een leesbril en een boek tegen de borst.
  d = Doek('#d6ead0')
  d.ascii([
    '....................',
    '........aaaa........',
    '.......aAaaAa.......',
    '........aaaa........',
    '.....aaaaaaaaaa.....',
    '....aaaaaaaaaaaa....',
    '....aahhhhhhhhaa....',
    '....ahhhhhhhhhha....',
    '...ahkkkkhhkkkkha...',
    '...ahkwlkkkkwlkha...',
    '...ahkkkkhhkkkkha...',
    '....ahhhhhhhhhha....',
    '....hhhhhHHhhhhh....',
    '....hhhhhrrhhhhh....',
    '.....hhhhhhhhhh.....',
    '......hhhhhhhh......',
    '.....fffwwwwfff.....',
    '...ffffffffffffff...',
    '..fffffBBBBBBfffff..',
    '..fffffByyyyBfffff..',
  ])
  return d


def chipingenieur():
  # imec: het pak van de clean room, met een bril en een mondmasker, en een chip op de borst.
  d = Doek('#d3dcf2')
  d.ascii([
    '....................',
    '.......wwwwww.......',
    '.....wwwwwwwwww.....',
    '....wwwwwwwwwwww....',
    '...wwwwwwwwwwwwww...',
    '...wwccccccccccww...',
    '...wwhhhhhhhhhhww...',
    '...wwBBBBBBBBBBww...',
    '...wwBlklBBlklBww...',
    '...wwBBBBBBBBBBww...',
    '...wwhhhhhhhhhhww...',
    '...wwbbbbbbbbbbww...',
    '...wwbbbbbbbbbbww...',
    '...wwwbbbbbbbbwww...',
    '...wwwwwwwwwwwwww...',
    '..wwwwwwwwwwwwwwww..',
    '..wwcwwwkkkkwwwcww..',
    '..wwcwwkkyykkwwcww..',
    '..wwcwwwkkkkwwwcww..',
    '..wwwwwwwwwwwwwwww..',
  ])
  return d


def arts():
  # Gasthuisberg: een voorhoofdsspiegel, een witte jas en een stethoscoop.
  d = Doek('#cde9e3')
  d.ascii([
    '....................',
    '........cccc........',
    '.......cwwwcc.......',
    '.....eeecccceee.....',
    '....eeeeeeeeeeee....',
    '....eeeeeeeeeeee....',
    '....ehhhhhhhhhhe....',
    '....hhhhhhhhhhhh....',
    '....hhhhhhhhhhhh....',
    '....hhkkhhhhkkhh....',
    '....hhhhhhhhhhhh....',
    '....hhhhhHHhhhhh....',
    '....hhhhrrrrhhhh....',
    '.....hhhhhhhhhh.....',
    '......hhhhhhhh......',
    '.....wwwhhhhwww.....',
    '...wwwwlwhhwlwwww...',
    '..wwwwswllllwswwww..',
    '..wwwwswllllwswwww..',
    '..wwwwwssssssswwww..',
  ])
  return d


def cafebaas():
  # De Oude Markt: een snor, een schort en een pint die net getapt is.
  d = Doek('#f5dfc4')
  d.ascii([
    '....................',
    '....................',
    '....................',
    '......hhhhhhhh......',
    '.....hhhhhhhhhh.....',
    '....nhhhhhhhhhhn....',
    '....nhhhhhhhhhhn....',
    '....nhnnhhhhnnhn....',
    '....hhhhhhhhhhhh....',
    '....hhkkhhhhkkhh....',
    '....hhhhhHHhhhhh....',
    '....hhnnnnnnnnhh....',
    '....hhnnnhhnnnhh....',
    '.....hhhrrrrhhh.....',
    '......hhhhhhhh.www..',
    '....RRRhhhhhhRRwwww.',
    '...RRRwwwwwwRRRkyyk.',
    '..RRRRwwwwwwRRRkyyk.',
    '..RRRRwwwwwwRRRkyyk.',
    '..RRRRwwwwwwRRRkkkk.',
  ])
  return d


def kasteelheer():
  # Het kasteel van Arenberg: een hoed met een veer, een baard en een plooikraag.
  d = Doek('#e4daf2')
  d.ascii([
    '..............w.....',
    '.............ww.....',
    '......ppppppww......',
    '.....pppppppppp.....',
    '...pppppppppppppp...',
    '....eeeeeeeeeeee....',
    '....ehhhhhhhhhhe....',
    '....ehhhhhhhhhhe....',
    '....hhkkhhhhkkhh....',
    '....hhhhhHHhhhhh....',
    '....hhheeeeeehhh....',
    '....hheeerreeehh....',
    '.....heeeeeeeeh.....',
    '......eeeeeeee......',
    '.......eeeeee.......',
    '...wcwcwcwcwcwcwc...',
    '..cwcwcwcwcwcwcwcw..',
    '..PPPPPPPyPPPPPPPP..',
    '..PPPPPPyPyPPPPPPP..',
    '..PPPPPPPyPPPPPPPP..',
  ])
  return d


def burgemeester():
  # Het stadhuis: grijs haar, een bril, en de sjerp in zwart, geel en rood.
  d = Doek('#f4e6bd')
  d.ascii([
    '....................',
    '....................',
    '....................',
    '.....aaaaaaaaaa.....',
    '....aaaaaaaaaaaa....',
    '....aaaaaaaaaaaa....',
    '....ahhhhhhhhhha....',
    '....hhhhhhhhhhhh....',
    '....hkkkkhhkkkkh....',
    '....hkwlkkkkwlkh....',
    '....hkkkkhhkkkkh....',
    '....hhhhhHHhhhhh....',
    '....hhhhrrrrhhhh....',
    '.....hhhhhhhhhh.....',
    '......hhhhhhhh......',
    '....BBBwwwwwwBBB....',
    '...BBBBBBwwBBBBBB...',
    '..BBBBBBBwwBBBBBBB..',
    '..BBBBBBBwwBBBBBBB..',
    '..BBBBBBBwwBBBBBBB..',
  ])
  for r in range(15, 20):
    x0 = 13 - 2 * (r - 15)
    for i, c in enumerate('kyr'):
      d.zet(x0 + i, r, c)
  return d


def vleermuis():
  # Vijf keer na middernacht begonnen: oren, vleugels open en twee tandjes.
  d = Doek('#d9d2ee')
  d.ascii([
    '....................',
    '....................',
    '....................',
    '......x......x......',
    '......xx....xx......',
    '......xmx..xmx......',
    '......xxxxxxxx......',
    'x....xxxxxxxxxx....x',
    'xx..xxwkxxxxwkxx..xx',
    'xXx.xxxxxxxxxxxx.xXx',
    'xXXxxxxxwxxwxxxxxXXx',
    'xXXXxxxxxxxxxxxxXXXx',
    'xXXXXxxxxxxxxxxXXXXx',
    'xXXXXXxxxxxxxxXXXXXx',
    '.xXXXXXxxxxxxXXXXXx.',
    '.xXXxXXXxxxxXXXxXXx.',
    '..xx.xXXxxxxXXx.xx..',
    '.....x..xxxx..x.....',
    '....................',
    '....................',
  ])
  return d


def egel():
  # Op een zondag voor half negen begonnen: stekels rondom en een zwart neusje.
  d = Doek('#e3edcf')
  for y in range(N):
    for x in range(N):
      dx, dy = x + .5 - 10, y + .5 - 11
      angle = math.atan2(dy, dx)
      reach = 8.3 + 1.1 * math.cos(angle * 9)
      if math.hypot(dx / 1.05, dy) < reach and y < 18:
        d.zet(x, y, 'Z' if (x * 3 + y) % 4 == 0 else 'z')
  d.vorm(lambda x, y: ((x - 10) / 4.6) ** 2 + ((y - 13) / 4.4) ** 2 < 1, 'q', None)
  d.vorm(lambda x, y: ((x - 10) / 2.2) ** 2 + ((y - 16.2) / 1.8) ** 2 < 1, 'q', None)
  for x, y in ((7, 12), (12, 12)):
    d.zet(x, y, 'k')
  for x, y in ((9, 16), (10, 16), (9, 17), (10, 17)):
    d.zet(x, y, 'k')
  d.zet(6, 14, 'm'); d.zet(13, 14, 'm')
  return d


N = 20
ALLE = dict(bibliothecaris=bibliothecaris, chipingenieur=chipingenieur, arts=arts, cafebaas=cafebaas,
            kasteelheer=kasteelheer, burgemeester=burgemeester, vleermuis=vleermuis, egel=egel)

if __name__ == '__main__':
  for naam, teken in ALLE.items():
    teken().bewaar(naam)
  print(len(ALLE), 'avatars in', os.path.join(HERE, 'avatars'))
