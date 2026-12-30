"""Vergroot de avatars van 20 pixels naar `assets/blokken`: `python3 scripts/blokken/vergroot.py [naam ...]`.

Dezelfde stap als achteraan in `maak.py`, maar zonder ook elk gebouw opnieuw te tekenen. Zonder
namen doet ze enkel wat er nog niet staat of niet meer klopt.
"""
import glob, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DOEL = os.path.join(HERE, '..', '..', 'assets', 'blokken')

aantal = 0
for pad in sorted(glob.glob(os.path.join(HERE, 'avatars', '*.png'))):
  naam = os.path.basename(pad)
  if sys.argv[1:] and naam[:-4] not in sys.argv[1:]:
    continue
  im = Image.open(pad).convert('RGB')
  groot = im.resize((im.width * 8, im.height * 8), 0)
  doel = os.path.join(DOEL, 'avatar-' + naam)
  if not sys.argv[1:] and os.path.exists(doel) and Image.open(doel).convert('RGB').tobytes() == groot.tobytes():
    continue
  groot.quantize(64).save(doel, optimize=True)
  aantal += 1
print(aantal, 'avatars vergroot')
