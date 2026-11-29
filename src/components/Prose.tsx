import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Markdown, { MarkdownIt } from 'react-native-markdown-display';

import { baseUrl } from '../api/client';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';

/**
 * Markdown, in de typografie van de app.
 *
 * Dit is de tegenhanger van `prose-vtk` op de website: dezelfde kleuren en
 * dezelfde verhoudingen tussen kop en tekst, op de tekstmaten van Glas (eind
 * november 2026): lopende tekst op 17 pt, koppen op `title2`, `title3` en
 * `headline`. Een citaat heeft een grijze balk, geen gele meer; een link is navy
 * en onderstreept, zodat hij niet enkel aan zijn kleur te herkennen is.
 * De inhoud wordt door leden beheerd, dus **rauwe HTML blijft uit**; dat is
 * dezelfde regel als op de site, en `react-native-markdown-display` rendert het
 * sowieso niet.
 *
 * Een link opent in de browser. Een intern pad krijgt de basis-URL ervoor: in de
 * database staan bestemmingen soms als `/praesidium` en soms als een volledig
 * adres, en dat is daar een bewuste keuze.
 *
 * **Afbeeldingen krijgen een eigen regel.** Standaard tekent
 * `react-native-markdown-display` ze met `react-native-fit-image`, en dat pakket
 * is uit 2018 en leunt op `Image.propTypes`, dat React Native al jaren niet meer
 * heeft. Vandaag valt dat stil terug op niets, maar het is een pad dat we niet
 * willen betreden; `expo-image` doet het werk beter en cachet bovendien.
 *
 * **Een enkele enter is een regeleinde**, zoals op de site sinds november 2026
 * (`lib/markdownBreaks.ts` daar): wat een redacteur in de editor onder elkaar
 * typte, staat ook hier onder elkaar. Een witregel blijft een nieuwe alinea.
 */
/** Eén parser voor heel de app, met `breaks` aan; zie hierboven. */
const markdownIt = MarkdownIt({ typographer: true, breaks: true });

/**
 * Een vaste verhouding voor een afbeelding, want de echte kennen we hier niet en
 * een beeld dat na het laden van hoogte verandert, laat de tekst eronder
 * verspringen terwijl iemand aan het lezen is. Een verhouding en geen hoogte uit
 * de schermbreedte: op een tablet staat de tekst in een smallere leeskolom.
 */
const IMAGE_RATIO = 5 / 3;

const rules = {
  image: (node: { key: string; attributes: { src?: string; alt?: string } }) => {
    const src = node.attributes.src;
    if (!src) return null;
    const uri = /^https?:\/\//i.test(src) ? src : `${baseUrl()}${src}`;
    return (
      <Image cachePolicy="memory-disk"
        key={node.key}
        source={{ uri }}
        style={styles.image}
        contentFit="cover"
        accessibilityLabel={node.attributes.alt}
        transition={150}
      />
    );
  },
};

export function Prose({ children }: { children: string }) {
  const onLinkPress = useMemo(
    () => (url: string) => {
      const target = /^https?:\/\//i.test(url) ? url : `${baseUrl()}${url}`;
      void WebBrowser.openBrowserAsync(target);
      // `false` betekent: wij hebben het afgehandeld, open het niet nog eens.
      return false;
    },
    [],
  );

  return (
    <Markdown
      style={markdownStyles}
      rules={rules}
      onLinkPress={onLinkPress}
      markdownit={markdownIt}
    >
      {children}
    </Markdown>
  );
}

const styles = StyleSheet.create({
  // Een lichtblauw vlak terwijl het beeld binnenkomt.
  image: { width: '100%', aspectRatio: IMAGE_RATIO, borderRadius: RADIUS.sm, backgroundColor: COLORS.paper2 },
});

/**
 * De stylesheet die `react-native-markdown-display` verwacht. Losse sleutels per
 * elementtype, geen cascade; vandaar de herhaling van kleuren.
 */
const markdownStyles = StyleSheet.create({
  body: { ...TYPE.bodyText, color: COLORS.body },

  heading1: {
    ...TYPE.title2,
    color: COLORS.ink,
    marginTop: SPACING.xl,
    marginBottom: SPACING.sm,
  },
  heading2: {
    ...TYPE.title3,
    color: COLORS.ink,
    marginTop: SPACING.xl,
    marginBottom: SPACING.sm,
  },
  heading3: {
    ...TYPE.headline,
    color: COLORS.ink,
    marginTop: SPACING.lg,
    marginBottom: SPACING.xs,
  },

  paragraph: { marginTop: 0, marginBottom: SPACING.md },
  strong: { fontFamily: FONTS.semibold, color: COLORS.ink },
  em: { fontStyle: 'italic' },
  link: { color: COLORS.strong, textDecorationLine: 'underline' },

  bullet_list: { marginBottom: SPACING.md },
  ordered_list: { marginBottom: SPACING.md },
  list_item: { marginBottom: SPACING.xs },

  // Een citaat: een grijze balk op een navy waas. Het waas leest op een witte
  // kaart en op papier even goed. Tot Glas was de balk geel, zoals op de site.
  blockquote: {
    backgroundColor: COLORS.wash,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.line2,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.md,
    borderRadius: RADIUS.sm,
  },

  code_inline: {
    fontFamily: 'Courier',
    backgroundColor: COLORS.paper2,
    color: COLORS.ink,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  fence: {
    fontFamily: 'Courier',
    backgroundColor: COLORS.paper2,
    color: COLORS.ink,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  code_block: {
    fontFamily: 'Courier',
    backgroundColor: COLORS.paper2,
    color: COLORS.ink,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },

  hr: { backgroundColor: COLORS.line, height: 1, marginVertical: SPACING.lg },

  // Een brede tabel mag scrollen in zijn eigen kader, niet de pagina meesleuren.
  // Een witte kaart met dunne randen en linkse koppen, zoals de tabellen op de site.
  table: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.sm,
    marginBottom: SPACING.md,
    backgroundColor: COLORS.surface,
  },
  thead: { backgroundColor: COLORS.paper2 },
  tr: { borderBottomWidth: 1, borderColor: COLORS.line, flexDirection: 'row' },
  th: { flex: 1, padding: SPACING.sm, fontFamily: FONTS.semibold, color: COLORS.ink, textAlign: 'left' },
  td: { flex: 1, padding: SPACING.sm },

  image: { borderRadius: RADIUS.sm, marginBottom: SPACING.md },
});
