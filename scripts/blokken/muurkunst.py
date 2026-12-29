"""
Tekeningen voor een muur waar nog niemand op tekende (29 december 2026): zolang ze leeg is, staat er op de
tegel en op het eiland een van deze in plaats van een kale muur. De eerste echte pixel veegt ze weg.

  python3 scripts/blokken/muurkunst.py [map]      schrijft src/blokken/muurkunst.json (en een blad om na te kijken)

De gebruiker koos deze vijf uit dertien op https://claude.ai/artifact/N218pbb4B9VuD61zSRkCuG (nummers 4, 8, 10,
12 en 13); de eerste reeks, met landschappen in raster, vond die niet leuk. Ze vertrekken van wat al in de app
zit: de avatars en de bloemen van een bezoek.
Elke tekening is 96 bij 48 in de kleuren van STUDY_DRAWING_PALETTE, zoals een muur zelf: wat hier staat, kan
een groep ook echt tekenen. Op de tegel valt links en rechts wat weg, dus het onderwerp staat in het midden.
"""
import json
import math
import os
import random
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

HIER = os.path.dirname(os.path.abspath(__file__))
UIT = os.path.join(HIER, '..', '..', 'src', 'blokken', 'muurkunst.json')
W, H = 96, 48
K = ['#0E1A36', '#2B3B62', '#4A5468', '#AEB7C6', '#FFFFFF', '#C9D8F5', '#CBEBD3', '#FFE9A8', '#E7DAF6', '#F5CFC9', '#FFD23F', '#F08A2C', '#D5453A', '#46A86B', '#4D8FCB', '#8CC6F0', '#6246A3', '#E58FB0', '#FFD9C2', '#E9C9A0', '#A86B43', '#5C3A21']
(NAVY, NACHT, LEI, STAAL, WIT, IJS, MUNT, VANILLE, LILA, ROZE, GEEL, ORANJE, ROOD, GROEN, BLAUW, LUCHT, PAARS, FUCHSIA, PERZIK, ZAND, HOUT, BRUIN) = range(22)
RGB = np.array([[int(k[i:i + 2], 16) for i in (1, 3, 5)] for k in K])


def lab(c):
    c = np.asarray(c, float) / 255
    c = np.where(c > .04045, ((c + .055) / 1.055)**2.4, c / 12.92)
    x = c @ np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]).T / np.array([.95, 1, 1.089])
    f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


PL = lab(RGB)


def pal(a): return np.argmin(((lab(a[..., :3])[..., None, :] - PL)**2).sum(-1), -1)


def leeg(k): return np.full((H, W), k)


def plak(d, x, y, idx, mask):
    h, w = idx.shape
    for j in range(h):
        for i in range(w):
            if mask[j, i] and 0 <= x + i < W and 0 <= y + j < H:
                d[y + j, x + i] = idx[j, i]


def avatar(n):
    """Een avatar zonder haar vlak: de kleuren, en waar er iets staat."""
    a = np.array(Image.open(os.path.join(HIER, 'avatars', n + '.png')).convert('RGBA'))
    i = pal(a)
    same = (np.abs(a[..., :3].astype(int) - a[0, 0, :3]).sum(-1) < 6)
    l, _ = nd.label(same)
    rand = set(l[0]) | set(l[:, 0]) | set(l[:, -1])
    rand.discard(0)
    return i, ~np.isin(l, list(rand))


def rond(d, x, y, i, m, k=NAVY):
    p = np.pad(m, 1)
    plak(d, x - 1, y - 1, np.full(p.shape, k), nd.binary_dilation(p))
    plak(d, x, y, i, m)


