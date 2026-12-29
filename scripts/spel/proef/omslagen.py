"""Maakt van <map>/omslagen/*.png de omslagen in assets/spel/ (900 bij 780). Vraagt Pillow."""
import glob, os, sys
from PIL import Image

root = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
bron = os.path.join(os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(root, 'dist/spelproef'), 'omslagen')
doel = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(root, 'assets/spel')
for pad in sorted(glob.glob(bron + '/*.png')):
    im = Image.open(pad).convert('RGB').resize((900, 780), Image.LANCZOS)
    im.save(os.path.join(doel, os.path.basename(pad)[:-4] + '.webp'), quality=70, method=6)
