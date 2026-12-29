"""Maakt het boeket en de potjes: `python3 scripts/blokken/boeket.py`.

Alle bloemen die je ooit op je eiland kreeg, samen (29 december 2026, 2B en 2C uit
https://claude.ai/artifact/AVSwND5KzToAVpHu7XeJPN): per blok een boeket in papier, of per
persoon een potje op een schap. De app legt zelf de bloemen neer (`src/blokken/boeket.ts`), dus
hier staat enkel wat vastligt:

- `bloem-<n>.png`: de zestien koppen, in de volgorde van `BLOEMEN` in `bezoek.py`;
- `boeket-achter-<s>.png` en `boeket-voor-<s>.png`: het papier achter en voor de bloemen, in de
  drie maten van `SCHALEN`. Meer bloemen vragen meer papier, zodat ze niet op elkaar liggen;
- `pot-<n>.png` en `pot-stelen-<aantal>.png`: vier potjes, en de stelen tot in het potje;
- `src/blokken/boeket.json`: de maten, en waar de koppen in een potje staan.

`--preview pad.png` legt alles naast elkaar.
"""
import json, math, os, random, sys
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, '..', '..', 'assets', 'blokken')
SCALE = 8
SCHALEN = (1, 1.4, 2)
PAPIER = (108, 124)
POT = (48, 58)
STEEL, STEEL2 = (62, 122, 61), (78, 143, 74)


def rgb(h):
    return tuple(int(h[q:q + 2], 16) for q in (1, 3, 5)) + (255,)


def tight(im):
    return im.crop(im.getbbox())


# ── De koppen ───────────────────────────────────────────────────────────────

def disc(im, cx, cy, r, c, c2=None):
    for x in range(im.width):
        for y in range(im.height):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                im.putpixel((x, y), rgb(c2 if c2 and ((x + y) - (cx + cy)) > r * .55 else c))


def petals(n, r, pr, c, c2, hart, hr=1.8, hart2=None, rot=0, size=17):
    im = Image.new('RGBA', (size, size))
    m = size // 2
    for k in range(n):
        a = rot + k * 2 * math.pi / n
        disc(im, m + r * math.cos(a), m + r * math.sin(a), pr, c if k % 2 else c2)
    disc(im, m, m, hr, hart, hart2)
    return tight(im)


def kaart(rows, colors):
    im = Image.new('RGBA', (max(map(len, rows)), len(rows)))
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch in colors:
                im.putpixel((i, j), rgb(colors[ch]))
    return im


def tulp(a, b, licht):
    return kaart(['a...a...b', 'aa.aaa.bb', 'aalaaaabb', 'aalaaaabb', 'aalaaaabb', 'aalaaaabb', 'aaaaaaabb', '.aaaaabb.', '..aabbb..'],
                 {'a': a, 'b': b, 'l': licht})


def bol(colors, seed, r=6.4, hart=None):
    im = Image.new('RGBA', (15, 15))
    q = random.Random(seed)
    for x in range(15):
        for y in range(15):
            if (x - 7) ** 2 + (y - 7) ** 2 <= r * r + q.random() * 5:
                im.putpixel((x, y), rgb(q.choice(colors)))
    if hart:
        for _ in range(9):
            a, b = q.randint(3, 11), q.randint(3, 11)
            im.putpixel((a, b), rgb(hart))
    return tight(im)


