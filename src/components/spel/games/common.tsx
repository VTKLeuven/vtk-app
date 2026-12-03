import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { IS_EN, t } from '../../../i18n';
import { COLORS, FONTS, SPACING } from '../../../theme/tokens';

/** Een stopwatch die loopt vanaf het eerste beeld. `stop` geeft de tijd in ms. */
export function useStopwatch() {
  const start = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const running = useRef(true);
  useEffect(() => {
    start.current = Date.now();
    const timer = setInterval(() => {
      if (running.current) setElapsed(Date.now() - start.current);
    }, 100);
    return () => clearInterval(timer);
  }, []);
  return {
    elapsed,
    stop: () => {
      running.current = false;
      return Date.now() - start.current;
    },
  };
}

export function seconds(ms: number): string {
  const text = (ms / 1000).toFixed(1);
  return `${IS_EN ? text : text.replace('.', ',')} s`;
}

/** De regel boven een puzzel: de tijd, en eventueel nog iets (zetten, levens). */
export function StatusLine({ elapsed, extra }: { elapsed: number; extra?: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.time} accessibilityLabel={t(`Tijd: ${seconds(elapsed)}`, `Time: ${seconds(elapsed)}`)}>
        {seconds(elapsed)}
      </Text>
      {extra ? <Text style={styles.extra}>{extra}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: SPACING.sm },
  time: { fontFamily: FONTS.bold, fontSize: 28, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  extra: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.muted },
});
