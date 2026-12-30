"""Tekent elke avatar van Samen blokken: `python3 scripts/blokken/avatars.py [sleutel ...]`.

Sinds 31 december 2026 staan alle tekeningen als tekst in `tekeningen/*.txt`: `gewoon.txt` heeft de
gewone avatars en de oudste stijlen, de rest een bestand per plank. Een tekening is een kop en
twintig rijen van twintig letters:

  @sleutel|naam|name|#achtergrond|letter=kleur letter=kleur

`.` is de achtergrond, een letter is een kleur uit `KLEUR` of uit de kop, en een rij van tien die
op `|` eindigt, wordt gespiegeld. `panda-bamboe` is de stijl `panda.bamboe` (`STUDY_AVATAR_VARIANTS`
in het contract). Dit schrijft `avatars/*.png`; draai daarna `vergroot.py` en `status.py`.
"""
import glob, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
KLEUR = {
  'k': '#0e1a36', 'w': '#ffffff', 'y': '#ffd23f', 'o': '#f0a32e', 'r': '#d5453a', 'R': '#a8322a', 'b': '#4d8fcb',
  'B': '#2b3b62', 'l': '#8cc6f0', 'p': '#6246a3', 'P': '#9a83d6', 'g': '#46a86b', 'G': '#2f7a4b', 's': '#4a5468',
  'c': '#c7ccd6', 'm': '#f39bb0', 'n': '#8a5a3b', 't': '#e3b98a', 'O': '#ef7d2a', 'z': '#f4f4f2', 'Z': '#d8d8d4',
  'x': '#24242c', 'X': '#3a3a46', 'L': '#c9e6fa', 'u': '#fffbe8', 'S': '#cf6a2e', 'T': '#94431c', 'a': '#f7b6c8',
  'I': '#d9668a', 'd': '#ecc072', 'D': '#b97f35', 'J': '#b08257', 'K': '#7d5634', 'M': '#9a9aa6', 'N': '#5fe07a',
  'U': '#ef7f6c', '7': '#335fae', 'f': '#8fd39a', 'j': '#5b3d26', 'F': '#fff0a0', 'Y': '#eab22a', 'C': '#e4e6ec',
  'Q': '#77778a', '6': '#6f8fb0', '8': '#92a3bb', '9': '#cfe08a', 'W': '#f08aa4', 'e': '#1f6b47', 'H': '#e8c39a',
  'h': '#f3d9b8', 'A': '#c98f62', 'q': '#3b4a7a', '1': '#a48b6b', '2': '#5e4a37', '3': '#e8d6b4', '4': '#c4442f',
  '5': '#ffe27a', 'v': '#2fa7a0', 'V': '#1d6f6c', 'E': '#ffb3a0', 'i': '#b8f0e0', '0': '#3a2a5e',
}


def lees(pad):
  blok = None
  for r in open(pad, encoding='utf8').read().split('\n'):
    if r.startswith('@'):
      if blok: yield blok
      sleutel, _, _, bg, eigen = r[1:].split('|')
      blok = (sleutel, bg, {**KLEUR, **{a: '#' + c for a, c in (q.split('=') for q in eigen.split())}}, [])
    elif r and not r.startswith('//') and blok:
      blok[3].append(r[:-1] + r[-2::-1] if r.endswith('|') else r)
  if blok: yield blok


def beeld(sleutel, bg, kleuren, rijen):
  assert len(rijen) == 20 and all(len(r) == 20 for r in rijen), (sleutel, len(rijen), [len(r) for r in rijen])
  rgb = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))
  im = Image.new('RGB', (20, 20), bg)
  for y, r in enumerate(rijen):
    for x, c in enumerate(r):
      if c != '.':
        im.putpixel((x, y), rgb(kleuren[c]))
  return im


if __name__ == '__main__':
  gezien = set()
  for pad in sorted(glob.glob(os.path.join(HERE, 'tekeningen', '*.txt'))):
    for blok in lees(pad):
      assert blok[0] not in gezien, ('dubbel', blok[0])
      gezien.add(blok[0])
      if not sys.argv[1:] or blok[0] in sys.argv[1:]:
        beeld(*blok).save(os.path.join(HERE, 'avatars', blok[0] + '.png'), optimize=True)
  print(len(gezien), 'tekeningen')
