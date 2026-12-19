import { useRouter } from 'expo-router';
import { ExternalLink, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { t } from '../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';
import { HeadButton } from './PageHead';
import { Button, Card } from './ui';

/**
 * De webversie van `WebFlow.tsx` (app.vtk.be).
 *
 * In de browser kan een pagina van vtk.be niet in een frame (de site weigert dat,
 * en dat hoort zo bij een login of een betaling), en een pagina op een andere
 * origin kan de app ook niet volgen zoals een WebView dat doet. Dus opent de stap
 * in een nieuw tabblad, en zodra je terugkomt in dit tabblad geldt hij als klaar:
 * `onDone` ververst wat ervan afhangt (de bootstrap na een poort, de status van
 * een bestelling na het betalen), en de server zegt dan of het echt gelukt is.
 *
 * Inloggen loopt niet hierlangs maar met een gewone doorverwijzing naar de
 * weblogin en terug (`app/inloggen.tsx`), omdat dat in een browser zo hoort.
 */
export function WebFlow({
  url,
  title,
  onDone,
  onClose,
}: {
  url: string;
  title: string;
  isDone: (url: string) => boolean;
  onDone: () => void;
  onClose?: () => void;
  markAsApp?: boolean;
}) {
  const router = useRouter();
  const [opened, setOpened] = useState(false);
  const doneRef = useRef(false);

  useEffect(() => {
    if (!opened) return;
    const back = () => {
      if (doneRef.current || document.visibilityState !== 'visible') return;
      doneRef.current = true;
      onDone();
    };
    window.addEventListener('focus', back);
    document.addEventListener('visibilitychange', back);
    return () => {
      window.removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', back);
    };
  }, [opened, onDone]);

  const open = () => {
    window.open(url, '_blank', 'noopener');
    setOpened(true);
  };

  return (
    <View style={styles.root}>
      <View style={styles.bar}>
        <Text style={styles.title}>{title}</Text>
        <HeadButton accessibilityLabel={t('Sluiten', 'Close')} onPress={onClose ?? (() => router.back())}>
          <X color={COLORS.ink} size={21} />
        </HeadButton>
      </View>
      <View style={styles.body}>
        <Card>
          <View style={styles.row}>
            <ExternalLink color={COLORS.strong} size={20} />
            <Text style={styles.cardTitle}>{t('Verder op vtk.be', 'Continue on vtk.be')}</Text>
          </View>
          <Text style={styles.text}>
            {opened
              ? t(
                  'Werk het af in het nieuwe tabblad en kom dan hier terug. Wij kijken meteen na of het gelukt is.',
                  'Finish it in the new tab and come back here. We check right away whether it worked.',
                )
              : t(
                  'Deze stap gebeurt op de site van VTK, in een nieuw tabblad. Kom daarna terug naar dit tabblad.',
                  'This step happens on the VTK website, in a new tab. Come back to this tab afterwards.',
                )}
          </Text>
          <Button label={opened ? t('Opnieuw openen', 'Open again') : t('Openen', 'Open')} onPress={open} variant={opened ? 'ghost' : 'primary'} />
          {opened ? (
            <Button
              label={t('Ik ben klaar', 'I am done')}
              onPress={() => {
                doneRef.current = true;
                onDone();
              }}
            />
          ) : null}
        </Card>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  bar: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  title: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: -0.5, color: COLORS.ink, flexShrink: 1 },
  body: { padding: SPACING.lg, width: '100%', maxWidth: 560, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  text: { ...TYPE.body, color: COLORS.body },
});
