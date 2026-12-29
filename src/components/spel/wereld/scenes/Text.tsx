import { StyleSheet, Text, View } from 'react-native';

import { FONTS } from '../../../../theme/tokens';
import { MathText, mathSize } from '../MathText';
import { gedraaid } from '../../../../spel/blok/blok';
import { kanPunten, kolf, meter, punten, type Vel } from '../../../../spel/blok/snel';
import { T, fitText } from '../svg';
import { Tekening } from './Tekening';
import type { SceneProps } from './types';

/**
 * De voorwerpen met een tekst erop: de rekenmachine, de plooimeter, de tegel uit het
 * periodiek systeem, het krijtbord, het ruitjespapier, het complexe vlak, het klapbord en het
 * labo. De kleuren horen bij de tekening, zoals bij de stad; wat het hele scherm kleurt, staat
 * in `WORLDS`.
 */

const LCD = '#1E2A18';

export function Calculator({ visual, w, h }: SceneProps<'big'>) {
  const bw = Math.min(w - 36, 440);
  const bh = Math.min(h - 22, bw * 1.18);
  const x = (w - bw) / 2;
  const y = (h - bh) / 2 - 3;
  const top = Math.min(58, bh * 0.17);
  const lcdY = y + top + 12;
  const lcdH = bh - top - 28;
  const lcdW = bw - 28;
  const cell = Math.min(34, bw / 11);
  const p = punten(visual.text);
  // Eén stip is een heel aantal pixels, met een voeg ertussen.
  const stip = Math.max(4, 2 * Math.floor(Math.min((lcdW - 30) / p.w, (lcdH * 0.5) / 7, 14) / 2));
  const gewoon = kanPunten(visual.text);
  const size = fitText(visual.text, lcdW - 40, Math.min(84, lcdH * 0.36), 0.58);
  const teken = (v: Vel) => {
    v.blok(x, y, bw, bh, '#1F2740', { dik: 5, rond: 5, vlek: 29, rand: 2 });
    v.r(x + bw - 26 - 4 * (cell + 3), y + 13, 4 * (cell + 3) + 7, top - 10, '#10162A', 1);
    for (let i = 0; i < 4; i += 1) {
      const [cx, cy] = [x + bw - 22 - (4 - i) * (cell + 3), y + 16];
      v.r(cx, cy, cell, top - 16, (a, b) => ((a + b) % 9 < 2 ? '#7A4A67' : b < v.Y(cy) + 4 ? '#57344A' : '#3A2230'));
    }
    v.r(x + 11, lcdY - 3, lcdW + 6, lcdH + 6, '#10162A', 3);
    v.r(x + 14, lcdY, lcdW, lcdH, (a, b) => { const f = (b - v.Y(lcdY)) / v.M(lcdH); return f < 0.03 ? '#9DB081' : f < 0.4 || (f < 0.5 && (a + b) % 2) ? '#CBDAB0' : '#BFD1A2'; }, 2);
    const zet = (i: number, j: number, c: string, sx: number, sy: number) => v.r(sx + i * stip, sy + j * stip, stip - 2, stip - 2, c);
    const rechts = x + 14 + lcdW - 16 - p.w * stip;
    const sy = lcdY + lcdH * 0.42 - 3.5 * stip;
    const kol = Math.floor((lcdW - 26) / stip);
    for (let j = 0; j < 7; j += 1) for (let i = p.w - kol; i < p.w; i += 1) zet(i, j, '#C1D1A6', rechts, sy);
    if (gewoon) {
      for (const [i, j] of p.op) v.r(rechts + i * stip + 2, sy + j * stip + 2, stip - 2, stip - 2, '#9FB283');
      for (const [i, j] of p.op) zet(i, j, LCD, rechts, sy);
    }
    v.r(x + 30, lcdY + lcdH * 0.68, lcdW - 32, 2, '#8FA573');
    const d = Math.max(4, 2 * Math.round(stip * 0.32));
    for (const [i, j] of punten('=').op) v.r(x + 32 + i * d, lcdY + lcdH * 0.84 - 3.5 * d + j * d, d - 1, d - 1, LCD);
    v.r(x + bw - 14 - 22 - stip * 4, lcdY + lcdH * 0.76, stip * 4, lcdH * 0.16, (a, b) => ((a + b) % 2 ? '#A3B689' : '#8FA573'));
  };
  return (
    <Tekening id={`reken:${visual.text}`} w={w} h={h} px={2} teken={teken}>
      <T x={x + 22} y={y + top * 0.72 + 4} s={18} c="#E8ECF6" a="start">
        VTK 82
      </T>
      {gewoon ? null : (
        <T x={x + bw - 36} y={lcdY + lcdH * 0.42 + size * 0.36} s={size} c={LCD} a="end">
          {visual.text}
        </T>
      )}
    </Tekening>
  );
}