KOPPEN = [
    petals(5, 3.6, 2.7, '#E98AA6', '#F0A2B8', '#FFD23F', 1.9),
    tulp('#D8392C', '#B32A20', '#EE6A5C'),
    tulp('#F5C93A', '#D9A91E', '#FFE48A'),
    petals(14, 5.6, 1.7, '#F5C22E', '#E2A81C', '#6B4423', 4, '#4E3018'),
    petals(9, 4.4, 1.5, '#FFFFFF', '#E9ECF4', '#F5C22E', 2.1, '#DDA41C'),
    petals(4, 3, 3.3, '#EE4B2B', '#DB3B1E', '#1D2742', 2),
    kaart(['..a..', '.aba.', '.bab.', 'ab.ba', '.aba.', 'bab.a', '.abab', 'aba..', '.bab.', '.aba.', '..b..'], {'a': '#8D6BD0', 'b': '#654499'}),
    petals(10, 4.4, 1.5, '#4F7FD9', '#3B66B8', '#6246A3', 2.3, '#2B3B62'),
    kaart(['...aaaaa...', '..abbbbba..', '.abaaaaabb.', 'abaacccaabb', 'abacbbcaabb', 'abacbacbabb', 'abaaccbbabb', '.abaaaabbb.',
           '..abbbbbb..', '...bbbbb...'], {'a': '#C4283F', 'b': '#8E1730', 'c': '#E0566A'}),
    petals(6, 4, 2.1, '#FFF3B8', '#FBE48C', '#F08A2C', 2.3, '#D9701A'),
    kaart(['.aaa.aaa.', 'aaaaaaaaa', 'aaaabaaaa', '.cccycccc', 'cccyyyccc', 'ccccdcccc', '.cccccccc', '..ccccc..', '...ccc...'],
          {'a': '#7E5BC2', 'b': '#4A3388', 'c': '#A98AE0', 'y': '#FFD23F', 'd': '#4A3388'}),
    petals(6, 4.2, 1.9, '#FBFBF8', '#E8E6DC', '#F0A24A', 1.5, rot=.52),
    bol(['#8FA8E8', '#A98AD8', '#B7C6F4', '#9A98E2'], 3, 6.6, '#F3F5FF'),
    bol(['#FFFFFF', '#E3E6EE', '#F4F5F7', '#D3D8E3'], 5, 5.6),
    kaart(['...pp....', '..pwwp...', '..gggg...', '.ggdggg..', 'gggdgggg.', 'gwgdgwgg.', 'gggdgggg.', 'gwgdgwgg.', '.ggdggg..', '.gggggg..'],
          {'p': '#E98AC0', 'w': '#FFE0F0', 'g': '#3F8F5A', 'd': '#2F7247'}),
    kaart(['....aa....', '.aa.aa.aa.', 'aaaaaaaaaa', 'aaabmmbaaa', '.aabmmbaa.', '...bmyb...', '..aabbaa..', '.aaa..aaa.', '.aa....aa.'],
          {'a': '#E9A6D8', 'b': '#C0418F', 'm': '#8E2A6C', 'y': '#FFD23F'}),
]


# ── Het papier ──────────────────────────────────────────────────────────────

def groen(im, cx, cy, rx, ry, seed=7):
    """Het groen waar de bloemen in zitten."""
    r = random.Random(seed)
    colors = [STEEL, STEEL2, (54, 104, 56), (92, 158, 84), (70, 132, 68)]
    for y in range(im.height):
        for x in range(im.width):
            if ((x - cx) / (rx - 1)) ** 2 + ((y - cy) / (ry - 1)) ** 2 < 1 - r.random() * .16:
                im.putpixel((x, y), (54, 104, 56, 255))
    for _ in range(int(rx * ry * .62)):
        a = r.random() * 2 * math.pi
        q = r.random() ** .5
        x, y = int(cx + rx * q * math.cos(a)), int(cy + ry * q * math.sin(a))
        c = r.choice(colors)
        for dx, dy in r.choice([((0, 0), (1, 0), (2, 0), (1, 1)), ((0, 0), (1, 1), (1, 0), (2, 1)), ((0, 1), (1, 1), (1, 0), (2, 0)), ((0, 0), (0, 1), (0, 2), (1, 1))]):
            if 0 <= x + dx < im.width and 0 <= y + dy < im.height:
                im.putpixel((x + dx, y + dy), (*c, 255))


