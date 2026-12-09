import { Image } from 'expo-image';
import { Maximize2, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { AppStudyLook } from '../../api/contract';
import { useFigureImage, useGroupPhoto, type GroupPhoto } from '../../avatar/render';
import { t } from '../../i18n';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { EilandViewer } from './EilandViewer';

/**
 * Je figuur als avatar: het hoofd en de schouders recht van voren, op een pastel tegel
 * zoals de andere avatars. Zolang het beeld getekend wordt, staat de tegel er al.
 */
export function FigurePortrait({ look, size, label }: { look: AppStudyLook; size: number; label?: string }) {
  const image = useFigureImage(look, 'portret', 4);
  const box = { width: size, height: size, borderRadius: size * 0.28 };
  return (
    <View style={[styles.tile, box]} accessibilityLabel={label} accessible={Boolean(label)}>
      {image ? (
        <Image
          source={{ uri: image.uri }}
          contentFit="contain"
          style={{ width: size * 0.92, height: (size * 0.92 * image.h) / image.w, marginTop: size * 0.08 }}
        />
      ) : null}
    </View>
  );
}

type PhotoMember = { userId: string; name: string; look?: AppStudyLook | null };

/** Iedereen die een figuur heeft, in een vaste volgorde: zo verspringt de foto niet. */
function withFigure(members: PhotoMember[]) {
  return members
    .filter((member): member is PhotoMember & { look: AppStudyLook } => Boolean(member.look))
    .sort((a, b) => a.userId.localeCompare(b.userId))
    .map((member) => ({ id: member.userId, name: member.name, look: member.look }));
}

/** Hoe scherp de foto getekend wordt: in de lijst, en over het hele scherm om in te zoomen. */
const INLINE_SCALE = 3;
const zoomScale = (count: number) => (count > 30 ? 4 : 6);
/** Hoeveel punten per pixel een panorama krijgt in de kaart: een hoofd zo'n 25 punten breed. */
const WIDE_FACTOR = 1.75;

function Photo({ photo, width, onPick }: { photo: GroupPhoto; width: number; onPick?: (id: string) => void }) {
  const factor = width / photo.w;
  return (
    <View style={{ width, height: photo.h * factor }}>
      <Image source={{ uri: photo.uri }} contentFit="fill" style={StyleSheet.absoluteFill} />
      {onPick
        ? photo.people.map((person) => (
            <Pressable
              key={person.id}
              accessibilityRole="button"
              onPress={() => onPick(person.id)}
              style={{
                position: 'absolute',
                left: (person.x + person.w * 0.25) * factor,
                top: person.y * factor,
                width: person.w * 0.5 * factor,
                height: person.h * 0.45 * factor,
              }}
            />
          ))
        : null}
    </View>
  );
}

/**
 * De groepsfoto (december 2026): iedereen van de groep die een figuur heeft, samen voor
 * het kasteel van Arenberg. Een tik opent ze over het hele scherm om in te zoomen, en
 * daar zegt een tik op iemand wie het is.
 */
export function GroupPhotoCard({
  title,
  members,
  total,
  onMake,
}: {
  title: string;
  members: PhotoMember[];
  /** Hoeveel mensen er in de groep zitten, ook zonder figuur. */
  total: number;
  /** Wie zelf nog geen figuur heeft, kan er hier een maken. */
  onMake?: () => void;
}) {
  const { width } = useWindowDimensions();
  const [zoomed, setZoomed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const people = withFigure(members);
  const photo = useGroupPhoto(people, INLINE_SCALE);
  const big = useGroupPhoto(zoomed ? people : [], zoomScale(people.length));
  const inner = Math.min(width - SPACING.lg * 2, 560) - SPACING.md * 2;
  const name = people.find((person) => person.id === picked)?.name;

  if (people.length === 0) {
    return onMake ? (
      <Pressable accessibilityRole="button" onPress={onMake} style={({ pressed }) => [styles.card, styles.empty, pressed && styles.pressed]}>
        <UserRound color={COLORS.strong} size={20} />
        <Text style={[styles.body, styles.flex]}>
          {t(
            'Nog niemand heeft een figuur. Maak de jouwe, en dan sta je hier op de groepsfoto.',
            'Nobody has a figure yet. Make yours and you will be in the group photo.',
          )}
        </Text>
      </Pressable>
    ) : null;
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Groepsfoto van ${title}`, `Group photo of ${title}`)}
        accessibilityHint={t('Opent de foto over het hele scherm', 'Opens the photo full screen')}
        onPress={() => setZoomed(true)}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={[styles.frame, { width: inner }]}>
          {photo?.wide ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ width: inner }}>
              <Photo photo={photo} width={photo.w * WIDE_FACTOR} />
            </ScrollView>
          ) : photo ? (
            <Photo photo={photo} width={inner} />
          ) : (
            <View style={[styles.waiting, { height: inner * 0.55 }]}>
              <Text style={styles.hint}>{t('De foto wordt genomen...', 'Taking the photo...')}</Text>
            </View>
          )}
          <View style={styles.zoomBadge} pointerEvents="none">
            <Maximize2 color={COLORS.strong} size={16} />
          </View>
        </View>
        <Text style={styles.hint}>
          {people.length === total
            ? t('Iedereen staat erop.', 'Everyone is in the photo.')
            : t(`${people.length} van de ${total} hebben een figuur.`, `${people.length} of ${total} have a figure.`)}
          {photo?.wide ? t(' Veeg om iedereen te zien.', ' Swipe to see everyone.') : ''}
        </Text>
        {onMake ? (
          <Pressable accessibilityRole="button" onPress={onMake} hitSlop={8}>
            <Text style={styles.link}>{t('Maak je figuur om erbij te staan', 'Make your figure to join them')}</Text>
          </Pressable>
        ) : null}
      </Pressable>
      {zoomed ? (
        <EilandViewer
          title={title}
          night={false}
          tappable={false}
          island={(viewWidth) =>
            big ? (
              <Photo photo={big} width={viewWidth} onPick={setPicked} />
            ) : photo ? (
              <Photo photo={photo} width={viewWidth} onPick={setPicked} />
            ) : null
          }
          footer={
            name ? (
              <View style={styles.nameCard}>
                <Text style={styles.name}>{name}</Text>
              </View>
            ) : null
          }
          onClose={() => {
            setZoomed(false);
            setPicked(null);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  tile: { backgroundColor: PIXEL.tiles.sky, alignItems: 'center', overflow: 'hidden' },
  card: {
    backgroundColor: COLORS.raised,
    borderRadius: 20,
    padding: SPACING.md,
    gap: SPACING.sm,
    ...CARD_SHADOW,
  },
  pressed: { opacity: 0.85 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  flex: { flex: 1 },
  frame: { borderRadius: RADIUS.md, overflow: 'hidden', alignSelf: 'center' },
  waiting: { alignItems: 'center', justifyContent: 'center', backgroundColor: PIXEL.tiles.sky },
  zoomBadge: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { ...TYPE.body, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  link: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.strong, textDecorationLine: 'underline' },
  nameCard: {
    alignSelf: 'center',
    backgroundColor: COLORS.raised,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    ...CARD_SHADOW,
  },
  name: { ...TYPE.body, fontFamily: FONTS.semibold, color: COLORS.ink },
});