export function FoldingRule({ visual, w, h }: SceneProps<'big'>) {
  const cw = Math.min(w - 64, 360);
  const ch = Math.min(190, h * 0.52);
  const x = (w - cw) / 2;
  const y = (h - ch) / 2;
  const size = fitText(visual.text, cw - 36, Math.min(84, ch * 0.52), 0.58);
  return (
    <Tekening
      id={`meter:${cw}`}
      w={w}
      h={h}
      px={2}
      teken={(v) => {
        meter(v, w / 2 - 15, y - 40, -13);
        meter(v, w / 2 + 15, y + ch + 40, -13);
        v.r(x + 3, y + 12, cw, ch, (a, b) => ((a + b) % 2 ? '#0F5B61' : '#125C63'), 4);
        v.blok(x, y, cw, ch, '#FFFDF6', { dik: 5, rond: 4, rand: 2 });
        for (const [a, b] of [[x + 12, y + 12], [x + cw - 12, y + 12], [x + 12, y + ch - 12], [x + cw - 12, y + ch - 12]]) { v.c(a, b, 4, '#B9D6D6'); v.r(a - 3, b - 1, 6, 1, '#5E8F92'); }
      }}
    >
      <T x={w / 2} y={y + ch / 2 + size * 0.36} s={size} c="#14343A">
        {visual.text}
      </T>
    </Tekening>
  );
}

/** Een paneel met een lamp per bit; bij veel bits worden de lampen kleiner. */
export function LampPanel({ visual, w, h }: SceneProps<'big'>) {
  const bits = [...visual.text];
  const pw = Math.min(w - 28, 520);
  const x = (w - pw) / 2;
  const slot = (pw - 36) / bits.length;
  const r = Math.min(40, slot * 0.39);
  const ph = Math.min(h - 18, r * 2 + 210);
  const y = (h - ph) / 2 - 2;
  const boxH = Math.min(ph * 0.46, r * 2 + 48);
  const digit = Math.min(58, slot * 0.86);
  const switchH = Math.min(62, ph - boxH - digit - 62);
  const digitY = y + 20 + boxH + digit * 0.95;
  const teken = (v: Vel) => {
    v.blok(x, y, pw, ph, '#F2E6CF', { dik: 5, rond: 4, vlek: 31, rand: 2 });
    for (const [a, b] of [[x + 13, y + ph - 13], [x + pw - 13, y + ph - 13]]) { v.knop(a, b, 6, '#C7B48E'); v.l(a - 3, b - 3, a + 2, b + 2, '#7E6C48', 2); }
    v.r(x + 12, y + 12, pw - 24, boxH + 4, '#C7B48E', 3);
    v.r(x + 14, y + 14, pw - 28, boxH, (i, j) => (j < v.Y(y + 14) + 3 ? '#171B28' : (i + j * 2) % 13 === 0 ? '#2F3548' : '#2A2F40'), 3);
    bits.forEach((bit, index) => {
      const cx = x + 18 + slot * (index + 0.5);
      const cy = y + 14 + boxH / 2;
      const on = bit === '1';
      if (on) v.gloed(cx, cy, r * 1.34, '#A8762A', 0.7);
      v.knop(cx, cy, r, '#59627A');
      v.c(cx, cy, r * 0.86, '#0F1320');
      const [mx, my, R] = [cx / v.px, cy / v.px, (r * 0.78) / v.px];
      v.c(cx, cy, r * 0.78, (i, j) => {
        const d = Math.hypot(i + 0.5 - mx, j + 0.5 - my) / R;
        const q = Math.hypot(i + 0.5 - mx + R * 0.34, j + 0.5 - my + R * 0.36) / R;
        if (on) return q < 0.24 ? '#FFFFFF' : q < 0.5 || (q < 0.62 && (i + j) % 2) ? '#FFF1B0' : d > 0.84 ? '#E0A21C' : '#FFD23F';
        return q < 0.18 ? '#8A6A58' : q < 0.5 ? '#5C4334' : d > 0.84 ? '#33231B' : '#4A3428';
      });
      if (switchH > 26) {
        const sw = switchH * 0.56;
        v.r(cx - sw / 2 - 2, digitY + 12, sw + 4, switchH + 4, '#C7B48E', 2);
        v.r(cx - sw / 2, digitY + 14, sw, switchH, '#2A2F40', 2);
        v.blok(cx - sw / 2 + 4, digitY + (on ? 17 : 15 + switchH * 0.48), sw - 8, switchH * 0.4, on ? '#FF7A52' : '#F2E6CF', { dik: 2, rond: 1 });
      }
    });
  };
  return (
    <Tekening id={`bits:${visual.text}`} w={w} h={h} px={2} teken={teken}>
      {bits.map((bit, index) => (
        <T key={index} x={x + 18 + slot * (index + 0.5)} y={digitY} s={digit} c="#2A2F40">
          {bit}
        </T>
      ))}
    </Tekening>
  );
}


