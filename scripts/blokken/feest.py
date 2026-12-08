"""VTK-dagen op het eiland (december 2026): wat er op de dag van een groot evenement in elke stad staat.

`python3 scripts/blokken/feest.py` schrijft `src/blokken/feest.json`. Apart van `maak.py`, met een eigen
kleurentabel, zodat `sprites.json` niet verandert wanneer hier iets bijkomt.

Drie zalen op een perceel van 60 bij 36, zoals een gebouw: de hal van de jobfair (zonder dak, met standen
en de blauwe loper), de tribune van de 24 urenloop (steigers, een zeil, vlaggetjes en ballonnen) en de zaal
van het galabal (de spaceshuttle op het podium, trussringen, een dansvloer vol pakken en jurken). Daarbij
wie die dag op straat loopt: lopers in de kleuren van de kringen (VTK in het fluogeel), supporters, mensen
in pak met de draagtas van de jobfair, en gasten in gala.

De zaal van het galabal is binnen: 's nachts houden het podium, de shuttle en de gasten hun daglicht
(`BINNEN`), de rest wordt nacht zoals elders. De app (`src/blokken/feest.ts`) kiest dat palet.
"""
import json, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
import maak
from vox import V, C, G, ground, tree
import straat

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')

# ── Nieuwe kleuren ─────────────────────────────────────────────────────────
C.update(
    tank='#D8782F', tank2='#C56A26',
    neon='#C9F03A', neon2='#B3DA2A', vtkgeel='#FFD23F', vtkgeel2='#E9BD2A', vtknavy='#1D2A5C', vtknavy2='#17224D',
    vtkblauw='#2C4A9E', zeil='#E6DCC4', zeil2='#D8CDB2', tapijt='#2F63D8', tapijt2='#2856BF', vloer='#C3C7D0', vloer2='#B8BCC6',
    paneel='#F1F2F5', paneel2='#E2E4EA', scherm='#20283B', donker='#23262F', zaal='#2A2D36', zaal2='#24272F',
    shuttle='#F4F2EC', shuttle2='#DAD6CC', tegel='#2B2F38', podium='#3A3E4A', rook='#F3C9D9', rook2='#E9B2C7',
    truss='#C9CED8', lamp='#FFE08A', jurk1='#B3262E', jurk2='#1F3A8A', jurk3='#C9A13B', jurk4='#5B2A6E', smoking='#1B1D24',
    hemd='#F4F5F7', tas1='#E9C33B', tas2='#7FBF4A', loper1='#1D2742', loper2='#58A8E8', loper3='#7A4A2A', loper4='#7E4FC4',
    loper5='#D8433A', loper6='#E8822F', short='#1B1E27', tapijtrood='#B3262E', tapijtrood2='#9E1F27',
    merk1='#14A38B', merk2='#E8572F', merk3='#6A3FC7', merk4='#D62E4C', merk5='#1F8FD8', merk6='#2E9E57', merk7='#F0A020',
)
# In de zaal van het galabal brandt het licht: deze kleuren krijgen 's nachts hun daglicht, warm aangelicht.
BINNEN = {maak.n(c) for c in ('shuttle', 'shuttle2', 'tank', 'tank2', 'tegel', 'rook', 'rook2', 'truss', 'lamp', 'jurk1', 'jurk2', 'jurk3', 'jurk4', 'smoking', 'hemd', 'huid', 'haar', 'blond', 'podium', 'tapijtrood', 'tapijtrood2', 'paneel', 'red', 'white')}

def rng(seed):
    return np.random.default_rng(seed)

