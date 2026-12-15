"""Nieuwe dieren voor de winkel (december 2026): `python3 scripts/blokken/dieren.py`.

Een wilde eend (woerd en vrouwtje) naast de badeend, een panda, een bij, een schildpad en
Meimei (15 december 2026, op vraag van een student naar haar eigen tekening): een grijze kat
van voren, met strepen, donkere oorpuntjes en een pootafdruk op haar buik.
De panda en de bij zijn op 12 december 2026 opnieuw getekend: de panda leek een alien, want
zijn vlekken liepen schuin naar binnen. Hij kreeg er twee tekeningen bij (met bamboe, en over
de rand), die wie de panda heeft zelf kiest (`STUDY_AVATAR_VARIANTS` in het contract).
Zelfde stijl als de andere dieren in `avatars/`: 20 pixels, een pastel vlak, vlakke kleuren
en enkel een donkere lijn waar dat de vorm leesbaar maakt. `maak.py` vergroot ze daarna.
"""
import math, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(__file__))
from richtingen import Doek, INK

INK.update({
  'e': '#1f6b47', 'E': '#3aa874', 'Y': '#d9c23f', 'C': '#e4e6ec', 'q': '#8d8178', 'Q': '#6e625a',
  'h': '#c9a77c', 'H': '#9c7a52', 'j': '#5b3d26', 'O': '#ef7d2a', 'v': '#7fb069', 'V': '#557f42',
  'z': '#f4f4f2', 'Z': '#d8d8d4', 'x': '#24242c',
  'X': '#3a3a46', 'L': '#c9e6fa', 'u': '#fffbe8', 'f': '#7fc48a',
})


def ellips(cx, cy, rx, ry):
  return lambda x, y: ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1


def poten(d):
  # Oranje poten met zwemvliezen, onder het lijf
  for x in (8, 11):
    d.zet(x, 16, 'O'); d.zet(x, 17, 'O')
    d.zet(x - 1, 18, 'O'); d.zet(x, 18, 'O'); d.zet(x + 1, 18, 'O')


def woerd():
  # Van opzij, naar rechts: groene kop, witte halsring, bruine borst, grijs lijf, zwarte krul
  d = Doek('#cfe6f2')
  poten(d)
  d.vorm(ellips(9, 12.4, 6.6, 3.4), 'C', None)
  d.vorm(ellips(8.2, 11.6, 4.8, 1.9), 'q', None)  # de vleugel
  for x in range(5, 8):
    d.zet(x, 12, 'b')  # de blauwe spiegel
  d.vorm(ellips(14.2, 11.8, 2.6, 2.8), 'n', None)  # de bruine borst
  d.vorm(ellips(2.6, 11.0, 1.6, 1.4), 'k', None)  # de staart
  d.zet(1, 9, 'k'); d.zet(2, 9, 'k')  # het krulletje
  d.zet(3, 13, 'w'); d.zet(2, 12, 'w')
  d.rect(11, 6, 14, 9, 'e')  # de hals
  for x in range(11, 15):
    d.zet(x, 9, 'w')  # de witte halsring
  d.vorm(ellips(13.6, 5.0, 2.7, 2.4), 'e', None)  # de kop
  d.zet(12, 4, 'E'); d.zet(13, 3, 'E'); d.zet(12, 5, 'E')  # de glans op de kop
  d.zet(14, 4, 'k')  # het oog
  for x in range(16, 19):
    d.zet(x, 6, 'Y')
  d.zet(16, 5, 'Y'); d.zet(17, 5, 'Y')
  d.zet(18, 5, 'k')  # de nagel van de snavel
  return d