export function ElementTile({ visual, w, h }: SceneProps<'big'>) {
  const th = Math.min(h - 24, 330);
  const tw = Math.min(w - 90, th * 0.8);
  const x = (w - tw) / 2;
  const y = (h - th) / 2 - 4;
  const size = Math.min(tw * (visual.text.length > 1 ? 0.66 : 0.84), th * 0.6);
  return (
    <Tekening
      id="element"
      w={w}
      h={h}
      px={3}
      teken={(v) => {
        v.r(x + 9, y + 18, tw, th - 6, (i, j) => ((i + j) % 2 ? '#3B2678' : '#4C3392'), 4);
        v.blok(x, y, tw, th - 15, '#FFF6DC', { dik: 6, rond: 4, rand: 2 });
        v.r(x + 15, y + 15, tw - 30, th - 45, '#D9C48C', 2);
        v.r(x + 15, y + 18, tw - 30, th - 48, (i, j) => ((i * 3 + j * 5) % 29 === 0 ? '#EFDFB2' : '#F8ECC8'), 2);
      }}
    >
      <T x={w / 2} y={y + (th - 12) / 2 + size * 0.36} s={size} c="#2E1D63">
        {visual.text}
      </T>
    </Tekening>
  );
}

export function Chalkboard({ visual, w, h }: SceneProps<'big'>) {
  const formula = visual.text.replace('f(x) = ', '');
  const size = mathSize(formula, w - 60, h * 0.5, 92);
  return (
    <View style={[styles.fill, { width: w, height: h }]}>
      <View style={styles.under}>
        <Tekening
          id="bord"
          w={w}
          h={h}
          px={3}
          teken={(v) => {
            // Krijt en een spons, op de richel.
            v.blok(24, h - 15, 54, 9, '#FFFFFF', { dik: 2, rond: 1 });
            v.blok(90, h - 15, 30, 9, '#FFD23F', { dik: 2, rond: 1 });
            v.blok(w - 106, h - 27, 78, 12, '#5A4030', { dik: 0, rond: 1 });
            v.blok(w - 106, h - 15, 78, 9, '#E9DCC6', { dik: 2, rond: 0, vlek: 3 });
          }}
        />
      </View>
      <View style={styles.chalk}>
        <MathText text="f(x) =" size={Math.min(46, h * 0.16)} color="#BFD8CB" />
        <MathText text={formula} size={size} color="#FFFFFF" />
      </View>
    </View>
  );
}


