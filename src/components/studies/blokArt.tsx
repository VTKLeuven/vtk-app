import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { STUDY_AVATAR_DRAWN, STUDY_AVATAR_FIGURE, type AppStudyLandmark, type AppStudyMemberState } from '../../api/contract';
import { useDrawingUri } from '../../avatar/drawing';
import { AVATARS, COIN } from '../../blokken/avatars';
import { landmarkProgress } from '../../blokken/buildings';
import type { Plot } from '../../blokken/layout';
import type { StudyTier } from '../../blokken/status';
import { buildingSprite, craneSprite, craneWorkAt, landmarkSprite, ruinSprite, type Look, type Sprite } from '../../blokken/sprites';
import { t } from '../../i18n';
import { useScreenSize } from '../../layout';
import { initials } from '../../planning/friends';
import { COLORS, FONTS, RADIUS, TYPE } from '../../theme/tokens';
import { FigurePortrait } from './Figuur';
import { CraneSite } from './Kraan';
import { StudyStatus } from './StudyStatus';

/** De beelden en kleine bouwstenen die de schermen van Samen blokken delen. */

export const DAY_LOOK: Look = { theme: 'gewoon', night: false };

/**
 * Een gebouw, of de werf ervan zolang `progress` onder 1 zit. `crane` zet er een
 * kraan bij en houdt het beeld even hoog, zodat er niets verspringt terwijl je bouwt.
 * `ruin`: een werf die niet af raakte, als ruïne (`ruinSprite`). `working` (met `crane`): de kraan
 * bouwt echt (`CraneSite`), en staat stil zodra het `false` is; zonder blijft het de vaste kraan.
 */
export function BuildingImage({
  building,
  progress = 1,
  look = DAY_LOOK,
  width,
  crane = false,
  ruin = false,
  working,
  label,
}: {
  building: string;
  progress?: number;
  look?: Look;
  width: number;
  crane?: boolean;
  ruin?: boolean;
  working?: boolean;
  label?: string;
}) {
  const work = crane && !ruin && working !== undefined ? craneWorkAt(building, progress) : null;
  if (work) {
    const sprite = buildingSprite(building, progress, look);
    return <CraneSite building={sprite} z={work.z} stop={work.stop} look={look} width={width} working={Boolean(working)} label={label} />;
  }
  if (ruin) return <Picture sprite={ruinSprite(building, progress, look)} under={null} progress={progress} width={width} label={label} />;
  return <Picture sprite={buildingSprite(building, progress, look)} under={crane ? craneSprite(look) : null} progress={progress} width={width} label={label} />;
}

/** Een groot bouwwerk, met zijn kraan zolang het niet af is en `crane` aan staat. */
export function LandmarkImage({
  landmark,
  look = DAY_LOOK,
  width,
  crane = false,
  label,
}: {
  landmark: AppStudyLandmark;
  look?: Look;
  width: number;
  crane?: boolean;
  label?: string;
}) {
  const progress = landmarkProgress(landmark);
  const sprite = landmarkSprite(landmark.key, progress, look);
  if (!sprite) return null;
  return <Picture sprite={sprite} under={crane && progress < 1 ? craneSprite(look, true) : null} progress={progress} width={width} label={label} />;
}

function Picture({ sprite, under, progress, width, label }: { sprite: Sprite; under: Sprite | null; progress: number; width: number; label?: string }) {
  const scale = width / sprite.w;
  const height = Math.max(sprite.h, under?.h ?? 0) * scale;
  return (
    <View style={{ width, height }} accessible={Boolean(label)} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}>
      {under && progress < 1 ? (
        <Image source={{ uri: under.uri }} style={[styles.sprite, { width, height: under.h * scale }]} contentFit="fill" />
      ) : null}
      <Image source={{ uri: sprite.uri }} style={[styles.sprite, { width, height: sprite.h * scale }]} contentFit="fill" />
    </View>
  );
}

export type { Plot };

export { buildProgress, plotsOf } from '../../blokken/layout';

/** Een bedrag in bakstenen, waarmee je in de winkel betaalt. Geen bonnetjes van VTK. */
export function Coins({ amount, prefix = '', color = COLORS.ink, size = 30 }: { amount: number; prefix?: string; color?: string; size?: number }) {
  return (
    <View
      style={styles.coins}
      accessible
      accessibilityLabel={`${prefix}${amount} ${amount === 1 ? t('baksteen', 'brick') : t('bakstenen', 'bricks')}`}
    >
      <Image source={COIN} style={{ width: size, height: (size * 22) / 28 }} />
      <Text style={[styles.coinText, { color }]}>
        {prefix}
        {amount}
      </Text>
    </View>
  );
}

export function AvatarImage({ avatar, size }: { avatar: string; size: number }) {
  const known = AVATARS[avatar];
  if (!known) return <View style={[styles.avatar, { width: size, height: size, borderRadius: size * 0.28 }]} />;
  return (
    <Image
      source={known.image}
      accessibilityLabel={known.name}
      style={[styles.avatar, { width: size, height: size, borderRadius: size * 0.28 }]}
    />
  );
}

