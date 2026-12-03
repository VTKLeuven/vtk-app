import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { AppStudyBuild, AppStudyMemberState } from '../../api/contract';
import { AVATARS, COIN } from '../../blokken/avatars';
import { minutesOf } from '../../blokken/buildings';
import { buildingSprite, craneSprite, emptySprite, type Look } from '../../blokken/sprites';
import { t } from '../../i18n';
import { initials } from '../../planning/friends';
import { COLORS, FONTS, RADIUS, TYPE } from '../../theme/tokens';

/** De beelden en kleine bouwstenen die de schermen van Samen blokken delen. */

export const DAY_LOOK: Look = { theme: 'gewoon', night: false };

/**
 * Een gebouw, of de werf ervan zolang `progress` onder 1 zit. `crane` zet er een
 * kraan bij en houdt het beeld even hoog, zodat er niets verspringt terwijl je bouwt.
 */
export function BuildingImage({
  building,
  progress = 1,
  look = DAY_LOOK,
  width,
  crane = false,
  label,
}: {
  building: string;
  progress?: number;
  look?: Look;
  width: number;
  crane?: boolean;
  label?: string;
}) {
  const sprite = buildingSprite(building, progress, look);
  const under = crane ? craneSprite(look) : null;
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

export type Plot = { key: string; building: string; progress: number };

/** Hoever een bewaard gebouw staat: af, of de werf waar je stopte. */
export function buildProgress(build: AppStudyBuild): number {
  return build.completed ? 1 : Math.min(0.99, build.seconds / (minutesOf(build.building) * 60));
}

export function plotsOf(builds: AppStudyBuild[]): Plot[] {
  return builds.map((build) => ({ key: build.id, building: build.building, progress: buildProgress(build) }));
}

/** Een perceel is 60 bij 36 blokjes, en één blokje is hier één stap opzij. */
const PLOT_X = 60;
const PLOT_Y = 36;
/** Van de achterste hoek van een perceel tot de onderkant van zijn beeld. */
const PLOT_DROP = (PLOT_X + PLOT_Y) / 2 + 2;
/** Zoveel ruimte boven de achterste rij, voor de hoogste toren. */
const HEADROOM = 72;

/**
 * Het eiland: elk gebouw op zijn perceel, het oudste achteraan. De vorm is de
 * kleinste ruit waar alles op past; wat overblijft, is gras.
 */
export function Island({
  plots,
  look,
  width,
  label,
  size = 0,
}: {
  plots: Plot[];
  look: Look;
  width: number;
  label: string;
  /** Minstens zoveel percelen, ook als er minder gebouwen zijn. */
  size?: number;
}) {
  let columns = 2;
  let rows = 2;
  // Telkens de kant verlengen die het eiland het minst breder maakt.
  while (columns * rows < Math.max(size, plots.length)) {
    if (columns * PLOT_X <= rows * PLOT_Y) columns += 1;
    else rows += 1;
  }
  const span = columns * PLOT_X + rows * PLOT_Y;
  const scale = width / (span + 2);
  const height = (HEADROOM + span / 2 + 4) * scale;
  const empty = emptySprite(look);

  const cells = Array.from({ length: columns * rows }, (_, index) => ({
    column: index % columns,
    row: Math.floor(index / columns),
  })).sort((a, b) => a.column + a.row - (b.column + b.row) || a.column - b.column);

  return (
    <View style={{ width, height }} accessible accessibilityRole="image" accessibilityLabel={label}>
      {cells.map(({ column, row }, index) => {
        const plot = plots[index];
        const sprite = plot ? buildingSprite(plot.building, plot.progress, look) : empty;
        const left = (column * PLOT_X + (rows - 1 - row) * PLOT_Y) * scale;
        const bottom = HEADROOM + (column * PLOT_X + row * PLOT_Y) / 2 + PLOT_DROP;
        return (
          <Image
            key={plot?.key ?? `leeg-${index}`}
            source={{ uri: sprite.uri }}
            contentFit="fill"
            style={{ position: 'absolute', left, top: (bottom - sprite.h) * scale, width: sprite.w * scale, height: sprite.h * scale }}
          />
        );
      })}
    </View>
  );
}

/** Een bedrag in muntjes. Geen bonnetjes: het beeld is een baksteen. */
export function Coins({ amount, prefix = '', color = COLORS.ink }: { amount: number; prefix?: string; color?: string }) {
  return (
    <View
      style={styles.coins}
      accessible
      accessibilityLabel={`${prefix}${amount} ${amount === 1 ? t('muntje', 'coin') : t('muntjes', 'coins')}`}
    >
      <Image source={COIN} style={styles.coin} />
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

/** De gekozen avatar van een lid, anders zijn profielfoto, anders zijn initialen. */
export function MemberAvatar({ member, size = 36 }: { member: AppStudyMemberState; size?: number }) {
  const live = member.studying ? styles.live : null;
  if (member.avatar && AVATARS[member.avatar]) {
    return (
      <View style={[{ borderRadius: size * 0.34 }, live]}>
        <AvatarImage avatar={member.avatar} size={size} />
      </View>
    );
  }
  const round = { width: size, height: size, borderRadius: size / 2 };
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
            style={[styles.segment, active && styles.segmentOn]}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextOn]} numberOfLines={1}>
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

export function ProgressBar({ share }: { share: number }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  sprite: { position: 'absolute', left: 0, bottom: 0 },
  coins: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  coin: { width: 20, height: 20 },
  coinText: { fontFamily: FONTS.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  avatar: { backgroundColor: COLORS.paper2 },
  center: { alignItems: 'center', justifyContent: 'center' },
  live: { borderWidth: 2, borderColor: COLORS.yellowDeep },
  initials: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.strong },
  segments: { flexDirection: 'row', height: 44, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill, paddingHorizontal: 4 },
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
  fill: { height: '100%', borderRadius: RADIUS.pill, backgroundColor: COLORS.yellowDeep },
});