const PEN = '#1B3FA8';

export function PaperMatrix({ visual, w, h }: SceneProps<'matrix'>) {
  const n = visual.rows.length;
  const side = Math.min(w - 110, h - 30, 330);
  const height = side * (n === 2 ? 0.92 : 1);
  const x = (w - side) / 2;
  const y = (h - height) / 2;
  const cell = (side - 44) / n;
  const row = (height - 28) / n;
  const size = Math.min(cell * 0.56, row * 0.62);
  const teken = (v: Vel) => {
    for (const k of [0, 1]) {
      const q = k ? x + side : x;
      const s = k ? -1 : 1;
      v.pad([[q + 28 * s, y + 4], [q + 4 * s, y + 4], [q + 4 * s, y + height - 4], [q + 28 * s, y + height - 4]], PEN, 7);
      v.r(k ? q - 2 : q, y + 4, 2, height - 8, '#4467C4');
    }
    // De balpen naast het blad.
    const b = gedraaid(62, 189, (u, q) => {
      if (q < -58 || q > 58 || Math.abs(u) > 4) return null;
      if (q > 46) return Math.abs(u) <= (58 - q) / 3 ? (q > 53 ? PEN : '#D9DEE8') : null;
      if (q < -38) return Math.abs(u) > (q < -55 ? 2 : 3.5) ? null : u > 1 ? '#9A7A18' : u < -1 ? '#E9CC62' : '#C9A227';
      if (q > 43) return '#C9A227';
      return u > 2 ? '#071440' : u < -1.2 && u > -2.6 ? '#4A69BE' : '#0B1F5C';
    });
    const s = gedraaid(62, 189, (u, q) => (q > -58 && q < 50 && Math.abs(u) <= 3.5 ? '#DAD9D2' : null));
    v.plak(s, w - 20, h * 0.5 + 6, 'midden');
    v.plak(b, w - 26, h * 0.5, 'midden');
  };
  return (
    <Tekening id={`matrix:${n}`} w={w} h={h} px={2} teken={teken}>
      {visual.rows.map((values, r) =>
        values.map((value, c) => (
          <T key={`${r}:${c}`} x={x + 22 + cell * (c + 0.5)} y={y + 14 + row * (r + 0.5) + size * 0.36} s={size} c={PEN}>
            {value < 0 ? `−${-value}` : String(value)}
          </T>
        )),
      )}
    </Tekening>
  );
}

export function ComplexPlane({ visual, w, h }: SceneProps<'big'>) {
  const cy = h / 2;
  const cw = Math.min(w - 92, 460);
  // Een som breekt op haar plusteken over twee regels; dan blijven de cijfers groot.
  const split = visual.text.indexOf(') + (');
  const lines = split > 0 ? [visual.text.slice(0, split + 1), visual.text.slice(split + 2)] : [visual.text];
  const ch = Math.min(h * 0.62, lines.length === 2 ? 190 : 150);
  const size = Math.min(...lines.map((line) => mathSize(line, cw - 36, (ch - 24) / lines.length, 74)));
  return (
    <View style={[styles.fill, { width: w, height: h }]}>
      <View style={styles.under}>
        <Tekening
          id={`vlak:${ch}`}
          w={w}
          h={h}
          px={2}
          teken={(v) => {
            const m = Math.min(w, h) * 0.52;
            [1, 0.76, 0.53, 0.3].forEach((part, i) => {
              v.ring(w / 2, cy, m * part, m * part - 4, '#5452A8');
              v.gloed(w / 2, cy, m * part, ['#2D2C74', '#33327E', '#3A3888', '#413F92'][i]);
            });
            v.r(8, cy - 1, w - 20, 3, '#8E8CF0');
            v.r(w / 2 - 1, 12, 3, h - 18, '#8E8CF0');
            v.poly([[w - 18, cy - 9], [w - 4, cy], [w - 18, cy + 9]], '#8E8CF0');
            v.poly([[w / 2 - 9, 18], [w / 2, 3], [w / 2 + 9, 18]], '#8E8CF0');
            for (let i = -6; i <= 6; i += 1) if (i) { v.r(w / 2 + (i * w) / 15 - 1, cy - 5, 2, 11, '#8E8CF0'); v.r(w / 2 - 5, cy + (i * h) / 15 - 1, 11, 2, '#8E8CF0'); }
            v.blok((w - cw) / 2, cy - ch / 2, cw, ch, '#FFF2F6', { dik: 5, rond: 4, rand: 2 });
          }}
        />
      </View>
      <Text style={[styles.axis, { right: 12, top: cy - 34 }]}>Re</Text>
      <Text style={[styles.axis, { left: w / 2 + 14, top: 2 }]}>Im</Text>
      <View style={styles.center}>
        {lines.map((line, index) => (
          <MathText key={index} text={line} size={size} color="#28276B" />
        ))}
      </View>
    </View>
  );
}