/** Een getekende avatar (`STUDY_AVATAR_DRAWN`), even groot en even rond als de andere. */
export const DrawingImage = memo(function DrawingImage({ drawing, size, label, radius = size * 0.28 }: { drawing: string; size: number; label?: string; radius?: number }) {
  const uri = useDrawingUri(drawing, size > 200 ? 24 : size > 60 ? 12 : 6);
  const shape = { width: size, height: size, borderRadius: radius };
  if (!uri) return <View style={[styles.avatar, shape]} />;
  return <Image source={{ uri }} accessibilityLabel={label ?? t('Getekende avatar', 'Drawn avatar')} style={[styles.avatar, shape]} />;
});

/**
 * De gekozen avatar van een lid, anders zijn profielfoto, anders zijn initialen. `ring`: een gele rand wie bezig is.
 * `status`: hoe lang hij vandaag al studeerde, rond de avatar (`StudyStatus`); dan valt de ring weg.
 */
export function MemberAvatar({
  member,
  size = 36,
  ring = true,
  status,
}: {
  member: AppStudyMemberState;
  size?: number;
  ring?: boolean;
  status?: { tier: StudyTier; live: boolean } | null;
}) {
  if (status && status.tier > 0) {
    return (
      <StudyStatus
        tier={status.tier}
        live={status.live}
        size={size}
        avatar={member.avatar}
        drawing={member.avatar === STUDY_AVATAR_DRAWN ? member.drawing : null}
      >
        <MemberAvatar member={member} size={size} ring={false} />
      </StudyStatus>
    );
  }
  const live = ring && member.studying ? styles.live : null;
  if (member.avatar === STUDY_AVATAR_FIGURE && member.look) {
    return (
      <View style={[{ borderRadius: size * 0.34 }, live]}>
        <FigurePortrait look={member.look} size={size} label={member.name} />
      </View>
    );
  }
  if (member.avatar === STUDY_AVATAR_DRAWN && member.drawing) {
    return (
      <View style={[{ borderRadius: size * 0.34 }, live]}>
        <DrawingImage drawing={member.drawing} size={size} label={member.name} />
      </View>
    );
  }
  if (member.avatar && AVATARS[member.avatar]) {
    return (
      <View style={[{ borderRadius: size * 0.34 }, live]}>
        <AvatarImage avatar={member.avatar} size={size} />
      </View>
    );
  }
  const round = { width: size, height: size, borderRadius: size * 0.28 };
  if (member.avatarUrl) {
    return <Image cachePolicy="memory-disk" source={{ uri: member.avatarUrl }} style={[styles.avatar, round, live]} contentFit="cover" />;
  }
  return (
    <View style={[styles.avatar, styles.center, round, live]}>
      <Text style={styles.initials}>{initials(member.name)}</Text>
    </View>
  );
}

/** Eén doorlopende balk met het gekozene als pil, over de volle breedte. */
export function Segments<T extends string>({
  value,
  options,
  onChange,
  style,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  // Vijf woorden naast elkaar passen op een smalle telefoon enkel iets kleiner.
  const tight = useScreenSize().width < 380 && options.length > 4;
  return (
    <View style={[styles.segments, style]} accessibilityRole="tablist">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, tight && styles.segmentTight, active && styles.segmentOn]}
          >
            <Text style={[styles.segmentText, tight && styles.segmentTextTight, active && styles.segmentTextOn]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Een rij kleine keuzes die afbreekt, zoals de minuten van een doel. */
export function Choices<T>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.choices} accessibilityRole="radiogroup">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.label}
            accessibilityRole="radio"
            accessibilityState={{ checked: active, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={[styles.choice, active && styles.choiceOn]}
          >
            <Text style={[styles.choiceText, active && styles.choiceTextOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ProgressBar({ share, color = COLORS.yellowDeep }: { share: number; color?: string }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { backgroundColor: color, width: `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  sprite: { position: 'absolute', left: 0, bottom: 0 },
  coins: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  coinText: { fontFamily: FONTS.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  avatar: { backgroundColor: COLORS.paper2 },
  center: { alignItems: 'center', justifyContent: 'center' },
  live: { borderWidth: 2, borderColor: COLORS.yellowDeep },
  initials: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.strong },
  segments: { flexDirection: 'row', height: 44, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  // Elk vak zo breed als zijn woord en de rest gelijk verdeeld: met vijf in een rij paste "Richtingen" anders niet.
  segment: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill, paddingHorizontal: 4 },
  segmentTight: { paddingHorizontal: 2 },
  segmentTextTight: { fontSize: 12.5 },
  segmentOn: { backgroundColor: COLORS.selected },
  segmentText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  segmentTextOn: { color: COLORS.onSelectedAccent },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  choiceOn: { backgroundColor: COLORS.selected },
  choiceText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  choiceTextOn: { color: COLORS.onSelectedAccent },
  track: { height: 8, borderRadius: RADIUS.pill, backgroundColor: COLORS.paper2, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: RADIUS.pill },
});
