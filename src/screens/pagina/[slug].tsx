import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Download } from 'lucide-react-native';
import { StyleSheet, Text } from 'react-native';

import { fetchPage } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { GlassScroll } from '../../components/head';
import { Prose } from '../../components/Prose';
import {
  Button,
  Card,
  CardList,
  ErrorState,
  ListRow,
  Loading,
  ROW_ICON_INSET,
  RowIcon,
  Section,
} from '../../components/ui';
import { useApp } from '../../state/app';
import { COLORS, SPACING, TYPE } from '../../theme/tokens';
import { IS_EN, t } from '../../i18n';

/**
 * Een contentpagina uit het CMS.
 *
 * In Glas (eind november 2026) zoals een evenement: heeft de pagina een foto,
 * dan staat die over de volle breedte bovenaan, met de titel op papier eronder;
 * zonder foto gewoon de grote titel. De tekst staat op een tablet in de
 * leesbreedte.
 *
 * De kop-index die op de site naast de tekst staat, staat hier niet. Die rail is
 * een register in de marge, en op een telefoon is er geen marge; de index zou een
 * tweede lijst boven de tekst worden waar je doorheen moet scrollen om bij de
 * tekst te komen. De downloads staan wel onderaan, want die zoekt iemand gericht.
 */
export default function PaginaScreen() {
  const { locale } = useApp();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const resource = useResource(`pagina:${slug}`, () => fetchPage(locale, slug), `${locale}:${slug}`);

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (resource.loading || !resource.data) {
    return (
      <GlassScroll title="">
        {resource.loading ? (
          <Loading />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const page = resource.data;

  return (
    <GlassScroll
      title={page.title}
      kicker={page.category?.label}
      subtitle={page.excerpt}
      photo={page.imageUrl ? { image: { uri: page.imageUrl } } : undefined}
      contentContainerStyle={styles.content}
    >
      {page.content.trim() !== '' ? <Prose>{page.content}</Prose> : null}

      {page.ctaUrl && page.ctaLabel ? (
        <Button label={page.ctaLabel} onPress={() => void WebBrowser.openBrowserAsync(page.ctaUrl as string)} />
      ) : null}

      {page.downloads.length > 0 ? (
        <Section title="Downloads">
          <CardList inset={0} separatorInset={ROW_ICON_INSET}>
            {page.downloads.map((download) => (
              <ListRow
                key={download.id}
                leading={<RowIcon icon={Download} />}
                title={download.label}
                subtitle={download.sizeBytes ? formatBytes(download.sizeBytes) : null}
                accessory="external"
                accessibilityLabel={t(`${download.label} downloaden`, `Download ${download.label}`)}
                accessibilityHint={t('Opent een browser', 'Opens a browser')}
                onPress={() => void WebBrowser.openBrowserAsync(download.url)}
              />
            ))}
          </CardList>
        </Section>
      ) : null}

      {page.content.trim() === '' && page.downloads.length === 0 ? (
        <Card>
          <Text style={styles.hint}>{t('Deze pagina heeft nog geen inhoud.', 'This page has no content yet.')}</Text>
        </Card>
      ) : null}
    </GlassScroll>
  );
}

/** "1,4 MB". Genoeg om te weten of je dit op mobiele data wil openen. */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`;
  const megabytes = (bytes / (1024 * 1024)).toFixed(1);
  // Een decimale komma in het Nederlands, een punt in het Engels.
  return `${IS_EN ? megabytes : megabytes.replace('.', ',')} MB`;
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  hint: { ...TYPE.subhead, color: COLORS.muted },
});