def papier(s):
    """Achterkant met het groen, en voorkant met de strik en de stelen, `s` keer zo groot."""
    size = (round(PAPIER[0] * s), round(PAPIER[1] * s))
    achter, voor = Image.new('RGBA', size), Image.new('RGBA', size)
    k = lambda *points: [(x * s, y * s) for x, y in points]
    d = ImageDraw.Draw(achter)
    d.polygon(k((6, 36), (22, 20), (38, 26), (54, 16), (70, 26), (88, 20), (102, 36), (60, 102), (48, 102)), fill='#E3D3AE')
    groen(achter, 54 * s, 40 * s, 40 * s, 28 * s)
    d = ImageDraw.Draw(voor)
    width = round(2 * s)
    for x, c in ((48, STEEL), (51, STEEL2), (54, STEEL), (57, STEEL2), (60, STEEL)):
        d.line(k((54 + (x - 54) * .5, 98), (54 + (x - 54) * 2.2, 122)), fill=(*c, 255), width=width)
    d.polygon(k((4, 46), (30, 64), (54, 72), (62, 102), (46, 102)), fill='#F0E6CC')
    d.polygon(k((104, 46), (78, 62), (50, 74), (46, 102), (62, 102)), fill='#FBF4E0')
    vouw = max(1, round(s))
    for line in (((104, 46), (78, 62), (50, 74)), ((4, 46), (30, 64), (50, 73)), ((50, 74), (47, 101))):
        d.line(k(*line), fill='#DCCFAE', width=vouw)
    for line in (((92, 56), (60, 96)), ((82, 64), (57, 94)), ((14, 56), (46, 94))):
        d.line(k(*line), fill='#E8DDC0', width=vouw)
    box = lambda x0, y0, x1, y1, c: d.rectangle([x0 * s, y0 * s, x1 * s, y1 * s], fill=c)
    box(44, 94, 64, 99, '#FFD23F')
    box(44, 98, 64, 99, '#EDBD22')
    d.polygon(k((54, 96), (42, 89), (40, 98)), fill='#FFD23F')
    d.polygon(k((54, 96), (66, 89), (68, 98)), fill='#FFD23F')
    d.line(k((53, 98), (46, 111)), fill='#EDBD22', width=width)
    d.line(k((55, 98), (63, 112)), fill='#EDBD22', width=width)
    box(52, 94, 56, 99, '#EDBD22')
    return achter, voor


# ── De potjes ───────────────────────────────────────────────────────────────

RIJEN = {1: [24], 2: [16, 32], 3: [10, 24, 38], 4: [8, 18, 30, 40], 5: [7, 15, 24, 33, 41]}
PLAATSEN = {n: [(x, (9 if k % 2 else 20) + (2 if abs(x - 24) > 10 else 0)) for k, x in enumerate(xs)] for n, xs in RIJEN.items()}
PLAATSEN[6] = [(24, 8), (11, 11), (37, 12), (18, 21), (31, 22), (6, 24)]
PLAATSEN[7] = [(24, 7), (11, 9), (37, 10), (17, 19), (31, 20), (7, 23), (41, 24)]
PLAATSEN[8] = [(24, 7), (11, 9), (37, 10), (17, 18), (31, 19), (7, 23), (41, 24), (24, 28)]


def stelen(points):
    im = Image.new('RGBA', POT)
    d = ImageDraw.Draw(im)
    for n, (x, y) in enumerate(points):
        nx = 24 + (x - 24) * .3
        mx = (x + nx) / 2 + (x - 24) * .12
        d.line([(nx, 48), (mx, (y + 48) / 2), (x, y)], fill=(*(STEEL if n % 2 else STEEL2), 255), width=1)
        if n % 2 == 0:
            lx, ly = int(mx), int((y + 48) / 2)
            for dx, dy in ((1, 0), (2, -1), (3, -1), (2, 0), (4, -2)):
                d.point((lx + (dx if x >= 24 else -dx), ly + dy), fill=(*STEEL2, 255))
    return im


