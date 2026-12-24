import { StyleSheet, Text, View, type TextStyle } from 'react-native';

import { t } from '../../i18n';
import { FONTS, PLAY } from '../../theme/tokens';

/** Een matrix in de tekst van een vraag, zoals de site ze schrijft: `[[2, −1], [4, 3]]`. */
const MATRIX = /\[\[([^\[\]]+)\](?:,\s*\[([^\[\]]+)\])+\]/;

function parse(text: string): { before: string; rows: string[][]; after: string } | null {
  const found = MATRIX.exec(text);
  if (!found) return null;
  const rows = [...found[0].matchAll(/\[([^\[\]]+)\]/g)].map((row) => row[1].split(',').map((cell) => cell.trim()));
  if (rows.length < 2 || rows.some((row) => row.length !== rows[0].length || row.some((cell) => !cell))) return null;
  return {
    before: text.slice(0, found.index).trim(),
    rows,
    after: text.slice(found.index + found[0].length).trim(),
  };
}

/**
 * De tekst van een quizvraag. Staat er een matrix in (de determinanten, 16 december
 * 2026), dan staat die als echte matrix tussen haken, en niet als `[[2, −1], [4, 3]]`.
 * De site stuurt gewoon tekst, zodat een oudere app de vraag nog leest zoals vroeger.
 */
export function QuestionText({ text, style }: { text: string; style: TextStyle }) {
  const matrix = parse(text);
  if (!matrix) return <Text style={style}>{text}</Text>;
  const label = [
    matrix.before,
    t('de matrix met de rijen', 'the matrix with rows'),
    matrix.rows.map((row) => row.join(' ')).join(t(', en ', ', and ')),
    matrix.after,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      {matrix.before ? <Text style={style}>{matrix.before}</Text> : null}
      <View style={styles.matrix}>
        <View style={[styles.bracket, styles.left]} />
        <View style={styles.cells}>
          {matrix.rows.map((row, rowIndex) => (
            <View key={rowIndex} style={styles.cellRow}>
              {row.map((cell, cellIndex) => (
                <Text key={cellIndex} style={[style, styles.cell]}>
                  {cell}
                </Text>
              ))}
            </View>
          ))}
        </View>
        <View style={[styles.bracket, styles.right]} />
      </View>
      {matrix.after ? <Text style={style}>{matrix.after}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 },
  matrix: { flexDirection: 'row', alignItems: 'stretch' },
  bracket: { width: 7, borderColor: PLAY.onAccent, borderTopWidth: 2, borderBottomWidth: 2 },
  left: { borderLeftWidth: 2 },
  right: { borderRightWidth: 2 },
  cells: { paddingHorizontal: 6, paddingVertical: 4, gap: 2 },
  cellRow: { flexDirection: 'row' },
  cell: { minWidth: 36, textAlign: 'center', fontFamily: FONTS.semibold, fontVariant: ['tabular-nums'] },
});
