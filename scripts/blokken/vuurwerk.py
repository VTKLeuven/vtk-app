"""Maakt het vuurwerk van oudejaarsnacht: `python3 scripts/blokken/vuurwerk.py`.

Boven elk eiland gaat er op 31 december vuurwerk af, en op 1 januari staat het nieuwe jaar in
vonken in de lucht (december 2026, 5A en 5B uit
https://claude.ai/artifact/AVSwND5KzToAVpHu7XeJPN). Honderden losse vonken tekenen is te zwaar
voor een telefoon, dus elke ontploffing staat hier al getekend, als een vel met `FRAMES`
beelden; `src/components/studies/Vuurwerk.tsx` speelt ze af.

`assets/blokken/vuurwerk-<naam>.png` zijn de ontploffingen, `vuurwerk-<cijfer>.png` de tien
cijfers: zo kan de app elk jaartal schrijven en moet dit nooit opnieuw gemaakt worden.

De indeling (`COLS`, `FRAMES`, `CELL`, `DIGIT`, `EASE`, `LIFE`) staat ook in `Vuurwerk.tsx`.
`--preview pad.png` legt een paar beelden van alles naast elkaar.
"""
import math, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'assets', 'blokken')

FRAMES = 24
COLS = 6
SCALE = 3
CELL = (80, 100)
DIGIT = (28, 44)
# Het midden van de ontploffing ligt hoog in het beeld: daaronder vallen de vonken.
CENTRE = (40, 40)
RADIUS = 34
# De eerste beelden volgen elkaar sneller op, want dan gaat alles het snelst.
EASE = 1.5
LIFE = {'bol': 2.2, 'ring': 2.2, 'hart': 2.4, 'wilg': 3.2, 'cijfer': 4.6}

WHITE = (255, 246, 214)
COLORS = {
    'rood': (255, 90, 79),
    'blauw': (111, 180, 255),
    'groen': (95, 214, 143),
    'paars': (180, 140, 255),
    'geel': (255, 210, 63),
    'goud': (237, 189, 34),
}
BURSTS = {
    'rood': ('bol', 'rood'),
    'blauw': ('ring', 'blauw'),
    'groen': ('bol', 'groen'),
    'paars': ('bol', 'paars'),
    'goud': ('wilg', 'geel'),
    'hart': ('hart', 'rood'),
}
GLYPHS = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111',
    '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010',
    '8': '111101111101111', '9': '111101111001111',
}


def chance(seed):
    value = math.sin(seed * 127.1) * 43758.5453
    return value - math.floor(value)


def points(shape):
    out = []
    if shape == 'hart':
        for i in range(48):
            a = i / 48 * 2 * math.pi
            x = 16 * math.sin(a) ** 3
            y = -(13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))
            out.append((x * RADIUS / 17, y * RADIUS / 17))
        return out
    if shape == 'ring':
        for i in range(44):
            a = i / 44 * 2 * math.pi
            r = RADIUS if i % 4 else RADIUS * 0.42
            out.append((math.cos(a) * r, math.sin(a) * r * 0.62 + math.cos(a) * r * 0.3))
        return out
    # Punten gelijk verdeeld over een bol, van voren bekeken: dicht aan de rand, zoals echt vuurwerk.
    count = 60 if shape == 'wilg' else 92
    for i in range(count):
        z = 1 - 2 * (i + 0.5) / count
        a = i * 2.399963 + chance(i + 1) * 0.5
        r = math.sqrt(1 - z * z) * (0.8 + chance(i + 500) * 0.24) * RADIUS
        out.append((math.cos(a) * r, math.sin(a) * r - (RADIUS * 0.2 if shape == 'wilg' else 0)))
    return out


def moments(life):
    return [life * (i / (FRAMES - 1)) ** EASE for i in range(FRAMES)]


