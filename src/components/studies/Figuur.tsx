import { Image } from 'expo-image';
import { Maximize2, UserRound } from 'lucide-react-native';
import { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { AppStudyLook } from '../../api/contract';
import { useFigureImage, useGroupPhoto, type GroupPhoto } from '../../avatar/render';
import { t } from '../../i18n';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { EilandViewer } from './EilandViewer';
import { useScreenSize } from '../../layout';

/**
 * Je figuur als avatar: het hoofd en de schouders recht van voren, op een pastel tegel
 * zoals de andere avatars. Zolang het beeld getekend wordt, staat de tegel er al.
 */
export const FigurePortrait = memo(function FigurePortrait({ look, size, label }: { look: AppStudyLook; size: number; label?: string }) {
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
});

type PhotoMember = { userId: string; name: string; look?: AppStudyLook | null; holdsHandWith?: string };

/** Iedereen die een figuur heeft, in een vaste volgorde: zo verspringt de foto niet. */
function withFigure(members: PhotoMember[]) {
  return members
    .filter((member): member is PhotoMember & { look: AppStudyLook } => Boolean(member.look))
    .sort((a, b) => a.userId.localeCompare(b.userId))
    .map((member) => ({ id: member.userId, name: member.name, look: member.look, holdsHandWith: member.holdsHandWith }));
}

/** Hoe scherp de foto getekend wordt: in de lijst, en over het hele scherm om in te zoomen. */
const INLINE_SCALE = 3;
const zoomScale = (count: number) => (count > 30 ? INLINE_SCALE : count > 18 ? 4 : 5);
const EMPTY_PEOPLE: ReturnType<typeof withFigure> = [];
/** Hoeveel punten per pixel een panorama krijgt in de kaart: een hoofd zo'n 25 punten breed. */
const WIDE_FACTOR = 1.75;

/**
 * Een koppel op de groepsfoto (een easter egg uit de admin, december 2026): uit de handen
 * stijgt om de twintig seconden een pixelhartje op, dat na drie seconden vervaagt. Elk koppel
 * op een eigen moment, zodat ze niet samen gaan. Wie minder beweging vraagt, ziet niets.
 */
const HEART_EVERY = 20000;
const HEART_RISE = 3200;
const HEART_UP = 26;
const HEART_PATH = 'M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z';

function RisingHeart({ x, y, factor, offset }: { x: number; y: number; factor: number; offset: number }) {
  const time = useSharedValue(0);
  useEffect(() => {
    time.value = withDelay(offset, withRepeat(withTiming(1, { duration: HEART_EVERY, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(time);
  }, [offset, time]);
  const style = useAnimatedStyle(() => {
    const p = Math.min(1, (time.value * HEART_EVERY) / HEART_RISE);
    const fade = time.value * HEART_EVERY >= HEART_RISE ? 0 : p < 0.12 ? p / 0.12 : p > 0.7 ? (1 - p) / 0.3 : 1;
    // In stapjes van een pixel, zoals de foto zelf.
    return {
      opacity: fade,
      transform: [
        { translateX: Math.round(Math.sin(p * Math.PI * 1.5) * 2) * factor },
        { translateY: -Math.floor(p * HEART_UP) * factor },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: (x - 3.5) * factor, top: (y - 9) * factor, width: 7 * factor, height: 6 * factor }, style]}
    >
      <Svg width={7 * factor} height={6 * factor} viewBox="0 0 7 6">
        <Path d={HEART_PATH} fill="#E5486A" />
        <Path d="M1 1h1v1H1z" fill="#FF9DB2" />
      </Svg>
    </Animated.View>
  );
}

function RisingHearts({ hands, factor }: { hands: GroupPhoto['hands']; factor: number }) {
  const still = useReducedMotion();
  if (still) return null;
  return hands.map((hand, i) => <RisingHeart key={`${hand.x}:${hand.y}`} x={hand.x} y={hand.y} factor={factor} offset={600 + i * 1700} />);
}

function Photo({ photo, width, onPick }: { photo: GroupPhoto; width: number; onPick?: (id: string) => void }) {
  const factor = width / photo.w;
  return (
    <View style={{ width, height: photo.h * factor }}>
      <Image source={{ uri: photo.uri }} contentFit="fill" style={StyleSheet.absoluteFill} />
      {photo.hands.length > 0 ? <RisingHearts hands={photo.hands} factor={factor} /> : null}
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

/** De foto over het hele scherm, scherper getekend om in te zoomen; een tik op iemand zegt wie het is. */
function GroupPhotoViewer({
  title,
  people,
  photo,
  total,
  onMake,
  onClose,
}: {
  title: string;
  people: ReturnType<typeof withFigure>;
  /** De foto zoals ze in de lijst staat, tot de scherpe er is. */
  photo: GroupPhoto | null;
  total: number;
  /** Wie zelf nog geen figuur heeft, kan er hier een maken. */
  onMake?: () => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const scale = zoomScale(people.length);
  const sharp = useGroupPhoto(scale === INLINE_SCALE ? EMPTY_PEOPLE : people, scale);
  const shown = sharp ?? photo;
  const name = people.find((person) => person.id === picked)?.name;
  return (
    <EilandViewer
      title={title}
      dusk={0}
      tappable={false}
      island={(viewWidth) => (shown ? <Photo photo={shown} width={viewWidth} onPick={setPicked} /> : null)}
      footer={
        name ? (
          <View style={styles.nameCard}>
            <Text style={styles.name}>{name}</Text>
          </View>
        ) : onMake ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onClose();
              onMake();
            }}
            style={({ pressed }) => [styles.nameCard, pressed && styles.pressed]}
          >
            <Text style={styles.name}>{t('Maak je figuur om erbij te staan', 'Make your figure to join them')}</Text>
          </Pressable>
        ) : people.length < total ? (
          <View style={styles.nameCard}>
            <Text style={styles.hint}>
              {t(`${people.length} van de ${total} hebben een figuur.`, `${people.length} of ${total} have a figure.`)}
            </Text>
          </View>
        ) : null
      }
      onClose={onClose}
    />
  );
}

/**
 * De groepsfoto (december 2026): iedereen van de groep die een figuur heeft, samen voor
 * het kasteel van Arenberg. Een tik opent ze over het hele scherm om in te zoomen, en
 * daar zegt een tik op iemand wie het is.
 */
export const GroupPhotoCard = memo(function GroupPhotoCard({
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
  const { width } = useScreenSize();
  const [zoomed, setZoomed] = useState(false);
  const people = useMemo(() => withFigure(members), [members]);
  const photo = useGroupPhoto(people, INLINE_SCALE);
  const inner = Math.min(width - SPACING.lg * 2, 560) - SPACING.md * 2;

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
      {zoomed ? <GroupPhotoViewer title={title} people={people} photo={photo} total={total} onClose={() => setZoomed(false)} /> : null}
    </>
  );
});

/**
 * De groepsfoto als tegel op het scherm van de groep (29 december 2026): een tik opent ze meteen over
 * het hele scherm. Heeft nog niemand een figuur, dan opent ze het maken van de jouwe.
 */
export function GroupPhotoTile({
  title,
  members,
  total,
  onMake,
  children,
}: {
  title: string;
  members: PhotoMember[];
  total: number;
  onMake?: () => void;
  children: (picture: React.ReactNode, open: () => void) => React.ReactNode;
}) {
  const [zoomed, setZoomed] = useState(false);
  const people = useMemo(() => withFigure(members), [members]);
  const photo = useGroupPhoto(people, INLINE_SCALE);
  const picture =
    people.length === 0 ? (
      <UserRound color={PIXEL.navy} size={34} />
    ) : photo ? (
      // Een panorama staat er met het midden op, zodat er nog gezichten te zien zijn.
      <Image source={{ uri: photo.uri }} contentFit="cover" contentPosition="bottom" style={StyleSheet.absoluteFill} />
    ) : null;
  return (
    <>
      {children(picture, () => (people.length === 0 ? onMake?.() : setZoomed(true)))}
      {zoomed ? (
        <GroupPhotoViewer title={title} people={people} photo={photo} total={total} onMake={onMake} onClose={() => setZoomed(false)} />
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