def pot(kind):
    im = Image.new('RGBA', POT)
    d = ImageDraw.Draw(im)
    if kind == 0:  # een glas
        d.rectangle([15, 36, 32, 56], fill=(201, 216, 245, 120))
        for x in (20, 24, 28):
            d.line([(x, 42), (24, 53)], fill=(*STEEL, 255))
        d.rectangle([15, 36, 32, 37], fill='#AEB7C6')
        d.line([(17, 39), (17, 54)], fill='#FFFFFF')
        d.rectangle([15, 56, 32, 56], fill='#8CC6F0')
    elif kind == 1:  # een mok
        d.rectangle([14, 38, 33, 56], fill='#D5453A')
        d.rectangle([14, 38, 33, 40], fill='#F4F5F7')
        d.rectangle([29, 41, 33, 56], fill='#A8352C')
        for box in ([34, 43, 37, 44], [37, 44, 38, 50], [34, 50, 37, 51]):
            d.rectangle(box, fill='#D5453A')
    elif kind == 2:  # terracotta
        d.polygon([(13, 38), (34, 38), (31, 56), (16, 56)], fill='#C9653C')
        d.rectangle([12, 36, 35, 40], fill='#D97A4E')
        d.polygon([(29, 41), (33, 41), (31, 56), (28, 56)], fill='#A9502D')
    else:  # een flesje, voor een enkele bloem
        d.rectangle([17, 33, 30, 56], fill='#2F9E6B')
        d.rectangle([27, 33, 30, 56], fill='#1E7A50')
        d.rectangle([17, 42, 30, 48], fill='#F4F5F7')
        d.rectangle([20, 28, 27, 33], fill='#2F9E6B')
    return im


def save(name, im, scale=SCALE):
    big = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    # Enkel wat half doorzichtig is (het glas) houdt al zijn kleuren; de rest past ruim in een palet.
    alphas = {a for _, a in big.getchannel('A').getcolors()}
    if alphas <= {0, 255}:
        big = big.quantize(255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    big.save(os.path.join(ASSETS, f'{name}.png'), optimize=True)


if __name__ == '__main__':
    papieren = [papier(s) for s in SCHALEN]
    if '--preview' in sys.argv:
        out = Image.new('RGBA', (760, 260), '#F1D2CF')
        x = 4
        for achter, voor in papieren:
            out.alpha_composite(achter, (x, 4))
            out.alpha_composite(voor, (x, 4))
            x += achter.width + 6
        for n, k in enumerate(KOPPEN):
            out.alpha_composite(k, (490 + (n % 8) * 18, 4 + (n // 8) * 18))
        for n, points in PLAATSEN.items():
            at = (490 + ((n - 1) % 5) * 52, 50 + ((n - 1) // 5) * 64)
            out.alpha_composite(stelen(points), at)
            for i, (px, py) in enumerate(points):
                k = KOPPEN[(i * 3 + n) % 16]
                out.alpha_composite(k, (at[0] + int(px - k.width / 2), at[1] + int(py - k.height / 2)))
            out.alpha_composite(pot(3 if n == 1 else n % 3), at)
        out.resize((out.width * 2, out.height * 2), Image.NEAREST).save(sys.argv[sys.argv.index('--preview') + 1])
        sys.exit()
    for n, im in enumerate(KOPPEN):
        save(f'bloem-{n}', im)
    for n, (achter, voor) in enumerate(papieren):
        save(f'boeket-achter-{n}', achter, 6 if n == 0 else 4)
        save(f'boeket-voor-{n}', voor, 6 if n == 0 else 4)
    for kind in range(4):
        save(f'pot-{kind}', pot(kind))
    for n, points in PLAATSEN.items():
        save(f'pot-stelen-{n}', stelen(points))
    data = dict(koppen=[[k.width, k.height] for k in KOPPEN], papier=dict(w=PAPIER[0], h=PAPIER[1], schalen=SCHALEN),
                pot=dict(w=POT[0], h=POT[1], plaatsen=[PLAATSEN[n] for n in sorted(PLAATSEN)]))
    json.dump(data, open(os.path.join(HERE, '..', '..', 'src', 'blokken', 'boeket.json'), 'w'), separators=(',', ':'))
    names = [f for f in os.listdir(ASSETS) if f.startswith(('bloem-', 'boeket-', 'pot-'))]
    print(len(names), 'beelden,', sum(os.path.getsize(os.path.join(ASSETS, f)) for f in names) // 1024, 'kB')
