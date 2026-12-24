import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { FONTS } from '../../../../theme/tokens';
import { MathText, mathSize } from '../MathText';
import { C, L, R, T, fitText } from '../svg';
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
  const bh = Math.min(h - 16, bw * 1.18);
  const x = (w - bw) / 2;
  const y = (h - bh) / 2;
  const top = Math.min(58, bh * 0.17);
  const lcdY = y + top + 10;
  const lcdH = bh - top - 22;
  const lcdW = bw - 24;
  const size = fitText(visual.text, lcdW - 40, Math.min(84, lcdH * 0.36), 0.58);
  const cell = Math.min(34, bw / 11);
  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id="lcd" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#CFDDB6" />
          <Stop offset="1" stopColor="#B9CC9C" />
        </LinearGradient>
      </Defs>
      <R x={x} y={y + 7} w={bw} h={bh} c="#10162A" r={28} o={0.55} />
      <R x={x} y={y} w={bw} h={bh} c="#1B2238" r={28} />
      <T x={x + 22} y={y + top * 0.72 + 4} s={18} c="#E8ECF6" a="start">
        VTK 82
      </T>
      {[0, 1, 2, 3].map((index) => (
        <G key={index}>
          <R x={x + bw - 20 - (4 - index) * (cell + 3)} y={y + 14} w={cell} h={top - 14} c="#3A2230" r={3} />
          <R x={x + bw - 20 - (4 - index) * (cell + 3)} y={y + 14} w={cell} h={(top - 14) / 3} c="#57344A" r={3} />
        </G>
      ))}
      <Rect x={x + 12} y={lcdY} width={lcdW} height={lcdH} rx={18} fill="url(#lcd)" />
      <R x={x + 28} y={lcdY + 6} w={lcdW - 32} h={5} c="#E3EDCF" r={3} o={0.8} />
      <T x={x + bw - 32} y={lcdY + lcdH * 0.42 + size * 0.3} s={size} c={LCD} a="end">
        {visual.text}
      </T>
      <R x={x + 32} y={lcdY + lcdH * 0.64} w={bw - 64} h={3} c={LCD} o={0.25} />
      <T x={x + 32} y={lcdY + lcdH * 0.92} s={Math.min(46, lcdH * 0.22)} c={LCD} a="start">
        =
      </T>
      <R x={x + bw - 66} y={lcdY + lcdH * 0.74} w={34} h={lcdH * 0.18} c={LCD} r={5} o={0.18} />
    </Svg>
  );
}

function Rule({ x, y, length, angle }: { x: number; y: number; length: number; angle: number }) {
  const count = Math.floor((length - 24) / 11);
  return (
    <G rotation={angle} originX={x + length / 2} originY={y + 34}>
      <R x={x} y={y + 10} w={length} h={68} c="#0F5B61" r={8} o={0.55} />
      <R x={x} y={y} w={length} h={68} c="#FFD23F" r={8} />
      <R x={x} y={y} w={length} h={7} c="#FFE48A" r={4} />
      <R x={x} y={y + 61} w={length} h={7} c="#D9A91E" r={4} />
      {Array.from({ length: count + 1 }, (_, index) => (
        <R key={index} x={x + 12 + index * 11} y={y + 7} w={2.4} h={index % 10 === 0 ? 28 : index % 5 === 0 ? 20 : 12} c="#3A2E0A" />
      ))}
    </G>
  );
}

export function FoldingRule({ visual, w, h }: SceneProps<'big'>) {
  const cw = Math.min(w - 64, 360);
  const ch = Math.min(190, h * 0.52);
  const x = (w - cw) / 2;
  const y = (h - ch) / 2;
  const length = w + 90;
  const size = fitText(visual.text, cw - 36, Math.min(84, ch * 0.52), 0.58);
  return (
    <Svg width={w} height={h}>
      <Rule x={-60} y={y - 74} length={length} angle={-13} />
      <Rule x={-30} y={y + ch + 6} length={length} angle={-13} />
      <R x={x} y={y + 9} w={cw} h={ch} c="#0B4A50" r={26} o={0.4} />
      <R x={x} y={y} w={cw} h={ch} c="#FFFFFF" r={26} />
      <T x={w / 2} y={y + ch / 2 + size * 0.36} s={size} c="#14343A">
        {visual.text}
      </T>
    </Svg>
  );
}