FONT = {  # 3 breed, 5 hoog
    'V': ['#.#', '#.#', '#.#', '#.#', '.#.'], 'T': ['###', '.#.', '.#.', '.#.', '.#.'], 'K': ['#.#', '##.', '#..', '##.', '#.#'],
    'J': ['..#', '..#', '..#', '#.#', '.#.'], 'O': ['.#.', '#.#', '#.#', '#.#', '.#.'], 'B': ['##.', '#.#', '##.', '#.#', '##.'],
    'F': ['###', '#..', '##.', '#..', '#..'], 'A': ['.#.', '#.#', '###', '#.#', '#.#'], 'I': ['###', '.#.', '.#.', '.#.', '###'],
    'R': ['##.', '#.#', '##.', '#.#', '#.#'], 'S': ['.##', '#..', '.#.', '..#', '##.'], '2': ['##.', '..#', '.#.', '#..', '###'],
    '4': ['#.#', '#.#', '###', '..#', '..#'], 'U': ['#.#', '#.#', '#.#', '#.#', '###'], ' ': ['...'] * 5,
}
def tekst(v, s, x0, y, z0, c):
    """Letters op de voorkant (de kant met y), van links naar rechts langs x."""
    x = x0
    for ch in s:
        for r, row in enumerate(FONT[ch]):
            for u, q in enumerate(row):
                if q == '#': v.p(x + u, y, z0 + 4 - r, c)
        x += len(FONT[ch][0]) + 1

# ── Mensen ────────────────────────────────────────────────────────────────
def figuur(v, x, y, z, hemd, broek='been', haar='haar', huid='huid'):
    v.box(x, y, z, x + 2, y + 2, z + 3, broek); v.box(x, y, z + 3, x + 2, y + 2, z + 7, hemd)
    v.box(x, y, z + 7, x + 2, y + 2, z + 9, huid); v.box(x, y, z + 9, x + 2, y + 2, z + 10, haar)

def jurk(v, x, y, z, kleur, haar='haar'):
    v.box(x, y, z, x + 2, y + 2, z + 7, kleur); v.box(x, y, z + 7, x + 2, y + 2, z + 9, 'huid'); v.box(x, y, z + 9, x + 2, y + 2, z + 10, haar)
    v.p(x, y + 1, z + 8, haar); v.p(x, y, z + 8, haar)

def pak(v, x, y, z, haar='haar', huid='huid'):
    figuur(v, x, y, z, 'smoking', 'smoking', haar, huid)
    v.p(x + 1, y, z + 6, 'hemd'); v.p(x + 1, y + 1, z + 6, 'hemd')

def loper(kleur, stap):
    """Een loper die naar +x kijkt, met een stokje; `stap` wisselt de benen."""
    v = V(4, 3, 10)
    v.box(1, 0, 2, 3, 2, 3, 'short')
    if stap:
        v.p(3, 0, 1, 'huid'); v.p(3, 0, 0, 'zwart'); v.p(0, 1, 1, 'huid'); v.p(0, 1, 0, 'zwart')
    else:
        v.box(1, 0, 0, 3, 2, 2, 'huid'); v.p(1, 0, 0, 'zwart'); v.p(1, 1, 0, 'zwart'); v.p(2, 0, 0, 'zwart'); v.p(2, 1, 0, 'zwart')
    v.box(1, 0, 3, 3, 2, 7, kleur); v.box(1, 0, 7, 3, 2, 9, 'huid'); v.box(1, 0, 9, 3, 2, 10, 'haar')
    v.p(3, 0 if stap else 1, 5, 'vtkgeel' if kleur != 'neon' else 'vtknavy')  # het stokje
    return v

def wandelaar_pak(tas):
    v = V(3, 3, 10); figuur(v, 0, 0, 0, 'vtknavy', 'smoking'); v.p(1, 0, 6, 'hemd'); v.p(1, 1, 6, 'hemd')
    v.box(0, 2, 2, 2, 3, 6, tas); return v

def wandelaar_gala(kleur):
    v = V(3, 3, 10)
    if kleur == 'pak': pak(v, 0, 0, 0)
    else: jurk(v, 0, 0, 0, kleur, 'blond' if kleur in ('jurk2', 'jurk4') else 'haar')
    return v