/** Een klapbord met drie op twee vakken; het laatste is wat je zoekt. */
export function FlipBoard({ visual, w, h }: SceneProps<'big'>) {
  const values = visual.text.split(', ');
  const bw = Math.min(w - 28, 460);
  const bh = Math.min(h - 34, bw * 0.98);
  const x = (w - bw) / 2;
  const y = (h - bh) / 2 + 10;
  const gap = 9;
  const cw = (bw - 28 - gap * 2) / 3;
  const ch = (bh - 28 - gap) / 2;
  const size = Math.min(ch * 0.46, ...values.map((value) => fitText(value, cw - 26, 68, 0.62)));
  const plek = (index: number) => [x + 14 + (index % 3) * (cw + gap), y + 14 + Math.floor(index / 3) * (ch + gap)];
  const teken = (v: Vel) => {
    for (const q of [x + bw * 0.16, x + bw * 0.84]) for (let k = -4; k < y + 6; k += 8) v.r(q - (((k + 4) / 8) % 2 ? 2 : 5), k, ((k + 4) / 8) % 2 ? 4 : 10, 7, ((k + 4) / 8) % 2 ? '#5A6276' : '#3A4153');
    v.blok(x, y, bw, bh, '#1B1F2A', { dik: 5, rond: 3, vlek: 37, rand: 2 });
    values.forEach((value, index) => {
      const [vx, vy] = plek(index);
      const asked = value === '?';
      const [top, bottom] = asked ? ['#FFD23F', '#EFBB1A'] : ['#3A4152', '#2A303E'];
      v.r(vx, vy, cw, ch, bottom, 2);
      v.r(vx, vy, cw, ch / 2, top, 2);
      v.r(vx + 4, vy, cw - 8, 2, asked ? '#FFE993' : '#566077');
      v.r(vx + 4, vy + ch - 3, cw - 8, 3, asked ? '#C9981A' : '#171B25');
      v.r(vx, vy + ch / 2 - 2, cw, 3, asked ? '#B98A12' : '#10131B');
      v.r(vx, vy + ch / 2 + 1, cw, 2, asked ? '#FFDD6E' : '#3F475A');
      for (const q of [vx - 1, vx + cw - 5]) v.r(q, vy + ch / 2 - 10, 6, 20, (_, j) => (j < v.Y(vy + ch / 2 - 10) + 2 ? '#A3ADBE' : '#6D7686'));
    });
  };
  return (
    <Tekening id={`klap:${values.length}`} w={w} h={h} px={2} teken={teken}>
      {values.map((value, index) => (
        <T key={index} x={plek(index)[0] + cw / 2} y={plek(index)[1] + ch / 2 + size * 0.36} s={size} c={value === '?' ? '#14171F' : '#FFFFFF'}>
          {value}
        </T>
      ))}
    </Tekening>
  );
}


/**
 * De reactie op een kaart, met een leeg vak voor elke stof, en het glaswerk eronder als decor:
 * een kleur geven aan waterstof zou liegen. Past ze niet op een regel, dan komt de rechterkant
 * eronder.
 */