def eenden():
    d = leeg(LUCHT)

    def golf(y, k, fase):
        for x in range(W):
            t = y + round(1.2 * math.sin((x + fase) * 2 * math.pi / 16))
            d[max(0, t):, x] = k
            if (x + fase) % 16 in (10, 11, 12, 13):
                d[t, x] = WIT

    def eend(n, x, y):
        i, m = avatar(n)
        m = m.copy()
        m[16:] = False
        plak(d, x, y, i, m)
    golf(17, IJS, 0)
    for n, x in (('eend', -9), ('eend-zonnebril', 15), ('eend', 39), ('eend-cowboy', 63), ('eend', 87)):
        eend(n, x, 3)
    golf(20, BLAUW, 5)
    for n, x in (('eend-cowboy', 3), ('eend-piraat', 27), ('eend', 51), ('eend-zonnebril', 75)):
        eend(n, x, 24)
    golf(39, BLAUW, 9)
    for x in range(W):
        if (x * 7) % 23 < 5:
            d[44 + (x // 9) % 2, x] = LUCHT
    return d


def bloemen():
    d = leeg(GROEN)
    ims = []
    for i in range(16):
        im = Image.open(os.path.join(HIER, '..', '..', 'assets', 'blokken', f'bloem-{i}.png')).convert('RGBA')
        im = im.resize((im.width // 8, im.height // 8), 0)
        a = np.array(im)
        ims.append((pal(a), a[..., 3] > 127))
    orde = [3, 0, 7, 5, 9, 12, 4, 15, 2, 10, 8, 0, 3, 13, 7, 1, 9, 5, 11, 12, 3, 15, 4, 8, 0, 10, 2, 7, 5, 9, 3, 12, 0, 4, 1, 15, 7, 3, 8, 13]
    n = 0
    for rij in range(5):
        for c in range(9):
            x = c * 12 - 6 + (rij % 2) * 6
            y = rij * 10 - 1
            i, m = ims[orde[n % len(orde)]]
            n += 1
            h, w = i.shape
            X = x + 6 - w // 2
            Y = y + 5 - h // 2
            plak(d, X + 0, Y + 1, np.full(m.shape, NAVY), m)
            plak(d, X, Y, i, m)
    return d


def krijtbord():
    d = leeg(NACHT)
    d[:2] = HOUT
    d[-3:] = HOUT
    d[:, :2] = HOUT
    d[:, -2:] = HOUT
    d[1, 2:-2] = BRUIN
    d[-3, 2:-2] = ZAND
    d[2:-3, 1] = BRUIN

    def schrijf(x, y, rijen, k):
        for j, q in enumerate(rijen):
            for i, c in enumerate(q):
                if c == '#':
                    d[y + j, x + i] = k
    # e^(i pi) + 1 = 0
    e = ['.####.', '##..##', '######', '##....', '##..##', '.####.']
    schrijf(20, 17, e, WIT)
    schrijf(27, 11, ['#', '.', '#', '#', '#'], GEEL)
    schrijf(29, 12, ['#####', '.#.#.', '.#.#.', '.#.##'], GEEL)
    schrijf(37, 17, ['..#..', '..#..', '#####', '..#..', '..#..'], WIT)
    schrijf(45, 14, ['..##', '.###', '####', '..##', '..##', '..##', '..##', '..##', '..##'], WIT)
    schrijf(53, 17, ['######', '......', '......', '######'], WIT)
    schrijf(62, 14, ['.####.', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'], WIT)
    # onderstreept
    for x in range(19, 70):
        d[26 + (1 if (x // 9) % 2 else 0), x] = GEEL
    # sinus met assen
    d[30:43, 8] = STAAL
    d[36, 7:36] = STAAL
    for x in range(9, 35):
        d[36 - round(4.4 * math.sin((x - 9) * 2 * math.pi / 13)), x] = LUCHT
    # driehoek
    for k in range(12):
        d[42 - k, 42 + k] = ROZE
    d[42, 42:55] = ROZE
    d[31:43, 54] = ROZE
    d[39, 51:54] = ROZE
    d[39:42, 51] = ROZE
    # turven
    for g in range(2):
        for k in range(4):
            d[33:41, 64 + g * 11 + k * 2] = WIT
        for k in range(9):
            d[40 - round(k * .8), 63 + g * 11 + k] = GEEL
    schrijf(76, 6, ['.#.#.', '#####', '#####', '.###.', '..#..'], FUCHSIA)
    schrijf(6, 5, ['..#..', '..#..', '#####', '.###.', '.#.#.'], GEEL)
    d[45, 60:66] = WIT
    d[45, 69:73] = GEEL
    return d


VIS = ['..###...#', '.#####.##', '#o######.', '.#####.##', '..###...#']


def onderwater():
    d = leeg(BLAUW)
    for x in range(W):
        d[:5 + round(math.sin(x / 5)), x] = LUCHT
        d[5 + round(math.sin(x / 5)), x] = WIT
    for x in range(W):
        t = 41 + round(1.5 * math.sin(x / 11))
        d[t:, x] = ZAND
        d[t, x] = VANILLE
        if (x * 13) % 17 < 2:
            d[45, x] = HOUT

    def wier(x, h, k):
        for y in range(h):
            q = x + round(1.3 * math.sin(y / 2.3))
            d[42 - y, q:q + 2] = k
            if y % 4 == 2:
                d[42 - y, q - 2:q + 4] = k
    for x, h, k in ((3, 20, GROEN), (8, 12, GROEN), (30, 11, GROEN), (61, 15, GROEN), (66, 9, GROEN), (90, 22, GROEN)):
        wier(x, h, k)

    def koraal(x, k):
        for a, b, c in ((0, 9, 2), (-4, 5, 2), (4, 6, 2)):
            d[42 - b:43, x + a:x + a + c] = k
        d[39:41, x - 4:x + 6] = k
    koraal(38, FUCHSIA)
    koraal(82, ORANJE)

    def vis(x, y, a, b, om=False):
        for j, r in enumerate(VIS):
            for q, c in enumerate(r[::-1] if om else r):
                if c != '.' and 0 <= x + q < W:
                    d[y + j, x + q] = NAVY if c == 'o' else (b if ((q if not om else 8 - q) in (4,)) or c == '#' and (q if not om else 8 - q) > 6 else a)
    for n, x, y in (('octopus', 12, 20), ('axolotl', 42, 9), ('schildpad', 66, 20)):
        i, m = avatar(n)
        i = i.copy()
        if n == 'schildpad':
            i[:, 15:][i[:, 15:] == GROEN] = MUNT
            i[14:][i[14:] == GROEN] = MUNT
            a = np.array(Image.open(os.path.join(HIER, 'avatars', 'schildpad.png')).convert('RGB')).astype(int)
            lum = a.sum(-1)
            g = (i == GROEN)
            i[g & (lum < np.median(lum[g]))] = LEI
            i[8, 17] = NAVY
        plak(d, x, y, i, m)
    for v in ((3, 9, GEEL, ORANJE), (16, 11, ROOD, WIT), (29, 8, ORANJE, WIT), (36, 23, GEEL, NAVY), (50, 29, ROZE, FUCHSIA, True), (64, 9, LILA, PAARS, True), (76, 13, ORANJE, WIT, True), (86, 7, GEEL, ORANJE, True), (47, 34, MUNT, GROEN), (84, 20, ROZE, ROOD, True)):
        vis(*v)
    # krab, zeester, bellen
    for j, r in enumerate(['#.......#', '##.o.o.##', '..#####..', '.#######.', '#.#...#.#']):
        for q, c in enumerate(r):
            if c != '.':
                d[40 + j, 50 + q] = NAVY if c == 'o' else ROOD
    for j, r in enumerate(['..#..', '#####', '.###.', '.#.#.']):
        for q, c in enumerate(r):
            if c == '#':
                d[42 + j, 71 + q] = GEEL
    for x, y in ((34, 16), (35, 12), (61, 22), (62, 17), (9, 24), (88, 30), (33, 20)):
        d[y:y + 2, x:x + 2] = IJS
        d[y, x] = WIT
    return d


def boom():
    d = leeg(IJS)
    r = random.Random(5)

    def tak(y, dik, x0, x1):
        for x in range(x0, x1):
            t = y + round(.9 * math.sin(x / 9))
            d[t:t + dik, x] = HOUT
            d[t + dik - 1, x] = BRUIN
            d[t, x] = ZAND if (x // 5) % 3 else HOUT

    def blad(cx, cy, n, s):
        for _ in range(n):
            x = cx + r.gauss(0, s * 1.5)
            y = cy + r.gauss(0, s * .7)
            for j in range(-2, 3):
                for i in range(-3, 4):
                    if i * i / 9 + j * j / 4 <= 1:
                        X, Y = int(x + i), int(y + j)
                        if 0 <= X < W and 0 <= Y < H:
                            d[Y, X] = MUNT if (j == -2 or (j == -1 and i < 0)) else GROEN
    blad(0, 2, 26, 7)
    blad(95, 3, 26, 7)
    blad(48, -1, 22, 9)
    blad(0, 30, 10, 4)
    blad(95, 32, 10, 4)
    tak(21, 3, 0, W)
    tak(43, 4, 0, W)
    for n, x, y in (('uil', 4, 2), ('kat', 27, 2), ('eekhoorn', 50, 1), ('meimei', 73, 2), ('panda', 2, 25), ('vos', 22, 26), ('capibara', 39, 25), ('kikker', 58, 26), ('wasbeer', 77, 25)):
        i, m = avatar(n)
        ys = np.where(m.any(1))[0]
        rond(d, x, (21 if y < 10 else 43) - ys.max(), i, m)
    return d


KUNST = [eenden, bloemen, krijtbord, onderwater, boom]

if __name__ == '__main__':
    art = [maak() for maak in KUNST]
    cijfers = '0123456789abcdefghijklmnopqrstuvwxyz'
    rijen = [''.join(cijfers[k] for k in d.ravel()) for d in art]
    with open(UIT, 'w') as f:
        json.dump({'width': W, 'height': H, 'art': rijen}, f, indent=0)
        f.write('\n')
    if len(sys.argv) > 1:
        blad = Image.new('RGB', (2 * 788, 3 * 404), 'white')
        for i, d in enumerate(art):
            beeld = Image.fromarray(RGB[d].astype('uint8')).resize((W * 8, H * 8), 0)
            blad.paste(beeld, ((i % 2) * 788, (i // 2) * 404))
        blad.save(os.path.join(sys.argv[1], 'muurkunst.png'))