def eendvrouw():
  # Hetzelfde silhouet, gespikkeld bruin, met een oranje snavel en een donkere oogstreep
  d = Doek('#f3e3c6')
  poten(d)
  vol = d.vorm(ellips(9, 12.4, 6.6, 3.4), 'h', None)
  for x, y in vol:
    if (x + 2 * y) % 4 == 0:
      d.zet(x, y, 'H')  # de spikkels
  for x, y in vol:
    if ((x - 8.2) / 4.8) ** 2 + ((y + .5 - 11.6) / 1.9) ** 2 <= 1:
      d.zet(x, y, 'H' if (x + y) % 3 else 'j')  # de vleugel, donkerder geschubd
  for x in range(5, 8):
    d.zet(x, 12, 'b')
  d.vorm(ellips(2.6, 11.4, 1.6, 1.3), 'H', None)
  d.rect(11, 6, 14, 9, 'h')
  for y in range(6, 10):
    d.zet(12 + (y % 2), y, 'H')
  d.vorm(ellips(13.6, 5.0, 2.7, 2.4), 'h', None)
  d.zet(12, 3, 'H'); d.zet(13, 3, 'H'); d.zet(14, 3, 'H')  # de kruin
  for x in range(12, 17):
    d.zet(x, 5, 'H')  # de oogstreep
  d.zet(14, 4, 'k')
  for x in range(16, 19):
    d.zet(x, 6, 'O')
  d.zet(16, 5, 'O'); d.zet(17, 5, 'j')  # oranje snavel met een donker zadel
  d.zet(18, 5, 'O')
  return d


def panda():
  # Van voren, de kop: vlekken die naar buiten hangen zoals bij een echte panda (naar binnen
  # werd het een alien), een glimlicht in elk oog, een neus en een lachje
  d = Doek('#d6ecd2')
  d.ascii([
    '....................',
    '....................',
    '...xxx........xxx...',
    '..xxxxx......xxxxx..',
    '..xxxxxzzzzzzxxxxx..',
    '..xxxzzzzzzzzzzxxx..',
    '...xzzzzzzzzzzzzx...',
    '...zzzzzzzzzzzzzz...',
    '..zzzzzzzzzzzzzzzz..',
    '.zzzzzzxzzzzxzzzzzz.',
    '.zzzzzxxxzzxxxzzzzz.',
    '.zzzzxxwxzzxwxxzzzz.',
    '.zzzxxxxxzzxxxxxzzz.',
    '.zzzxxxxzzzzxxxxzzz.',
    '.zzzzxxzxxxxzxxzzzz.',
    '..zmmzzzzxxzzzzmmz..',
    '..zzzzzzXzzXzzzzzz..',
    '...ZzzzzzXXzzzzzZ...',
    '.....ZZZZZZZZZZ.....',
    '....................',
  ])
  return d


def panda_bamboe():
  # Het hele lijf, zittend, met een stengel bamboe in de poot
  d = Doek('#d6ecd2')
  d.ascii([
    '..................f.',
    '....xx........xx.gf.',
    '...xxxxzzzzzzxxxxgf.',
    '....xzzzzzzzzzzx.gf.',
    '....zzzzzzzzzzzz.GGf',
    '...zzzzxzzzzxzzzzgff',
    '...zzzxxxzzxxxzzzgf.',
    '...zzxxwxzzxwxxzzgf.',
    '...zzxxxxzzxxxxzzgf.',
    '...zmxxzzxxzzxxmzGG.',
    '....zzzzzzzzzzzz.gf.',
    '....xxxxxxxxxxxx.gf.',
    '...xxxxxxxxxxxxxxgf.',
    '...xxxzzzzzzzzxxxxx.',
    '...xxzzzzzzzzzzxxxx.',
    '...xxzzzzzzzzzzx.GG.',
    '..xxxxzzzzzzzzxxxgf.',
    '.xxXXxxZZZZZZxxXXxf.',
    '.xxxxxx......xxxxxx.',
    '....................',
  ])
  return d


def panda_gluurt():
  # Gluurt over de rand van een plank, met zijn pootjes erover
  d = Doek('#cfe8d8')
  d.ascii([
    '....................',
    '....................',
    '....................',
    '...xxx........xxx...',
    '..xxxxx......xxxxx..',
    '..xxxxxzzzzzzxxxxx..',
    '..xxxzzzzzzzzzzxxx..',
    '...zzzzzzzzzzzzzz...',
    '..zzzzzzzzzzzzzzzz..',
    '..zzzzzxzzzzxzzzzz..',
    '.zzzzzxxxzzxxxzzzzz.',
    '.zzzzxxwxzzxwxxzzzz.',
    '.zzzxxxxxzzxxxxxzzz.',
    '.zzzxxxxzzzzxxxxzzz.',
    '.zmmzxxzxxxxzxxzmmz.',
    '.zzzzzzzzxxzzzzzzzz.',
    '.zxxxxzzXzzXzzxxxxz.',
    'txxxxxxtttttttxxxxxx',
    'nnxXxXnnnnnnnnnXxXxn',
    'nnnnnnnnnnnnnnnnnnnn',
  ])
  return d


