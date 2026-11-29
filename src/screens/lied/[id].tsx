import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { GlassScroll } from '../../components/head';
import { Empty, SectionHeading } from '../../components/ui';
import { songById, type SongBlock, type SongLine } from '../../liederboek';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { t } from '../../i18n';
import { WEBVIEW_DECELERATION } from '../../webView';

/**
 * Eén lied uit het liederboek: de paginanummers, wie het schreef, de tekst per
 * strofe en, als er een is, de video onderaan.
 *
 * Een refrein staat ingesprongen achter een grijze lijn, een herhaling op een
 * navy waas met het aantal keer erachter ("(bis)", "(ter)"), een vervangregel of
 * tussenzin schuin. Tot Glas (eind november 2026) waren de lijn en de herhaling
 * geel. De tekst staat op een tablet in de leesbreedte: een strofe over de hele
 * breedte van een iPad zing je niet mee.
 */
export default function LiedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const song = songById(Number(id));

  if (!song) {
    return (
      <GlassScroll title={t('Liederboek', 'Songbook')}>
        <Empty
          flush
          title={t('Lied niet gevonden', 'Song not found')}
          hint={t('Dit lied staat niet (meer) in het liederboek.', 'This song is not (or no longer) in the songbook.')}
        />
      </GlassScroll>
    );
  }

  const pages = [
    song.lp ? { book: 'Leuvens Liedboek', page: song.lp } : null,
    song.kp ? { book: 'KVHV-codex 2020', page: song.kp } : null,
  ].filter(Boolean) as { book: string; page: string }[];
  const credits = Object.entries(song.cr ?? {});

  return (
    <GlassScroll title={song.t} contentContainerStyle={styles.content}>
      {pages.length > 0 || credits.length > 0 ? (
        <View style={styles.meta}>
          {pages.length > 0 ? (
            <View style={styles.pages}>
              {pages.map((p) => (
                <View key={p.book} style={styles.page}>
                  <Text style={styles.pageNumber}>{p.page}</Text>
                  <Text style={styles.pageBook}>{p.book}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {credits.map(([label, value]) => (
            <Text key={label} style={styles.credit}>
              <Text style={styles.creditLabel}>{label} </Text>
              {value}
            </Text>
          ))}
        </View>
      ) : null}

      {song.s.length === 0 ? (
        <Text style={styles.hint}>{t('Voor dit lied is er geen tekst.', 'There are no lyrics for this song.')}</Text>
      ) : (
        <View style={styles.text}>
          {song.s.map((stanza, index) => (
            <View key={index} style={styles.stanza}>
              {song.s.length > 1 ? <Text style={styles.number}>{index + 1}.</Text> : <View style={styles.numberEmpty} />}
              <View style={styles.flex}>
                {stanza.map((block, at) => (
                  <Block key={at} block={block} />
                ))}
              </View>
            </View>
          ))}
        </View>
      )}

      {song.src ? <Text style={styles.source}>{song.src}</Text> : null}

      {song.yt ? <Video id={song.yt} title={song.t} /> : null}
    </GlassScroll>
  );
}

function Block({ block }: { block: SongBlock }) {
  const chorus = block.k === 'c';
  return (
    <View style={[styles.block, chorus && styles.chorus]}>
      {block.l.map((line, index) => (
        <Line key={index} line={line} chorus={chorus} />
      ))}
    </View>
  );
}

function Line({ line, chorus }: { line: SongLine; chorus: boolean }) {
  if (line.length === 0) return <Text style={styles.line}> </Text>;
  return (
    <Text style={[styles.line, chorus && styles.lineChorus]}>
      {line.map(([kind, text], index) => (
        <Text
          key={index}
          style={
            kind === 'r'
              ? styles.repeat
              : kind === 'n'
                ? styles.repeatNumber
                : kind === 's'
                  ? styles.substitute
                  : kind === 'c'
                    ? styles.inline
                    : undefined
          }
        >
          {kind === 'n' ? ` ${text}` : text}
        </Text>
      ))}
    </Text>
  );
}

/**
 * De video bij het lied, ingebed. YouTube weigert een inbedding zonder
 * herkomst, dus de pagina krijgt vtk.be als basis; lukt het toch niet, dan opent
 * de link eronder YouTube zelf.
 *
 * Het kader volgt de breedte van de tekst in 16:9, en niet die van het scherm:
 * op een tablet staat de tekst in een smallere leeskolom.
 */
function Video({ id, title }: { id: string; title: string }) {
  const page = `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;background:${COLORS.band};height:100%}iframe{border:0;width:100%;height:100%}</style></head><body><iframe src="https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0" title="${title.replace(/"/g, '&quot;')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></body></html>`;
  return (
    <View style={styles.video}>
      <SectionHeading flush>Video</SectionHeading>
      <View style={styles.player}>
        <WebView
          source={{ html: page, baseUrl: 'https://vtk.be' }}
          originWhitelist={['*']}
          allowsInlineMediaPlayback
          allowsFullscreenVideo
          mediaPlaybackRequiresUserAction
          scrollEnabled={false}
          decelerationRate={WEBVIEW_DECELERATION}
          style={styles.web}
        />
      </View>
      <Text
        style={styles.videoLink}
        accessibilityRole="link"
        onPress={() => void WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${id}`)}
      >
        {t('Openen op YouTube', 'Open on YouTube')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  flex: { flex: 1 },
  hint: { ...TYPE.bodyText, color: COLORS.muted },

  meta: { gap: SPACING.sm },
  pages: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginBottom: SPACING.xs },
  // Een paginanummer op een navy waas, zoals in de lijst van het liederboek.
  page: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  pageNumber: { ...TYPE.headline, fontFamily: FONTS.bold, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  pageBook: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.muted },
  credit: { ...TYPE.footnote, color: COLORS.body },
  creditLabel: { fontFamily: FONTS.semibold, color: COLORS.muted },

  text: { gap: SPACING.lg },
  stanza: { flexDirection: 'row', gap: SPACING.sm },
  number: {
    ...TYPE.subhead,
    width: 24,
    fontFamily: FONTS.bold,
    lineHeight: 25,
    color: COLORS.muted,
    fontVariant: ['tabular-nums'],
  },
  numberEmpty: { width: 0 },
  block: { gap: 0 },
  // Het refrein: ingesprongen achter een grijze lijn (tot Glas een gele).
  chorus: { marginTop: SPACING.sm, paddingLeft: SPACING.md, borderLeftWidth: 3, borderLeftColor: COLORS.line2 },
  // Een regel meer lucht dan lopende tekst: je zingt mee met de telefoon in de hand.
  line: { ...TYPE.bodyText, lineHeight: 25, color: COLORS.ink },
  lineChorus: { fontFamily: FONTS.medium },
  repeat: { backgroundColor: COLORS.wash },
  // Binnen een regel enkel letter en grootte, geen eigen regelhoogte: die hoort bij de regel.
  repeatNumber: { fontFamily: FONTS.semibold, fontSize: TYPE.subhead.fontSize, color: COLORS.muted },
  substitute: { fontStyle: 'italic', color: COLORS.body },
  inline: { fontStyle: 'italic', color: COLORS.muted },

  source: { ...TYPE.caption, color: COLORS.muted },
  video: { gap: SPACING.sm },
  player: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    backgroundColor: COLORS.band,
  },
  web: { flex: 1, backgroundColor: COLORS.band },
  videoLink: {
    ...TYPE.subhead,
    alignSelf: 'flex-start',
    fontFamily: FONTS.semibold,
    color: COLORS.strong,
    textDecorationLine: 'underline',
    paddingVertical: SPACING.xs,
  },
});
