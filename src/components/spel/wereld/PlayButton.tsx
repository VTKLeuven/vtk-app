import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { FONTS, PLAY } from '../../../theme/tokens';
import { Key } from './Key';

const TONE = { key: PLAY.accent, keyInk: PLAY.onAccent, keyEdge: '#C9981A' };

/** De grote gele toets om te beginnen of opnieuw te spelen, in elk thema dezelfde. */
export function PlayButton({ label, onPress, busy = false }: { label: string; onPress: () => void; busy?: boolean }) {
  return (
    <Key label={label} tone={TONE} height={66} disabled={busy} onPress={onPress}>
      {busy ? (
        <ActivityIndicator color={PLAY.onAccent} />
      ) : (
        <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit>
          {label}
        </Text>
      )}
    </Key>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: FONTS.bold, fontSize: 22, color: PLAY.onAccent },
});