const LAMP_ON = '#FFD23F';

/** Een paneel met een lamp per bit; bij veel bits worden de lampen kleiner. */
export function LampPanel({ visual, w, h }: SceneProps<'big'>) {
  const bits = [...visual.text];
  const pw = Math.min(w - 28, 520);
  const x = (w - pw) / 2;
  const slot = (pw - 36) / bits.length;
  const r = Math.min(40, slot * 0.39);
  const ph = Math.min(h - 14, r * 2 + 210);
  const y = (h - ph) / 2;
  const boxH = Math.min(ph * 0.46, r * 2 + 48);
  const digit = Math.min(58, slot * 0.86);
  const switchH = Math.min(62, ph - boxH - digit - 62);
  const digitY = y + 20 + boxH + digit * 0.95;
  return (
    <Svg width={w} height={h}>
      <R x={x} y={y + 8} w={pw} h={ph} c="#A83A1C" r={26} />
      <R x={x} y={y} w={pw} h={ph} c="#F2E6CF" r={26} />
      {[
        [x + 15, y + ph - 15],
        [x + pw - 15, y + ph - 15],
      ].map(([cx, cy]) => (
        <G key={cx}>
          <C x={cx} y={cy} r={6} c="#C7B48E" />
          <L x1={cx - 3} y1={cy - 3} x2={cx + 3} y2={cy + 3} c="#8E7C58" w={2} />
        </G>
      ))}
      <R x={x + 14} y={y + 14} w={pw - 28} h={boxH} c="#2A2F40" r={18} />
      {bits.map((bit, index) => {
        const cx = x + 18 + slot * (index + 0.5);
        const cy = y + 14 + boxH / 2;
        const on = bit === '1';
        return (
          <G key={index}>
            {on ? <C x={cx} y={cy} r={r * 1.28} c="#FFB01F" o={0.28} /> : null}
            <C x={cx} y={cy} r={r} c="#0F1320" />
            <C x={cx} y={cy} r={r * 0.84} c={on ? LAMP_ON : '#4A3428'} />
            {on ? <C x={cx} y={cy} r={r * 0.5} c="#FFF3C4" o={0.75} /> : null}
            <Path
              d={`M${cx - r * 0.5},${cy - r * 0.32} a${r * 0.6},${r * 0.6} 0 0 1 ${r * 0.5},${-r * 0.3}`}
              stroke="#FFFFFF"
              strokeWidth={Math.max(2.5, r * 0.11)}
              strokeLinecap="round"
              fill="none"
              opacity={on ? 0.9 : 0.2}
            />
            <T x={cx} y={digitY} s={digit} c="#2A2F40">
              {bit}
            </T>
            {switchH > 26 ? (
              <>
                <R x={cx - switchH * 0.28} y={digitY + 14} w={switchH * 0.56} h={switchH} c="#2A2F40" r={switchH * 0.28} />
                <C x={cx} y={digitY + 14 + (on ? switchH * 0.29 : switchH * 0.71)} r={switchH * 0.22} c={on ? '#FF7A52' : '#F2E6CF'} />
              </>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export function ElementsBackdrop() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
      {Array.from({ length: 12 }, (_, row) =>
        Array.from({ length: 6 }, (_, column) => (
          <R key={`${row}:${column}`} x={-18 + column * 72} y={-20 + row * 76} w={66} h={70} c={(row * 5 + column * 3) % 4 ? '#6446B0' : '#6C4FBA'} r={10} />
        )),
      )}
    </Svg>
  );
}

export function ElementTile({ visual, w, h }: SceneProps<'big'>) {
  const th = Math.min(h - 24, 330);
  const tw = Math.min(w - 90, th * 0.8);
  const x = (w - tw) / 2;
  const y = (h - th) / 2 - 4;
  const size = Math.min(tw * (visual.text.length > 1 ? 0.66 : 0.84), th * 0.6);
  return (
    <Svg width={w} height={h}>
      <R x={x} y={y + 12} w={tw} h={th} c="#2E1D63" r={30} o={0.5} />
      <R x={x} y={y} w={tw} h={th} c="#D9C48C" r={30} />
      <R x={x} y={y} w={tw} h={th - 12} c="#FFF6DC" r={30} />
      <R x={x + 14} y={y + 14} w={tw - 28} h={th - 40} c="#F6E9C2" r={20} />
      <T x={w / 2} y={y + (th - 12) / 2 + size * 0.36} s={size} c="#2E1D63">
        {visual.text}
      </T>
    </Svg>
  );
}

export function Chalkboard({ visual, w, h }: SceneProps<'big'>) {
  const formula = visual.text.replace('f(x) = ', '');
  const size = mathSize(formula, w - 60, h * 0.5, 92);
  return (
    <View style={[styles.fill, { width: w, height: h }]}>
      <Svg width={w} height={h} style={styles.under}>
        {/* Krijt en een spons, op de richel. */}
        <R x={24} y={h - 13} w={58} h={11} c="#FFFFFF" r={4} />
        <R x={92} y={h - 13} w={32} h={11} c="#FFD23F" r={4} />
        <R x={w - 104} y={h - 24} w={74} h={22} c="#E9DCC6" r={4} />
        <R x={w - 104} y={h - 24} w={74} h={11} c="#3A2A20" r={4} />
      </Svg>
      <View style={styles.chalk}>
        <MathText text="f(x) =" size={Math.min(46, h * 0.16)} color="#BFD8CB" />
        <MathText text={formula} size={size} color="#FFFFFF" />
      </View>
    </View>
  );
}

export function PaperBackdrop() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
      {Array.from({ length: 19 }, (_, index) => (
        <Line key={`v${index}`} x1={(index + 1) * 20} y1={0} x2={(index + 1) * 20} y2={844} stroke="#CFE0F3" strokeWidth={1.2} />
      ))}
      {Array.from({ length: 42 }, (_, index) => (
        <Line key={`h${index}`} x1={0} y1={(index + 1) * 20} x2={390} y2={(index + 1) * 20} stroke="#CFE0F3" strokeWidth={1.2} />
      ))}
      <Line x1={30} y1={0} x2={30} y2={844} stroke="#EE8E86" strokeWidth={2.5} />
    </Svg>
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
  return (
    <Svg width={w} height={h}>
      <Path
        d={`M${x + 28},${y} H${x + 4} V${y + height} H${x + 28} M${x + side - 28},${y} H${x + side - 4} V${y + height} H${x + side - 28}`}
        stroke={PEN}
        strokeWidth={7}
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      />
      {visual.rows.map((values, r) =>
        values.map((value, c) => (
          <T key={`${r}:${c}`} x={x + 22 + cell * (c + 0.5)} y={y + 14 + row * (r + 0.5) + size * 0.36} s={size} c={PEN}>
            {value < 0 ? `−${-value}` : String(value)}
          </T>
        )),
      )}
      {/* De balpen naast het blad, waar er plaats is. */}
      <G rotation={9} originX={w - 26} originY={h * 0.5}>
        <R x={w - 32} y={h * 0.5 - 70} w={14} h={150} c="#0B1F5C" r={2} />
        <R x={w - 28} y={h * 0.5 - 70} w={4} h={150} c="#35519E" />
        <R x={w - 33} y={h * 0.5 - 98} w={16} h={36} c="#C9A227" r={4} />
        <Path d={`M${w - 32},${h * 0.5 + 80} h14 l-5,24 h-4z`} fill="#D9DEE8" />
        <Path d={`M${w - 27},${h * 0.5 + 104} h4 l-2,10z`} fill={PEN} />
      </G>
    </Svg>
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
      <Svg width={w} height={h} style={styles.under}>
        {[1, 0.76, 0.53, 0.3].map((part, index) => (
          <G key={part}>
            <C x={w / 2} y={cy} r={Math.min(w, h) * 0.52 * part} c={['#2D2C74', '#33327E', '#3A3888', '#413F92'][index]} />
          </G>
        ))}
        <L x1={8} y1={cy} x2={w - 8} y2={cy} c="#8E8CF0" w={3} />
        <L x1={w / 2} y1={6} x2={w / 2} y2={h - 6} c="#8E8CF0" w={3} />
        <Path d={`M${w - 16},${cy - 7} l11,7 l-11,7z M${w / 2 - 7},16 l7,-11 l7,11z`} fill="#8E8CF0" />
        <R x={(w - cw) / 2} y={cy - ch / 2 + 9} w={cw} h={ch} c="#17164A" r={28} o={0.6} />
        <R x={(w - cw) / 2} y={cy - ch / 2} w={cw} h={ch} c="#FFF2F6" r={28} />
      </Svg>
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
  return (
    <Svg width={w} height={h}>
      <R x={x + bw * 0.13} y={0} w={10} h={y + 10} c="#7A5606" />
      <R x={x + bw * 0.87 - 10} y={0} w={10} h={y + 10} c="#7A5606" />
      <R x={x} y={y + 9} w={bw} h={bh} c="#A87A0A" r={22} />
      <R x={x} y={y} w={bw} h={bh} c="#14171F" r={22} />
      {values.map((value, index) => {
        const vx = x + 14 + (index % 3) * (cw + gap);
        const vy = y + 14 + Math.floor(index / 3) * (ch + gap);
        const asked = value === '?';
        const [top, bottom] = asked ? ['#FFD23F', '#EFBB1A'] : ['#333A49', '#272D3A'];
        return (
          <G key={index}>
            <R x={vx} y={vy} w={cw} h={ch} c={bottom} r={12} />
            <Path d={`M${vx},${vy + ch / 2 - 1} v${-(ch / 2 - 13)} a12,12 0 0 1 12,-12 h${cw - 24} a12,12 0 0 1 12,12 v${ch / 2 - 13}z`} fill={top} />
            <R x={vx} y={vy + ch / 2 - 1} w={cw} h={2.5} c={asked ? '#C9981A' : '#14171F'} />
            <R x={vx - 2} y={vy + ch / 2 - 9} w={6} h={18} c="#6D7686" r={2} />
            <R x={vx + cw - 4} y={vy + ch / 2 - 9} w={6} h={18} c="#6D7686" r={2} />
            <T x={vx + cw / 2} y={vy + ch / 2 + size * 0.36} s={size} c={asked ? '#14171F' : '#FFFFFF'}>
              {value}
            </T>
          </G>
        );
      })}
    </Svg>
  );
}

function Flask({ x, y, s, liquid }: { x: number; y: number; s: number; liquid: string }) {
  const p = (dx: number, dy: number) => `${x + dx * s},${y + dy * s}`;
  const body = `M${p(-14, -150)} L${p(-14, -104)} L${p(-50, -18)} Q${p(-54, 0)} ${p(-38, 0)} L${p(38, 0)} Q${p(54, 0)} ${p(50, -18)} L${p(14, -104)} L${p(14, -150)}`;
  const level = `M${p(-31, -64)} L${p(-50, -18)} Q${p(-54, 0)} ${p(-38, 0)} L${p(38, 0)} Q${p(54, 0)} ${p(50, -18)} L${p(31, -64)} Z`;
  return (
    <G>
      <Path d={`${body} Z`} fill="#FFFFFF" opacity={0.8} />
      <Path d={level} fill={liquid} />
      <Path d={body} stroke="#7FA2AC" strokeWidth={4 * s} strokeLinejoin="round" fill="none" />
      <R x={x - 20 * s} y={y - 156 * s} w={40 * s} h={10 * s} c="#7FA2AC" r={5 * s} />
    </G>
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
  const glass = Math.min(0.85, (h - cy - cardH / 2) / 175);
  return (
    <View style={[styles.fill, { width: w, height: h }]}>
      <Svg width={w} height={h} style={styles.under}>
        {Array.from({ length: 9 }, (_, index) => (
          <Line key={index} x1={0} y1={(index * h) / 8} x2={w} y2={(index * h) / 8} stroke="#D5E6E4" strokeWidth={3} />
        ))}
        {Array.from({ length: 7 }, (_, index) => (
          <Line key={index} x1={(index * w) / 6} y1={0} x2={(index * w) / 6} y2={h} stroke="#D5E6E4" strokeWidth={3} />
        ))}
        <Flask x={w * 0.17} y={h} s={glass} liquid="#F0C24B" />
        <Flask x={w * 0.5} y={h} s={glass * 0.8} liquid="#0E9C87" />
        <Flask x={w * 0.83} y={h} s={glass} liquid="#C96BA8" />
      </Svg>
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
