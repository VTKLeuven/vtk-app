"""
Pixelkunst voor een muur waar nog niemand op tekende (29 december 2026): zolang ze leeg is, staat er op de
tegel en op het eiland een van deze in plaats van een kale muur. De eerste echte pixel veegt ze weg.

  python3 scripts/blokken/muurkunst.py [map]      schrijft src/blokken/muurkunst.json (en een blad om na te kijken)

Elke tekening is 96 bij 48 in de kleuren van STUDY_DRAWING_PALETTE, zoals een muur zelf: wat hier staat, kan
een groep ook echt tekenen. Op de tegel valt links en rechts wat weg, dus het onderwerp staat in het midden.
"""
import json, math, os, sys
import numpy as np

HIER = os.path.dirname(os.path.abspath(__file__))
UIT = os.path.join(HIER, '..', '..', 'src', 'blokken', 'muurkunst.json')
W, H = 96, 48
KLEUREN = ['#0E1A36', '#2B3B62', '#4A5468', '#AEB7C6', '#FFFFFF', '#C9D8F5', '#CBEBD3', '#FFE9A8', '#E7DAF6', '#F5CFC9', '#FFD23F',
           '#F08A2C', '#D5453A', '#46A86B', '#4D8FCB', '#8CC6F0', '#6246A3', '#E58FB0', '#FFD9C2', '#E9C9A0', '#A86B43', '#5C3A21']
(NAVY, NACHT, LEI, STAAL, WIT, IJS, MUNT, VANILLE, LILA, ROZE, GEEL, ORANJE, ROOD, GROEN, BLAUW, LUCHT, PAARS, FUCHSIA, PERZIK, ZAND,
 HOUT, BRUIN) = range(22)
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0


class Doek:
    def __init__(self, vul):
        self.a = np.full((H, W), vul, dtype=int)

    def put(self, x, y, k):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < W and 0 <= y < H:
            self.a[y, x] = k

    def vak(self, x, y, b, h, k):
        self.a[max(0, y):max(0, y + h), max(0, x):max(0, x + b)] = k

    def schijf(self, cx, cy, r, k, ry=None, als=None):
        ry = r if ry is None else ry
        for y in range(H):
            for x in range(W):
                if ((x - cx) / r) ** 2 + ((y - cy) / ry) ** 2 <= 1 and (als is None or als(x, y)):
                    self.a[y, x] = k

    def lijn(self, x0, y0, x1, y1, k, dik=1):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            for d in range(dik):
                self.put(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n + d, k)

    def beeld(self, x, y, rijen, kleuren):
        for j, rij in enumerate(rijen):
            for i, c in enumerate(rij):
                if c in kleuren:
                    self.put(x + i, y + j, kleuren[c])

    def verloop(self, y0, y1, trap, x0=0, x1=W):
        """Van boven naar onder door `trap`, met een geruit rasterpatroon tussen twee kleuren."""
        for y in range(max(0, y0), min(H, y1)):
            t = (y - y0) / max(1, y1 - y0 - 1) * (len(trap) - 1)
            i = min(len(trap) - 2, int(t))
            f = (t - i - 0.5) * 2.2 + 0.5
            for x in range(x0, x1):
                self.a[y, x] = trap[i + 1] if f > BAYER[y % 4, x % 4] else trap[i]