export function LabReaction({ visual, w, h }: SceneProps<'big'>) {
  const [left, right] = visual.text.split(' → ').map((side) => side.split(' + '));
  const cw = Math.min(w - 28, 560);
  const units = (names: string[]) => names.reduce((sum, name) => sum + chemWidth(name) + 1.05, 0) + (names.length - 1) * 0.75;
  const one = units(left) + units(right) + 1.4;
  const oneSize = (cw - 28) / one;
  const lines = oneSize >= 25 ? [[...left, '→', ...right]] : [left, ['→', ...right]];
  const cardH = Math.min(h * 0.62, lines.length === 2 ? 176 : 124);
  const size = Math.min(
    38,
    lines.length === 1 ? oneSize : Math.min((cw - 28) / units(left), (cw - 28) / (units(right) + 1.4)),
    ((cardH - 30) / lines.length) * 0.62,
  );
  const cy = (h - 90) / 2;
  const glass = Math.min(0.85, (h - cy - cardH / 2 - 12) / 175);
  return (
    <View style={[styles.fill, { width: w, height: h }]}>
      <View style={styles.under}>
        <Tekening
          id="labo"
          w={w}
          h={h}
          px={2}
          teken={(v) => {
            v.r(0, h - 12, w, 12, (i, j) => (j < v.Y(h - 12) + 2 ? '#9FB6BC' : j === v.Y(h) - 1 ? '#5E8792' : '#7FA2AC'));
            kolf(v, w * 0.17, h - 9, glass, '#F0C24B');
            kolf(v, w * 0.5, h - 9, glass * 0.8, '#0E9C87');
            kolf(v, w * 0.83, h - 9, glass, '#C96BA8');
          }}
        />
      </View>
      <View style={[styles.reaction, { width: cw, height: cardH, top: Math.max(4, cy - cardH / 2) }]}>
        {lines.map((line, row) => (
          <View key={row} style={styles.reactionRow}>
            {line.map((name, index) =>
              name === '→' ? (
                <Text key={index} style={{ fontFamily: FONTS.bold, fontSize: size, color: '#22414A', marginHorizontal: size * 0.2 }}>
                  →
                </Text>
              ) : (
                <View key={index} style={styles.reactionRow}>
                  {index > 0 && line[index - 1] !== '→' ? (
                    <Text style={{ fontFamily: FONTS.bold, fontSize: size * 0.9, color: '#5E8792', marginHorizontal: size * 0.13 }}>+</Text>
                  ) : null}
                  <View style={{ width: size * 0.86, height: size * 1.12, borderRadius: size * 0.2, borderWidth: 2.5, borderColor: '#C2410C', borderStyle: 'dashed', marginRight: size * 0.12 }} />
                  <Formula text={name} size={size} />
                </View>
              ),
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const SUB = '₀₁₂₃₄₅₆₇₈₉';
const isSub = (char: string) => SUB.includes(char);

function chemWidth(name: string): number {
  return [...name].reduce((sum, char) => sum + (isSub(char) ? 0.36 : '()'.includes(char) ? 0.37 : /[a-z]/.test(char) ? 0.55 : 0.72), 0);
}

function Formula({ text, size }: { text: string; size: number }) {
  const parts = text.match(/[₀-₉]+|[^₀-₉]+/g) ?? [text];
  return (
    <View style={styles.reactionRow}>
      {parts.map((part, index) => {
        const sub = isSub(part[0]);
        return (
          <Text
            key={index}
            style={{ fontFamily: FONTS.bold, fontSize: sub ? size * 0.62 : size, lineHeight: size * 1.2, color: '#22414A', position: 'relative', top: sub ? size * 0.24 : 0 }}
          >
            {sub ? [...part].map((char) => SUB.indexOf(char)).join('') : part}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { alignItems: 'center', justifyContent: 'center' },
  under: { position: 'absolute', left: 0, top: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  chalk: { alignItems: 'center', gap: 6, paddingBottom: 18 },
  axis: { position: 'absolute', fontFamily: FONTS.serifItalic, fontSize: 22, color: '#C9C8FF' },
  reaction: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    boxShadow: '0px 8px 0px #BFD5D4',
  },
  reactionRow: { flexDirection: 'row', alignItems: 'center' },
});