def put(image, x, y, size, color, alpha):
    if alpha <= 0.03:
        return
    for dx in range(size):
        for dy in range(size):
            px, py = round(x) + dx, round(y) + dy
            if 0 <= px < image.width and 0 <= py < image.height and image.getpixel((px, py))[3] <= alpha * 255:
                image.putpixel((px, py), (*color, min(255, round(alpha * 255))))


def burst(shape, color):
    life, willow = LIFE[shape], shape == 'wilg'
    tail, step = (16, 0.05) if willow else (8, 0.036)
    frames = []
    for u in moments(life):
        image = Image.new('RGBA', CELL)
        fade = min(1, (life - u) / (life * 0.55))
        for k in range(tail - 1, -1, -1):
            v = u - k * step
            if v < 0:
                continue
            grow, fall = 1 - math.exp(-3 * v), (7 if willow else 5) * v * v
            for i, (dx, dy) in enumerate(points(shape)):
                x, y = CENTRE[0] + dx * grow, CENTRE[1] + dy * grow + fall
                if k:
                    put(image, x, y, 1, COLORS['goud'] if willow else COLORS[color], fade * 0.6 * (1 - k / tail))
                else:
                    blink = 0.3 if u > life * 0.45 and (i + int(u * 12)) % 3 == 0 else 1
                    put(image, x - 0.5, y - 0.5, 2, WHITE if u < 0.18 or i % 6 == 0 else COLORS[color], fade * blink)
        frames.append(image)
    return frames


def digit(char):
    """Een cijfer van 3 bij 5 blokken, elk van 3 bij 3 vonken: uit het midden open, en dan valt het uiteen."""
    life, frames = LIFE['cijfer'], []
    sparks = [
        ((i % 3 - 1.5) * 7.5 + a * 2.5, (i // 3 - 2.5) * 7 + b * 7 / 3)
        for i, bit in enumerate(GLYPHS[char]) if bit == '1' for a in range(3) for b in range(3)
    ]
    for u in moments(life):
        image = Image.new('RGBA', DIGIT)
        grow, fade = 1 - math.exp(-5 * u), min(1, (life - u) / (life * 0.4))
        for i, (dx, dy) in enumerate(sparks):
            fall = max(0, u - 2.6) ** 2 * (1.2 + i % 7 * 0.5)
            color = WHITE if u < 0.15 or (i + int(u * 5)) % 5 == 0 else COLORS['geel']
            put(image, DIGIT[0] / 2 + dx * grow, 19 + dy * grow + fall, 2, color, fade)
        frames.append(image)
    return frames


def sheet(frames):
    w, h = frames[0].size
    image = Image.new('RGBA', (w * COLS, h * math.ceil(FRAMES / COLS)))
    for i, frame in enumerate(frames):
        image.paste(frame, (i % COLS * w, i // COLS * h))
    return image.resize((image.width * SCALE, image.height * SCALE), Image.NEAREST)


def main():
    made = {name: burst(*how) for name, how in BURSTS.items()}
    made.update({char: digit(char) for char in GLYPHS})
    for name, frames in made.items():
        # Een palet van 128 kleuren met doorzichtigheid: een vel weegt dan een paar tientallen kB.
        sheet(frames).quantize(128, method=Image.Quantize.FASTOCTREE).save(os.path.join(OUT, f'vuurwerk-{name}.png'), optimize=True)
    if '--preview' in sys.argv:
        rows = [[frames[i] for i in (3, 7, 10, 13, 16, 19)] for frames in made.values()]
        out = Image.new('RGBA', (6 * 84 * 2, sum(row[0].height for row in rows)), '#0E1A36')
        y = 0
        for n, row in enumerate(rows):
            for i, frame in enumerate(row):
                out.alpha_composite(frame, (i * 84, y))
            y += row[0].height
        out.crop((0, 0, 504, y)).resize((1008, y * 2), Image.NEAREST).save(sys.argv[sys.argv.index('--preview') + 1])


if __name__ == '__main__':
    main()