def bij():
  # Vliegend, van opzij naar rechts: gestreept lijf, twee vleugels, een stippelspoor erachter
  d = Doek('#fff1b8')
  d.ascii([
    '....................',
    '....................',
    '........bb.bbb......',
    '.......bLLbuuub.....',
    '......bLLbuuuuub....',
    '.....bLLLbuuuuub....',
    '.....bLLLbuuuuub.kk.',
    '......bLkkkkuuub.k..',
    '......kkkyykkkb.k...',
    '.....kykkyykyykkk...',
    '....kyykkyykykkkwk..',
    '...kyyykkyykykkkwk..',
    '...kyyykkyykykkkkk..',
    '..kkyyykkyykyykkk...',
    '....kyykkyykyyyk....',
    '...o.kykkyykyyk.....',
    '.o...okkkyykkk......',
    '........kkkk.k......',
    '....................',
    '....................',
  ])
  return d


def schildpad():
  # Van opzij, naar rechts (opnieuw getekend, december 2026): een bolle groene schaal met
  # donkere naden tussen de platen, een gele rand, een kop met een oog, pootjes en een staartje.
  d = Doek('#d9eef0')
  for x in (4, 12):
    d.rect(x, 14, x + 2, 16, 'v')
    d.rect(x - 1, 16, x + 2, 16, 'V')
  d.vorm(ellips(1.8, 13.2, 1.4, .8), 'v', None)  # het staartje
  d.rect(15, 11, 16, 13, 'v')  # de hals
  d.vorm(ellips(17.2, 10.6, 2.3, 1.9), 'v')  # de kop
  d.zet(17, 10, 'k')
  d.zet(18, 11, 'V')
  schaal = d.vorm(lambda x, y: ((x - 9) / 7.4) ** 2 + ((y - 13) / 8.2) ** 2 <= 1 and y < 13, 'E')
  for x, y in schaal:
    rij = 0 if y < 8 else 1 if y < 11 else 2
    if y in (8, 11) or (x + (2 if rij == 1 else 0)) % 4 == 0:
      d.zet(x, y, 'e')
  d.rect(2, 13, 16, 13, 'Y')
  d.zet(1, 13, 'k'); d.zet(17, 13, 'k')
  d.rect(2, 14, 16, 14, 'k')
  for x in (4, 5, 6, 12, 13, 14):
    d.zet(x, 14, 'v')
  d.centreer()
  return d

def meimei():
  # Van voren, zittend: lichtgrijs met donkere strepen op het voorhoofd en de wangen, zwarte
  # oorpuntjes, grote ogen met een glimlicht, een witte buik met een pootafdruk
  INK.update({'i': '#dcdde3', 'I': '#b3b5c0', 'D': '#6b6d78'})
  d = Doek('#cfe0ee')
  d.ascii([
    '....................',
    '..xx............xx..',
    '..xDD..........DDx..',
    '..xDID........DIDx..',
    '..DIiIDDDDDDDDIiID..',
    '..DiiiiDiDDiDiiiiD..',
    '..DiiiiiiDDiiiiiiD..',
    '.DDiixwiiiiiixwiiDD.',
    '..DiixxiiiiiixxiiD..',
    '.DDiiiiiixxiiiiiiDD.',
    '..DiiiiiiDDiiiiiiD..',
    '...DiiiiDiiDiiiiD...',
    '....DIIIIIIIIIID....',
    '...DiDiiiiiiiiDiD...',
    '..DDiiizzzzzziiiDD..',
    '..DiiiizxzzxziiiiD..',
    '..DDiiixzxxzxiiiDD..',
    '..DiiiizxxxxziiiiD..',
    '..DiiiIzzxxzzIiiiD..',
    '..DiiiIiiDDiiIiiiD..',
  ])
  return d

ALLE = {'woerd': woerd, 'eendvrouw': eendvrouw, 'panda': panda, 'panda-bamboe': panda_bamboe, 'panda-gluurt': panda_gluurt,
        'bij': bij, 'schildpad': schildpad, 'meimei': meimei}

if __name__ == '__main__':
  for naam, teken in ALLE.items():
    teken().bewaar(naam)
  print(len(ALLE), 'dieren in', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'avatars'))