def wandelaar_supporter(kleur):
    v = V(3, 3, 10); figuur(v, 0, 0, 0, kleur, 'been'); v.box(0, 2, 5, 1, 3, 9, 'vtkgeel'); v.p(0, 2, 9, 'vtknavy'); return v

# ── 24 urenloop: de tribune ──────────────────────────────────────────────────
def tribune():
    v = V(60, 36, 44); ground(v, 'cobble', 'cobble2'); r = rng(4)
    # vier treden die naar achter oplopen, op een steiger
    for i in range(4):
        y1 = 30 - 6 * i; y0 = y1 - 6; z = G + 4 + 5 * i
        v.box(2, y0, z - 1, 58, y1, z, 'steel', 'steel2')
        for x in range(2, 58, 6):
            v.box(x, y1 - 1, G, x + 1, y1, z + 6, 'steel2')
            for zz in range(G + 3, z, 4): v.box(x, y1 - 1, zz, min(58, x + 6), y1, zz + 1, 'steel')
        v.box(2, y1 - 1, z + 5, 58, y1, z + 6, 'steel')                     # de leuning
        for x in range(2, 58, 2):                                              # vlaggetjes onder de leuning
            c = 'vtkgeel' if (x // 2 + i) % 2 else 'vtkblauw'
            v.p(x, y1, z + 4, c); v.p(x + 1, y1, z + 4, c); v.p(x, y1, z + 3, c)
        for x in range(3, 57, 3):                                              # supporters
            if r.random() < .82:
                c = r.choice(['vtknavy', 'vtkblauw', 'vtkgeel', 'neon', 'white', 'vtknavy', 'loper2'])
                yy = y1 - 4 + int(r.integers(0, 2))
                figuur(v, x, yy, z, c, 'been', r.choice(['haar', 'blond', 'zwart']))
                if r.random() < .3: v.box(x, yy + 1, z + 10, x + 1, yy + 2, z + 12, 'huid')   # een arm in de lucht
    # het doek van VTK op de onderste leuning
    v.box(8, 30, G + 1, 34, 31, G + 9, 'vtknavy', 'vtknavy2'); tekst(v, 'VTK', 15, 31, G + 3, 'white')
    v.box(38, 30, G + 1, 54, 31, G + 8, 'vtkgeel', 'vtkgeel2'); tekst(v, '4', 44, 31, G + 2, 'vtknavy')
    # het zeil op palen, enkel boven de achterste twee treden, met lampen aan de rand
    top = G + 38
    for x in (2, 29, 57):
        v.box(x, 3, G, x + 1, 4, top, 'steel2'); v.box(x, 17, G + 14, x + 1, 18, top - 2, 'steel2')
    for y in range(2, 19):
        z = top - (y - 2) // 8
        v.box(1, y, z, 59, y + 1, z + 1, 'zeil', 'zeil2')
    for x in range(4, 57, 4): v.p(x, 18, top - 3, 'lamp')
    for x in range(1, 59):                                                    # een lichtsnoer langs de onderste leuning
        if x % 3 == 0: v.p(x, 31, G + 9, 'lamp')
    # ballonnen, blauw en geel, aan de twee uiteinden
    for bx in (1, 56):
        for k, (dx, dy, dz) in enumerate(((0, 30, 10), (2, 31, 12), (1, 29, 14), (3, 30, 9))):
            v.box(bx + dx, dy, G + dz, bx + dx + 2, dy + 2, G + dz + 2, 'vtkblauw' if k % 2 else 'vtkgeel')
    return v

# ── Jobfair: een hal zonder dak, met standen en blauwe loper ───────────────────
def jobfair():
    v = V(60, 36, 40); v.box(0, 0, 0, 60, 36, 1, '#A4A9B7', '#979DAC'); v.box(0, 0, 1, 60, 36, 2, 'vloer', 'vloer2', 1)
    v.box(0, 17, 1, 60, 20, 2, 'tapijt', 'tapijt2', 1); v.box(27, 0, 1, 31, 36, 2, 'tapijt', 'tapijt2', 1)
    v.box(0, 0, G, 60, 2, G + 18, 'paneel', 'paneel2'); v.box(0, 0, G, 2, 36, G + 18, 'paneel', 'paneel2')   # achter- en zijwand
    for x in range(4, 58, 8): v.box(x, 1, G + 18, x + 1, 2, G + 20, 'steel2')
    v.box(10, 2, G + 10, 50, 3, G + 17, 'vtknavy', 'vtknavy2'); tekst(v, 'JOBFAIR', 16, 3, G + 11, 'white')
    tekst(v, 'VTK', 41, 3, G + 11, 'vtkgeel')
    merken = ['merk1', 'merk2', 'merk3', 'merk4', 'merk5', 'merk6', 'merk7', 'merk2', 'merk5', 'merk1']
    k = 0
    def stand(x0, y0, w, d, kleur, hoog):
        """Achterwand en linkerwand in wit, een kleurvlak met het merk, een toog, een scherm en een banner."""
        v.box(x0, y0, G, x0 + w, y0 + 1, G + hoog, 'paneel', 'paneel2')
        v.box(x0, y0, G, x0 + 1, y0 + d, G + hoog, 'paneel', 'paneel2')
        v.box(x0 + 1, y0, G + hoog - 5, x0 + w, y0 + 1, G + hoog, kleur)
        v.box(x0 + 2, y0 + d - 2, G, x0 + w - 2, y0 + d - 1, G + 5, 'paneel'); v.box(x0 + 2, y0 + d - 2, G + 4, x0 + w - 2, y0 + d - 1, G + 5, kleur)
        v.box(x0 + w - 4, y0 + 1, G + 2, x0 + w - 2, y0 + 2, G + 7, 'scherm')
        v.box(x0 + 2, y0 + 2, G, x0 + 4, y0 + 3, G + 10, kleur); v.box(x0 + 2, y0 + 3, G + 6, x0 + 4, y0 + 3 + 1, G + 8, 'white')
    for x0 in (3, 14, 33, 44):
        stand(x0, 3, 10, 12, merken[k], 13); k += 1
    for x0 in (3, 14, 33, 44):
        stand(x0, 23, 10, 10, merken[k], 7); k += 1
    r = rng(11)
    for x, y in ((24, 10), (35, 18), (8, 19), (52, 19)):                          # statafels
        v.box(x, y, G, x + 1, y + 1, G + 7, 'paneel'); v.box(x - 1, y - 1, G + 7, x + 2, y + 2, G + 8, 'paneel2')
    spots = [(28, 4), (29, 9), (27, 13), (21, 18), (12, 17), (5, 18), (40, 17), (46, 18), (55, 18), (28, 23), (29, 28), (27, 32),
             (8, 10), (17, 8), (38, 10), (49, 11), (7, 27), (19, 28), (38, 26), (50, 27), (33, 19), (16, 19)]
    for i, (x, y) in enumerate(spots):
        if i % 3 == 0: pak(v, x, y, G, r.choice(['haar', 'zwart', 'blond']))
        elif i % 3 == 1:
            figuur(v, x, y, G, r.choice(['vtknavy', 'white', 'loper2', '#7B3F6B', 'green']), 'been', r.choice(['haar', 'blond', 'zwart']))
            v.box(x + 2, y, G + 3, x + 3, y + 2, G + 6, r.choice(['tas1', 'tas2']))
        else: figuur(v, x, y, G, 'smoking', 'smoking', r.choice(['haar', 'blond'])); v.p(x + 1, y, G + 6, 'hemd')
    return v

# ── Galabal: de zaal, het podium met de spaceshuttle, de trussringen en de dansvloer ────
def galabal():
    v = V(60, 36, 52); v.box(0, 0, 0, 60, 36, 1, 'donker'); v.box(0, 0, 1, 60, 36, 2, 'zaal', 'zaal2', 1)
    v.box(0, 0, G, 60, 2, G + 16, 'donker'); v.box(0, 0, G, 2, 36, G + 16, 'donker')
    for x in range(4, 58, 6): v.p(x, 2, G + 12, 'lamp')
    v.box(16, 2, G, 44, 12, G + 5, 'podium')
    v.box(25, 9, G + 5, 35, 11, G + 9, 'podium'); v.box(25, 10, G + 9, 35, 11, G + 10, 'red')     # de dj-tafel
    figuur(v, 29, 7, G + 5, 'smoking', 'smoking', 'blond')
    # de spaceshuttle, rechtop: de oranje tank, twee witte boosters en de orbiter ervoor, met zijn deltavleugels naar ons
    cx, cy = 30, 4
    v.box(cx - 2, cy - 2, G + 5, cx + 3, cy + 2, G + 38, 'tank', 'tank2')
    for k in range(6): v.box(cx - 2 + k // 2, cy - 2 + k // 3, G + 38 + k, cx + 3 - k // 2, cy + 2 - k // 3, G + 39 + k, 'tank2')
    for bx in (cx - 5, cx + 4):
        v.box(bx, cy - 1, G + 5, bx + 2, cy + 1, G + 34, 'shuttle', 'shuttle2'); v.box(bx, cy - 1, G + 34, bx + 2, cy + 1, G + 36, 'shuttle2'); v.p(bx, cy, G + 36, 'shuttle')
        v.box(bx, cy - 1, G + 5, bx + 2, cy + 1, G + 8, 'tegel')
    oy = cy + 2
    v.box(cx - 1, oy, G + 7, cx + 2, oy + 3, G + 32, 'shuttle', 'shuttle2')                 # de romp
    for k in range(5): v.box(cx - 1 + (k > 2), oy, G + 32 + k, cx + 2 - (k > 2), oy + 3 - k // 2, G + 33 + k, 'shuttle')
    v.box(cx - 1, oy + 2, G + 35, cx + 2, oy + 3, G + 37, 'tegel')                          # de zwarte neus
    for k in range(14):                                                                     # de vleugels: breed onderaan
        half = max(1, (14 - k) // 2 + 1)
        v.box(cx - 1 - half, oy + 1, G + 8 + k, cx + 2 + half, oy + 2, G + 9 + k, 'shuttle2' if k % 4 else 'shuttle')
    v.box(cx - 1 - 8, oy + 1, G + 8, cx + 2 + 8, oy + 2, G + 9, 'tegel')
    v.box(cx, oy - 1, G + 5, cx + 1, oy, G + 16, 'shuttle')                                 # het staartroer
    v.box(cx - 1, oy + 3, G + 9, cx + 2, oy + 4, G + 12, 'tegel')                            # de motoren
    for x in range(cx - 9, cx + 11):                                                         # rook onderaan
        for z in range(G + 5, G + 10):
            if (x * 7 + z * 3) % 4: v.p(x, oy + 4 + (x % 2), z, 'rook' if (x + z) % 3 else 'rook2')
    # trussringen boven de dansvloer
    import math
    for (rx, ry, rr) in ((13, 21, 6), (46, 21, 6), (30, 26, 6)):
        z = G + 26
        for a in range(0, 360, 6):
            x = int(round(rx + rr * math.cos(math.radians(a)))); y = int(round(ry + rr * .9 * math.sin(math.radians(a))))
            v.p(x, y, z, 'truss'); v.p(x, y, z + 1, 'truss' if a % 12 else 'steel2')
            if a % 45 == 0: v.p(x, y, z - 1, 'lamp')
    # de dansvloer: pakken en jurken
    r = rng(7)
    for y in range(13, 34, 3):
        for x in range(4, 58, 3):
            if r.random() < .7:
                xx, yy = x + int(r.integers(0, 2)), y + int(r.integers(0, 2))
                if 16 <= xx < 44 and yy < 13: continue
                c = r.choice(['pak', 'pak', 'jurk1', 'jurk2', 'jurk3', 'jurk4', 'pak'])
                if c == 'pak': pak(v, xx, yy, G, r.choice(['haar', 'blond', 'zwart']))
                else: jurk(v, xx, yy, G, c, r.choice(['haar', 'blond', 'zwart']))
    # de kassa vooraan rechts, met rode gordijnen
    v.box(50, 31, G, 58, 35, G + 10, 'red', 'tapijtrood2'); v.box(50, 34, G + 10, 58, 35, G + 14, 'vtknavy'); tekst(v, 'VTK', 51, 35, G + 10, 'white')
    return v

# rode loper naar de ingang, buiten de zaal: op de stoep van het perceel
def galabal_loper(v):
    v.box(20, 34, 1, 40, 36, 2, 'tapijtrood', 'tapijtrood2', 1)


maak.LIT[maak.n('lamp')] = maak.n('#FFE7A0')
BINNEN = {maak.n(c) for c in ('shuttle', 'shuttle2', 'tank', 'tank2', 'tegel', 'rook', 'rook2', 'truss', 'lamp', 'jurk1', 'jurk2', 'jurk3', 'jurk4',
                              'smoking', 'hemd', 'huid', 'haar', 'blond', 'podium', 'tapijtrood', 'tapijtrood2', 'paneel', 'red', 'white')}

def binnen(theme, c, s):
    """Daglicht, iets warmer: de spots op het podium."""
    col = maak.color(theme, False, c, s)
    return tuple(int(min(255, q * f)) for q, f in zip(col, (1.0, .82, .78)))

LOPERS = ['neon', 'loper1', 'loper2', 'loper3', 'loper4', 'loper5', 'loper6', 'vtknavy']
GALA = ['pak', 'jurk1', 'jurk2', 'jurk3', 'jurk4']
SUPPORTERS = ['vtknavy', 'vtkblauw', 'neon']
TASSEN = ['tas1', 'tas2']

if __name__ == '__main__':
    vol = lambda v: dict(maak.encode(maak.iso_index(v)), x=v.X, y=v.Y)
    vier = lambda v: {k: vol(w) for k, w in straat.richtingen(v).items()}
    g = galabal(); galabal_loper(g)
    zalen = {'jobfair': maak.encode(maak.iso_index(jobfair())), 'urenloop': maak.encode(maak.iso_index(tribune())),
             'galabal': maak.encode(maak.iso_index(g))}
    figuren = dict(
        lopers=[[vier(loper(c, s)) for s in (0, 1)] for c in LOPERS],
        supporters=[vier(wandelaar_supporter(c)) for c in SUPPORTERS],
        pakken=[vier(wandelaar_pak(t)) for t in TASSEN],
        gala=[vier(wandelaar_gala(c)) for c in GALA],
    )
    palettes = {}
    for t in ('gewoon', 'herfst', 'lente', 'winter'):
        for k in (0, 1):
            palettes[f'{t}-{"nacht" if k else "dag"}'] = ''.join('%02x%02x%02x' % maak.color(t, k, c, s) for c, s in maak.KEYS)
        palettes[f'{t}-binnen'] = ''.join('%02x%02x%02x' % (binnen(t, c, s) if c in BINNEN else maak.color(t, 1, c, s)) for c, s in maak.KEYS)
    out = os.path.join(ROOT, 'src', 'blokken', 'feest.json')
    json.dump(dict(palettes=palettes, venues=zalen, street=figuren), open(out, 'w'), separators=(',', ':'))
    print('feest.json', os.path.getsize(out) // 1024, 'kB,', len(maak.KEYS), 'kleuren')
