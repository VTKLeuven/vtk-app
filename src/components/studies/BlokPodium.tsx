import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { podiumPlaceSprite, postEmblemSprite } from '../../blokken/podium';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { useScreenSize } from '../../layout';

/**
 * Het podium van de praesidiumgroep bij "Per post" (december 2026):
 * de drie hoogste posten staan op drie blokken naast elkaar (2, 1, 3) met hun
 * eigen pixelembleem erbovenop, de naam en de tijd eronder. Een tik op een
 * blok toont wie er op die post staat.
 */

export type PostStanding = {
  key: string;
  name: string;
  memberCount: number;
  mine: boolean;
  seconds: number;
  place: number;
};

/** De hoogste positie die een blok + embleem samen innemen (in sprite-eenheden). */
const STAGE_UNITS = 58;

/** Eén post-embleem, geschaald zodat het netjes in een vierkantje past (voor de lijst). */
export function PostEmblem({ slug, size = 32 }: { slug: string; size?: number }) {
  const sprite = postEmblemSprite(slug);
  const scale = Math.min(size / sprite.w, size / sprite.h);
  return (
    <View style={[styles.emblemBox, { width: size, height: size }]} accessible={false}>
      <Image
        source={{ uri: sprite.uri }}
        contentFit="fill"
        style={{ width: sprite.w * scale, height: sprite.h * scale }}
      />
    </View>
  );
}

/** De drie blokken (plaats 2, 1, 3) naast elkaar op een licht vlak. */
export function PostPodium({ top, onOpen }: { top: PostStanding[]; onOpen: (post: PostStanding) => void }) {
  const { width } = useScreenSize();
  // Twee marges buiten de kaart + twee marges binnen de kaart + lucht tussen de drie blokken.
  const stageWidth = Math.min(width - SPACING.lg * 4, 520);
  const scale = Math.min(2.6, Math.max(1.8, (stageWidth - SPACING.md * 4) / (3 * 36)));
  const stageHeight = Math.ceil(STAGE_UNITS * scale);

  // Volgorde op een podium: zilver (2) links, goud (1) in het midden, brons (3) rechts.
  const slots: (1 | 2 | 3)[] = top.length >= 3 ? [2, 1, 3] : top.length === 2 ? [1, 2] : [1];

  return (
    <View style={styles.stage}>
      <View style={styles.columns}>
        {slots.map((place) => {
          const post = top.find((entry) => entry.place === place) ?? top[place - 1];
          if (!post) return null;
          const ped = podiumPlaceSprite(place);
          const emblem = postEmblemSprite(post.key);
          const pedLeft = (Math.max(ped.w, emblem.w) - ped.w) / 2;
          const pedTop = stageHeight / scale - ped.h;
          const boxWidth = Math.max(ped.w, emblem.w) * scale;
          return (
            <Pressable
              key={post.key}
              accessibilityRole="button"
              accessibilityLabel={`${place}. ${post.name}, ${formatSpan(post.seconds)}`}
              accessibilityHint={t('Toont wie er op deze post staat', 'Shows who is in this post')}
              onPress={() => onOpen(post)}
              style={({ pressed }) => [styles.column, pressed && styles.pressed]}
            >
              <View style={{ width: boxWidth, height: stageHeight }}>
                <Image
                  source={{ uri: ped.uri }}
                  contentFit="fill"
                  style={[
                    styles.layer,
                    {
                      left: pedLeft * scale,
                      top: pedTop * scale,
                      width: ped.w * scale,
                      height: ped.h * scale,
                    },
                  ]}
                />
                <Image
                  source={{ uri: emblem.uri }}
                  contentFit="fill"
                  style={[
                    styles.layer,
                    {
                      left: (pedLeft + ped.ax - emblem.ax) * scale,
                      top: (pedTop + ped.ay - emblem.ay) * scale,
                      width: emblem.w * scale,
                      height: emblem.h * scale,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.postName, post.mine && styles.mine]} numberOfLines={2}>
                {post.name}
              </Text>
              <Text style={styles.postTime}>{formatSpan(post.seconds)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.md,
    marginVertical: SPACING.md,
  },
  columns: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', gap: SPACING.xs },
  column: { flex: 1, alignItems: 'center', minWidth: 0 },
  pressed: { opacity: 0.65 },
  layer: { position: 'absolute' },
  postName: {
    marginTop: SPACING.xs,
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.ink,
    textAlign: 'center',
  },
  mine: { fontFamily: FONTS.bold },
  postTime: {
    ...TYPE.small,
    fontFamily: FONTS.semibold,
    color: COLORS.strong,
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
  emblemBox: { alignItems: 'center', justifyContent: 'center' },
});
