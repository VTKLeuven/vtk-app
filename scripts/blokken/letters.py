#!/usr/bin/env python3
"""De letters en het logo voor het beeld en het filmpje van Blok Wrapped (28 december 2026).

    python3 scripts/blokken/letters.py

De app tekent dat beeld zelf, pixel per pixel (`src/blokken/wrapped/raster.ts`), en kan daar geen
lettertype gebruiken. Dit schrijft de omtrek van elke letter van Inter die erop kan staan naar
`src/blokken/wrapped/letters.json`. Vraagt fonttools.

Een letter is `[breedte, omtrek, ...]` in 1000sten van de hoogte, een omtrek een rij `x, y, soort`
met soort 1 voor een punt op de lijn en 0 voor een stuurpunt van een kwadratische kromme.
"""
import json
import re
from pathlib import Path

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
INTER = ROOT / 'node_modules/@expo-google-fonts/inter'
FONTS = {'bold': '700Bold/Inter_700Bold.ttf', 'semibold': '600SemiBold/Inter_600SemiBold.ttf'}
LETTERS = ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzéëï.,:%'
EM = 1000
LOGO_WIDTH = 1000


def outline(font, letter):
    glyphs = font.getGlyphSet()
    name = font.getBestCmap()[ord(letter)]
    scale = EM / font['head'].unitsPerEm
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    contours = []
    for verb, points in pen.value:
        points = [(round(x * scale), round(y * scale)) for x, y in (p for p in points if p)]
        if verb == 'moveTo':
            contours.append([*points[0], 1])
        elif verb == 'lineTo':
            contours[-1] += [*points[0], 1]
        elif verb == 'qCurveTo':
            for x, y in points[:-1]:
                contours[-1] += [x, y, 0]
            contours[-1] += [*points[-1], 1]
        elif verb not in ('closePath', 'endPath'):
            raise SystemExit(f'{letter}: {verb} kennen we niet')
    return [round(glyphs[name].width * scale), *contours]


def logo():
    """Het logo als veelhoek: de krommen zijn met acht stukjes al recht."""
    svg = (ROOT / 'store/posters/bron/vtk-logo.svg').read_text()
    width, height = map(float, re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg).groups())
    tokens = re.findall(r'[A-Z]|-?[\d.]+', re.search(r' d="([^"]+)"', svg).group(1))
    points, at, verb = [], 0, ''
    while at < len(tokens):
        if tokens[at].isalpha():
            verb = tokens[at]
            at += 1
            continue
        size = {'M': 2, 'L': 2, 'C': 6}[verb]
        values = list(map(float, tokens[at:at + size]))
        at += size
        if verb == 'C':
            (x0, y0), (x1, y1, x2, y2, x3, y3) = points[-1], values
            for step in range(1, 9):
                t = step / 8
                u = 1 - t
                points.append((u**3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t**3 * x3,
                               u**3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t**3 * y3))
        else:
            points.append(tuple(values))
    scale = LOGO_WIDTH / width
    # Zoals een letter: y loopt naar boven.
    return [LOGO_WIDTH, [v for x, y in points for v in (round(x * scale), round((height - y) * scale), 1)]]


out = {name: {letter: outline(TTFont(INTER / path), letter) for letter in LETTERS} for name, path in FONTS.items()}
out['logo'] = logo()
target = ROOT / 'src/blokken/wrapped/letters.json'
target.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n')
print(f'{target.relative_to(ROOT)}: {target.stat().st_size // 1024} kB')
