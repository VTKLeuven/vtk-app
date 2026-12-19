import { useLocalSearchParams } from 'expo-router';
import { ExternalLink } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { fetchBurgieclanFile } from '../api/endpoints';
import { messageFor } from '../api/useResource';
import { HeadButton, PageHead } from '../components/PageHead';
import { Empty } from '../components/ui';
import { t } from '../i18n';
import { COLORS } from '../theme/tokens';

/**
 * De webversie van `pdf.tsx` (app.vtk.be): een browser toont een pdf zelf, dus
 * hier staat het document in een frame onder de kop, met rechtsboven een knop om
 * het in een eigen tabblad te openen (om af te drukken of te bewaren). Net als in
 * de app haalt dit scherm de link zelf op; die is maar tien minuten geldig.
 */
export default function PdfScreen() {
  const { id, title } = useLocalSearchParams<{ id?: string; title?: string }>();
  const documentId = Number(id);
  const invalid = !Number.isInteger(documentId) || documentId <= 0;
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (invalid) return;
    let cancelled = false;
    fetchBurgieclanFile(documentId)
      .then((file) => {
        if (cancelled) return;
        if (/^https:\/\//i.test(file.url)) setUrl(file.url);
        else setError(t('Het bestand kon niet opgehaald worden.', 'The file could not be loaded.'));
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(messageFor(reason instanceof Error ? reason : null));
      });
    return () => {
      cancelled = true;
    };
  }, [documentId, invalid, attempt]);

  const head = (
    <PageHead
      title={title ?? 'Document'}
      inline
      right={
        url ? (
          <HeadButton
            accessibilityLabel={t('Openen in een nieuw tabblad', 'Open in a new tab')}
            onPress={() => window.open(url, '_blank', 'noopener')}
          >
            <ExternalLink size={19} color={COLORS.ink} />
          </HeadButton>
        ) : undefined
      }
    />
  );

  if (error !== null || invalid) {
    return (
      <View style={styles.root}>
        {head}
        <Empty
          title={t('Document niet geopend', 'Document not opened')}
          hint={error ?? t('Dit document bestaat niet.', 'This document does not exist.')}
          action={
            invalid
              ? undefined
              : {
                  label: t('Probeer opnieuw', 'Try again'),
                  onPress: () => {
                    setError(null);
                    setUrl(null);
                    setAttempt((n) => n + 1);
                  },
                }
          }
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {head}
      <View style={styles.frame}>
        {url ? (
          <iframe src={url} title={title ?? 'Document'} style={{ border: 0, width: '100%', height: '100%' }} />
        ) : (
          <View style={styles.loading}>
            <ActivityIndicator color={COLORS.strong} size="large" />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  frame: { flex: 1, backgroundColor: COLORS.surface },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