def leuven():
    """Het stadhuis en de skyline tegen een avondlucht, met de Dijle eronder."""
    d = Doek(NAVY)
    d.verloop(0, 37, [NACHT, PAARS, FUCHSIA, ROZE, PERZIK, VANILLE])
    d.schijf(66, 27, 7.5, GEEL)
    d.schijf(66, 27, 5.5, VANILLE)
    for x, y in [(7, 4), (18, 8), (29, 3), (44, 6), (57, 2), (72, 7), (85, 4), (90, 11), (12, 13)]:
        d.put(x, y, WIT)
    # Wolken
    for x, y, b in [(4, 19, 13), (10, 20, 14), (74, 17, 12), (79, 18, 14)]:
        d.vak(x, y, b, 1, WIT if y % 2 else ROZE)
    # Verre daken
    for x, b, h in [(0, 9, 7), (8, 7, 10), (14, 9, 6), (22, 7, 9), (63, 8, 6), (70, 7, 9), (76, 9, 7), (84, 6, 10), (89, 7, 6)]:
        d.vak(x, 37 - h, b, h, PAARS)
        for i in range((b + 1) // 2):
            d.vak(x + i, 37 - h - 1 - i, b - 2 * i, 1, PAARS)
        for i in range(1, b - 1, 3):
            for y in range(38 - h, 36, 3):
                if (x + i * 5 + y * 3) % 4: d.put(x + i, y, GEEL if (x + y) % 3 else PERZIK)
    # Het stadhuis: een schip met hoog dak en zes torentjes
    x0, x1 = 31, 58
    d.vak(x0, 22, x1 - x0, 15, NAVY)
    for i in range(7):
        d.vak(x0 + 1 + i // 2, 21 - i, x1 - x0 - 2 - 2 * (i // 2), 1, NAVY)
    for x in range(x0 + 3, x1 - 3, 3):
        d.put(x, 14, NAVY)
    for tx, top in [(x0 - 1, 9), (44, 5), (x1 - 2, 9)]:
        d.vak(tx, top + 7, 4, 37 - top - 7, NAVY)
        for i in range(8):
            b = 1 if i < 3 else 2 if i < 6 else 4
            d.vak(tx + (2 if b == 1 else 1 if b == 2 else 0), top + i, b, 1, NAVY)
        d.put(tx + 2, top - 1, GEEL)
        d.vak(tx + 1, top + 11, 1, 2, GEEL)
    for y in (24, 29):
        for x in range(x0 + 5, x1 - 4, 3):
            if abs(x - 45) > 2:
                d.vak(x, y, 1, 3, GEEL if (x * 7 + y) % 5 else ORANJE)
    d.vak(44, 33, 3, 4, ORANJE)
    # Kade en water
    d.vak(0, 37, W, 1, NAVY)
    d.verloop(38, 48, [NACHT, PAARS, NACHT])
    rng = np.random.default_rng(4)
    for y in range(38, 48):
        for _ in range(4):
            x = int(rng.integers(0, W - 8))
            d.vak(x, y, int(rng.integers(3, 8)), 1, FUCHSIA if y % 3 else PAARS)
        b = 5 + (y * 5) % 4 - (y - 38) // 3
        d.vak(66 - b, y, 2 * b, 1, GEEL if y % 2 else ORANJE)
    return d


def ruimte():
    d = Doek(NAVY)
    rng = np.random.default_rng(11)
    for y in range(H):
        for x in range(W):
            v = math.sin(x / 13 + y / 9) + math.cos(y / 6 - x / 21)
            if v > 1.15 + BAYER[y % 4, x % 4] * 0.5:
                d.a[y, x] = NACHT
    for _ in range(75):
        d.put(int(rng.integers(0, W)), int(rng.integers(0, H)), [WIT, IJS, STAAL, VANILLE][int(rng.integers(0, 4))])
    for x, y in [(12, 9), (84, 33), (70, 6)]:
        for dx, dy in [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]:
            d.put(x + dx, y + dy, WIT)
    # De planeet met haar ring
    cx, cy, r = 58, 21, 13
    def ring(voor):
        for i in range(1400):
            h = 2 * math.pi * i / 1400
            if (math.sin(h) > 0) != voor:
                continue
            for q, k in [(20.5, ZAND), (19.5, VANILLE), (18.3, VANILLE), (17.2, HOUT)]:
                x, y = q * math.cos(h), q * 0.27 * math.sin(h)
                d.put(cx + x * 0.96 + y * 0.28, cy + y * 0.96 - x * 0.28, k)
    ring(False)
    for y in range(H):
        for x in range(W):
            dx, dy = x - cx, y - cy
            if dx * dx + dy * dy <= r * r:
                band = math.sin((dy + dx * 0.28) * 0.75) + 0.25 * math.sin(x * 0.5)
                k = ORANJE if band > 0.35 else FUCHSIA if band < -0.55 else PERZIK if band > -0.1 else ROZE
                licht = (dx * 0.75 + dy * 0.6) / r
                if licht > 0.72 + BAYER[y % 4, x % 4] * 0.12:
                    k = BRUIN if licht > 0.9 else HOUT
                elif licht > 0.42 + BAYER[y % 4, x % 4] * 0.2 and k in (PERZIK, ROZE):
                    k = FUCHSIA
                elif licht > 0.42 + BAYER[y % 4, x % 4] * 0.2:
                    k = ROOD
                d.a[y, x] = k
    ring(True)
    # Een maan
    d.schijf(82, 11, 4, STAAL)
    d.schijf(81, 10, 3, WIT)
    d.put(80, 10, STAAL); d.put(82, 11, STAAL); d.put(81, 8, STAAL)
    # De raket
    d.beeld(23, 12, [
        '......r......',
        '.....rrr.....',
        '.....rrr.....',
        '....rrrrR....',
        '....wwwws....',
        '....wwwws....',
        '...wwnnwss...',
        '...wnllnss...',
        '...wnllnss...',
        '...wwnnwss...',
        '...wwwwwss...',
        '...wwwwwss...',
        '..rwwwwwssR..',
        '.rrwwwwwssRR.',
        '.rrwwrrwssRR.',
        '.rr.wrrws.RR.',
        '.r...rr....R.',
        '.....yy......',
        '....yyyy.....',
        '....yWWyo....',
        '....oyWyo....',
        '.....oyyo....',
        '.....oyo.....',
        '......o......',
        '......o......',
    ], {'r': ROOD, 'R': PAARS, 'w': WIT, 's': STAAL, 'n': NACHT, 'l': LUCHT, 'y': GEEL, 'W': WIT, 'o': ORANJE})
    return d


def zee():
    d = Doek(BLAUW)
    d.verloop(0, 44, [LUCHT, LUCHT, BLAUW, BLAUW, NACHT])
    for x in range(W):
        d.vak(x, 0, 1, 2 + round(1.2 * math.sin(x / 4.5) + 0.6 * math.sin(x / 2.1)), IJS)
    # Zand
    for x in range(W):
        top = 42 + round(1.4 * math.sin(x / 9) + 0.8 * math.sin(x / 3.7))
        d.vak(x, top, 1, H - top, ZAND)
        if x % 7 == 3: d.put(x, top + 2, HOUT)
        if x % 9 == 5: d.put(x, top + 3, VANILLE)
    # Wier en koraal
    for bx, h, k in [(8, 17, GROEN), (12, 12, GROEN), (20, 8, GROEN), (77, 13, GROEN), (81, 20, GROEN), (86, 11, GROEN)]:
        for i in range(h):
            x = bx + round(1.6 * math.sin(i / 2.4 + bx))
            d.vak(x, 43 - i, 2 if i < h - 3 else 1, 1, k)
            if i % 4 == 2: d.put(x + 2, 43 - i, MUNT)
    def koraal(x, y, l, hoek, k, licht):
        if l < 2: return
        ex, ey = x + l * math.sin(hoek), y - l * math.cos(hoek)
        d.lijn(x, y, ex, ey, k); d.lijn(x + 1, y, ex + 1, ey, k)
        d.put(ex, ey, licht)
        koraal(ex, ey, l * 0.68, hoek - 0.55, k, licht); koraal(ex, ey, l * 0.68, hoek + 0.5, k, licht)
    koraal(29, 44, 6.5, -0.05, FUCHSIA, ROZE)
    koraal(68, 44, 5.5, 0.05, ROOD, ORANJE)
    # Vissen
    vis = ['....ooo.......', '..oooooWo...oo', '.oooooWWoo.ooo', 'oonoooWWooooo.', 'ooooooWWooooo.', '.oooooWWoo.ooo', '..oooooWo...oo', '....ooo.......']
    d.beeld(41, 17, vis, {'o': ORANJE, 'W': WIT, 'n': NAVY})
    klein = ['..yyy...y', '.yyybyyyy', 'ynyyby.yy', '.yyybyyyy', '..yyy...y']
    for x, y in [(63, 9), (72, 14), (61, 15)]:
        d.beeld(x, y, klein, {'y': GEEL, 'b': NACHT, 'n': NAVY})
    # Een schildpad, naar rechts
    d.beeld(17, 12, [
        '......GGGGG.......',
        '....GGgGgGgGG.....',
        '...GgGGgGGgGGG.mm.',
        '..GGGgGGGgGGGGmmnm',
        '.mGGGGGGGGGGGGmmmm',
        '..mzzzzzzzzzzm.mm.',
        '...mmm.....mmm....',
        '..mmm.......mmm...',
        '.mm..........mm...',
    ], {'G': GROEN, 'g': MUNT, 'm': ZAND, 'z': VANILLE, 'n': NAVY})
    for x, y, r in [(39, 14, 1), (37, 10, 0), (38, 6, 1), (60, 6, 0), (59, 3, 1), (90, 18, 1), (89, 13, 0)]:
        d.put(x, y, WIT)
        if r: d.put(x + 1, y, WIT); d.put(x, y + 1, WIT); d.put(x + 1, y + 1, IJS)
    # Een zeester
    d.beeld(49, 40, ['..r..', 'rrrrr', '.rrr.', '.r.r.'], {'r': ROOD})
    return d


def bureau():
    """Laat aan het blokken: een raam met de maan, een lamp, boeken, koffie en de kat."""
    d = Doek(PAARS)
    for y in range(0, 37):
        for x in range(W):
            if (x // 6) % 2 == 0: d.a[y, x] = NACHT
    d.vak(0, 0, W, 37, NACHT)
    for x in range(3, W, 8):
        for y in range(3 + (x // 8 % 2) * 4, 36, 8):
            d.put(x, y, LEI)
    # Het raam
    d.vak(33, 3, 36, 26, HOUT)
    d.vak(35, 5, 32, 22, NAVY)
    d.verloop(5, 27, [NAVY, NACHT, PAARS, FUCHSIA], 35, 67)
    d.schijf(58, 11, 4.6, VANILLE)
    d.schijf(60, 10, 3.9, NACHT, als=lambda x, y: x < 67)
    for x, y in [(39, 8), (44, 12), (38, 16), (48, 7), (54, 18), (64, 19)]:
        d.put(x, y, WIT)
    for x, b, h in [(35, 5, 5), (40, 4, 8), (44, 6, 4), (54, 5, 6), (59, 4, 9), (63, 4, 5)]:
        d.vak(x, 27 - h, b, h, NAVY)
        d.put(x + 1, 27 - h + 2, GEEL); d.put(x + 2, 27 - 2, GEEL)
    d.vak(50, 5, 2, 22, HOUT); d.vak(35, 15, 32, 1, HOUT)
    d.vak(31, 28, 40, 2, HOUT); d.vak(31, 30, 40, 1, BRUIN)
    # Het bureau
    d.vak(0, 37, W, 11, HOUT); d.vak(0, 37, W, 1, ZAND); d.vak(0, 41, W, 1, BRUIN)
    for x, y in [(6, 39), (19, 44), (37, 39), (52, 45), (70, 39), (83, 44), (28, 46)]:
        d.vak(x, y, 8, 1, BRUIN)
    # De lamp, met haar licht
    for y in range(18, 37):
        half = (y - 17) * 0.75 + 4
        for x in range(W):
            if abs(x - 21) < half:
                d.put(x, y, PAARS if BAYER[y % 4, x % 4] < 0.75 - (y - 18) * 0.03 else LEI)
    d.lijn(10, 35, 13, 19, STAAL); d.lijn(11, 35, 14, 19, STAAL); d.lijn(13, 19, 20, 12, STAAL); d.lijn(13, 20, 20, 13, STAAL)
    d.vak(6, 35, 10, 2, STAAL)
    for i in range(6):
        d.vak(19 - i // 2 - i // 3, 12 + i, 5 + 2 * (i // 2 + i // 3), 1, ROOD if i else ORANJE)
    d.vak(18, 18, 7, 1, GEEL)
    # Boeken
    for x, y, b, k, r in [(23, 33, 17, BLAUW, IJS), (24, 29, 15, ROOD, PERZIK), (22, 26, 16, GROEN, MUNT)]:
        h = 4 if y != 26 else 3
        d.vak(x, y, b, h, k); d.vak(x + b - 3, y + 1, 3, h - 2, WIT); d.vak(x + 2, y, 1, h, r)
    # De kat, slapend tegen het raam
    d.beeld(46, 24, [
        '..o....o.............',
        '..oo..oo.............',
        '..oooooo....ooooo....',
        '.oooooooo.oooooooooo.',
        '.onnoonnooobooobooooo',
        '.ooopoooooobooobooooo',
        '.oowwwooooooooooooooo',
        '..owwwooooooooooooooo',
        '...oooowwwwoooooooooo',
        '..wwooowwwwwoooooooo.',
        '..wwwoowwwwwooooooooo',
        '..bbbooooooooooooobbo',
        '....ooobooobooobooo..',
    ], {'o': ORANJE, 'n': NAVY, 'p': FUCHSIA, 'w': WIT, 'b': HOUT})
    # Een kop koffie
    d.vak(74, 29, 9, 8, WIT); d.vak(75, 36, 7, 1, STAAL); d.vak(81, 30, 1, 6, STAAL); d.vak(75, 29, 7, 1, BRUIN)
    d.vak(83, 31, 2, 1, WIT); d.vak(84, 31, 1, 4, WIT); d.vak(83, 34, 2, 1, WIT)
    d.beeld(76, 31, ['y.y', 'yyy', '.y.'], {'y': ROOD})
    for i, (x, y) in enumerate([(77, 26), (76, 25), (76, 24), (77, 23), (78, 22), (78, 21), (77, 20), (80, 26), (81, 25), (81, 24), (80, 23)]):
        d.put(x, y, STAAL)
    return d


def bergen():
    d = Doek(NAVY)
    d.verloop(0, 34, [NAVY, NAVY, NACHT, NACHT])
    rng = np.random.default_rng(8)
    for _ in range(42):
        d.put(int(rng.integers(0, W)), int(rng.integers(0, 24)), [WIT, IJS, VANILLE][int(rng.integers(0, 3))])
    # Noorderlicht: linten die onderaan het helderst zijn
    for basis, amp, k1, k2, fase in [(9, 3, PAARS, FUCHSIA, 2.1), (15, 3, GROEN, MUNT, 0.0)]:
        for x in range(W):
            onder = basis + amp * math.sin(x / 11 + fase) + 1.6 * math.sin(x / 4.3 + fase)
            lang = 8 + 2.5 * math.sin(x / 3.1 + fase) + 1.5 * math.sin(x / 1.7)
            for i in range(int(lang)):
                kans = 1 - i / lang
                if BAYER[int(onder - i) % 4, x % 4] < kans * 0.95:
                    d.put(x, onder - i, k2 if i < 2 else k1)
    def kam(punten, k, sneeuw=None, diep=0):
        for x in range(W):
            for (xa, ya), (xb, yb) in zip(punten, punten[1:]):
                if xa <= x <= xb:
                    top = ya + (yb - ya) * (x - xa) / (xb - xa)
            top = round(top + 0.7 * math.sin(x * 1.9))
            d.vak(x, top, 1, H - top, k)
            if sneeuw is not None:
                grens = 24 + diep + 2 * math.sin(x * 1.3) + (x % 3)
                for y in range(top, int(grens)):
                    d.put(x, y, sneeuw if (x * 3 + y) % 7 else STAAL)
    kam([(0, 30), (11, 24), (22, 31), (40, 19), (47, 23), (55, 29), (70, 22), (82, 30), (90, 26), (96, 29)], LEI, WIT, 3)
    kam([(0, 32), (14, 29), (28, 34), (44, 30), (60, 34), (76, 29), (96, 33)], NACHT)
    # Een meer waar het licht in blinkt
    d.vak(0, 37, W, 11, NAVY)
    d.verloop(35, 41, [NACHT, BLAUW, NACHT])
    for x, y, b, k in [(8, 36, 12, GROEN), (22, 38, 9, MUNT), (38, 37, 14, GROEN), (60, 36, 10, FUCHSIA), (70, 38, 12, GROEN), (50, 39, 7, MUNT), (84, 37, 8, FUCHSIA)]:
        d.vak(x, y, b, 1, k)
    # De oever met dennen
    for x in range(W):
        top = 42 + round(1.2 * math.sin(x / 8))
        d.vak(x, top, 1, H - top, NAVY)
    for cx, voet, n in [(5, 45, 17), (13, 46, 12), (86, 45, 18), (78, 46, 12), (93, 46, 13)]:
        for i in range(n):
            half = (i % 4) + i // 4
            d.vak(cx - half, voet - n + i, half + 1, 1, GROEN)
            d.vak(cx + 1, voet - n + i, half, 1, NACHT)
            if i % 4 == 3: d.put(cx - half, voet - n + i, MUNT)
        d.vak(cx, voet, 1, 2, BRUIN)
    # Een tent met licht erin, en een kampvuur
    for i in range(10):
        d.vak(37 - i, 35 + i, 2 * i + 2, 1, ORANJE)
        d.vak(38, 35 + i, i + 1, 1, ROOD)
    for i in range(7):
        d.vak(36 - i // 2, 38 + i, 1 + 2 * (i // 2), 1, VANILLE if i > 1 else GEEL)
    d.beeld(57, 35, ['...y...', '..yy...', '..yyo..', '.oyyyo.', '.oyWyo.', 'ooyWyoo', '.oyWyo.', 'bbbbbbb', '.b...b.'], {'y': GEEL, 'o': ORANJE, 'W': WIT, 'b': HOUT})
    for x, y in [(61, 32), (58, 30), (62, 28)]:
        d.put(x, y, ORANJE)
    return d


def eend():
    """De badeend, in bad."""
    d = Doek(IJS)
    for y in range(0, H, 8):
        d.vak(0, y, W, 1, WIT)
        for x in range((y // 8 % 2) * 6, W, 12):
            d.vak(x, y, 1, 8, WIT)
    d.vak(0, 17, W, 2, LUCHT)
    cx = 47
    # Romp, staart en kop
    d.schijf(cx, 32, 19, GEEL, 11)
    for i in range(9):
        d.vak(cx + 13 + i // 2, 22 + i, 7, 1, GEEL)
    d.schijf(cx - 9, 17, 10.5, GEEL, 10)
    d.schijf(cx + 3, 38, 18, ORANJE, 6, als=lambda x, y: d.a[y, x] == GEEL and BAYER[y % 4, x % 4] < (y - 33) / 9)
    d.schijf(cx + 6, 31, 9, ORANJE, 6)
    d.schijf(cx + 6, 30, 8.4, GEEL, 5.4)
    d.schijf(cx + 4, 28, 5, VANILLE, 2)
    d.schijf(cx - 12, 12, 4, VANILLE, 2.6)
    # Snavel en oog
    d.vak(cx - 24, 17, 8, 2, ORANJE); d.vak(cx - 23, 19, 7, 2, ROOD); d.vak(cx - 22, 16, 6, 1, ORANJE)
    d.schijf(cx - 11, 15, 2.2, NAVY); d.put(cx - 12, 14, WIT)
    d.schijf(cx - 6, 20, 2, FUCHSIA, 1.3)
    # Schuim en water
    rng = np.random.default_rng(3)
    d.vak(0, 41, W, 7, LUCHT)
    for x in range(W):
        if (x // 5) % 2: d.put(x, 44, BLAUW)
        if ((x + 3) // 6) % 2: d.put(x, 46, BLAUW)
    for x in range(-2, W + 4, 6):
        r = 3 + int(rng.integers(0, 3)) + (2 if x < 18 or x > 74 else 0)
        d.schijf(x, 42, r, WIT, als=lambda px, py: py < 44)
        d.schijf(x + 1, 43, r - 2, IJS, als=lambda px, py: py < 44)
    for x, y, r in [(12, 14, 4), (80, 9, 5), (88, 23, 3), (18, 26, 2), (74, 21, 2), (31, 6, 2)]:
        for i in range(60):
            h = i / 60 * 2 * math.pi
            d.put(x + r * math.cos(h), y + r * math.sin(h), BLAUW)
        d.put(x - r * 0.4, y - r * 0.4, WIT); d.put(x - r * 0.4 + 1, y - r * 0.4, WIT)
    return d


KUNST = [leuven, ruimte, zee, bureau, bergen, eend]

if __name__ == '__main__':
    doeken = [maak() for maak in KUNST]
    beelden = [''.join('0123456789abcdefghijklmnopqrstuv'[c] for c in doek.a.flatten()) for doek in doeken]
    with open(UIT, 'w') as f:
        json.dump({'width': W, 'height': H, 'art': beelden}, f, indent=0)
        f.write('\n')
    if len(sys.argv) > 1:
        from PIL import Image
        rgb = np.array([[int(k[i:i + 2], 16) for i in (1, 3, 5)] for k in KLEUREN], dtype=np.uint8)
        blad = Image.new('RGB', (2 * W * 8 + 24, 3 * H * 8 + 32), 'white')
        for n, doek in enumerate(doeken):
            blad.paste(Image.fromarray(rgb[doek.a]).resize((W * 8, H * 8), 0), (8 + (n % 2) * (W * 8 + 8), 8 + (n // 2) * (H * 8 + 8)))
        blad.save(os.path.join(sys.argv[1], 'muurkunst.png'))
