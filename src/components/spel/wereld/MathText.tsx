import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { FONTS } from '../../../theme/tokens';

const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹⁻ˣ';
const SUPER_PLAIN = '0123456789−x';
const SUB = '₀₁₂₃₄₅₆₇₈₉';
/** Namen die rechtop staan; elke andere losse letter is een veranderlijke en staat cursief. */
const WORDS = ['arg', 'sin', 'cos', 'tan', 'ln'];

type Piece = { text: string; kind: 'roman' | 'italic' | 'symbol' | 'super' | 'sub' | 'root' };

function pieces(text: string): Piece[] {
  const out: Piece[] = [];
  const add = (kind: Piece['kind'], value: string) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind && kind !== 'root') last.text += value;
    else out.push({ kind, text: value });
  };
  for (let at = 0; at < text.length; ) {
    const rest = text.slice(at);
    // e^(x²): alles tussen de haken staat in de macht.
    if (rest.startsWith('^(')) {
      const end = rest.indexOf(')');
      add('super', rest.slice(2, end));
      at += end + 1;
      continue;
    }
    // √(9x) en √x: wat onder de wortel staat, krijgt een streep erboven.
    if (rest.startsWith('√')) {
      const end = rest[1] === '(' ? rest.indexOf(')') + 1 : 2;
      add('root', rest.slice(1, end).replace(/^\(|\)$/g, ''));
      at += end;
      continue;
    }
    const word = WORDS.find((name) => rest.startsWith(name));
    if (word) {
      add('roman', word);
      at += word.length;
      continue;
    }
    const char = text[at];
    if (SUPER.includes(char)) add('super', SUPER_PLAIN[SUPER.indexOf(char)]);
    else if (SUB.includes(char)) add('sub', String(SUB.indexOf(char)));
    else if (/[a-z]/.test(char)) add('italic', char);
    else if ('π⌊⌋′'.includes(char)) add('symbol', char);
    else add('roman', char === '·' ? '\u2009·\u2009' : char);
    at += 1;
  }
  return out;
}

/** De enige deelstreep op het hoogste niveau: teken, teller en noemer. */
function fraction(text: string): { sign: string; top: string; bottom: string } | null {
  let depth = 0;
  for (let at = 0; at < text.length; at += 1) {
    if (text[at] === '(') depth += 1;
    else if (text[at] === ')') depth -= 1;
    else if (text[at] === '/' && depth === 0) {
      const sign = text.startsWith('−') ? '−' : '';
      const bottom = text.slice(at + 1);
      return { sign, top: text.slice(sign.length, at), bottom: bottom.startsWith('(') && bottom.endsWith(')') ? bottom.slice(1, -1) : bottom };
    }
  }
  return null;
}

function widthOf(text: string): number {
  return pieces(text).reduce((sum, piece) => {
    if (piece.kind === 'root') return sum + 0.62 + widthOf(piece.text);
    const small = piece.kind === 'super' || piece.kind === 'sub' ? 0.6 : 1;
    return sum + [...piece.text].reduce((total, char) => total + (char === ' ' ? 0.23 : char === '\u2009' ? 0.12 : '()|.,·'.includes(char) ? 0.3 : 0.5), 0) * small;
  }, 0);
}

/** De grootste letter waarmee een formule in het vlak past, tot `max`. */
export function mathSize(text: string, width: number, height: number, max: number): number {
  const parts = fraction(text);
  const ems = parts ? (parts.sign ? 0.6 : 0) + Math.max(widthOf(parts.top), widthOf(parts.bottom)) + 0.35 : widthOf(text);
  return Math.floor(Math.min(max, width / Math.max(ems, 0.5), height / (parts ? 2.25 : 1.2)));
}

/**
 * Een formule zoals op papier: veranderlijken cursief, `sin` en `ln` rechtop, machten hoog,
 * indexen laag en een breuk met een streep. Wat er staat, blijft gewone tekst in `rounds.ts`;
 * de schermlezer krijgt die tekst van de knop of het voorwerp waar de formule in staat.
 */
export function MathText({ text, size, color, sans = false }: { text: string; size: number; color: string; sans?: boolean }) {
  const parts = sans ? null : fraction(text);
  if (parts) {
    const line = Math.max(2, Math.round(size * 0.055));
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {parts.sign ? <Row text={`${parts.sign} `} size={size} color={color} sans={sans} /> : null}
        <View style={{ alignItems: 'center' }}>
          <View style={{ paddingHorizontal: size * 0.14 }}>
            <Row text={parts.top} size={size} color={color} sans={sans} />
          </View>
          <View style={{ alignSelf: 'stretch', height: line, backgroundColor: color, borderRadius: line / 2 }} />
          <View style={{ paddingHorizontal: size * 0.14 }}>
            <Row text={parts.bottom} size={size} color={color} sans={sans} />
          </View>
        </View>
      </View>
    );
  }
  return <Row text={text} size={size} color={color} sans={sans} />;
}

function Root({ text, size, color, sans }: { text: string; size: number; color: string; sans: boolean }) {
  const line = Math.max(1.6, size * 0.055);
  const h = size * 1.02;
  const w = size * 0.52;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Svg width={w} height={h} style={{ marginRight: -line / 2 }}>
        <Path
          d={`M${line},${h * 0.62} L${w * 0.26},${h * 0.54} L${w * 0.52},${h - line} L${w - line / 2},${line / 2} H${w}`}
          stroke={color}
          strokeWidth={line}
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
      <View style={{ height: h, justifyContent: 'center', borderTopWidth: line, borderTopColor: color, paddingRight: size * 0.06 }}>
        <Row text={text} size={size * 0.94} color={color} sans={sans} />
      </View>
    </View>
  );
}

function Row({ text, size, color, sans }: { text: string; size: number; color: string; sans: boolean }): ReactNode {
  const line = Math.round(size * 1.12);
  const family = { roman: sans ? FONTS.bold : FONTS.serif, italic: sans ? FONTS.bold : FONTS.serifItalic, symbol: FONTS.regular, super: sans ? FONTS.bold : FONTS.serif, sub: sans ? FONTS.bold : FONTS.serif };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {pieces(text).map((piece, index) => {
        if (piece.kind === 'root') return <Root key={index} text={piece.text} size={size} color={color} sans={sans} />;
        const small = piece.kind === 'super' || piece.kind === 'sub';
        const letter = small ? size * 0.62 : piece.kind === 'symbol' ? size * 0.86 : size;
        return (
          <Text
            key={index}
            style={{
              fontFamily: small && !sans && /[a-z]/.test(piece.text) ? FONTS.serifItalic : family[piece.kind],
              fontSize: letter,
              lineHeight: line,
              color,
              position: 'relative',
              top: piece.kind === 'super' ? -size * 0.3 : piece.kind === 'sub' ? size * 0.22 : 0,
              paddingRight: piece.kind === 'italic' ? size * 0.03 : 0,
            }}
          >
            {piece.text}
          </Text>
        );
      })}
    </View>
  );
}
