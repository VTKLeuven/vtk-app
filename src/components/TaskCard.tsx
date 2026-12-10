import {
  BookOpen,
  CalendarCheck,
  ChevronRight,
  ExternalLink,
  MessageSquareText,
  Music,
  Sandwich,
  ScanLine,
  TicketCheck,
  TriangleAlert,
  Wrench,
} from 'lucide-react-native';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppTodayTask } from '../api/contract';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { CARD_SHADOW } from './HomeSection';
import { t } from '../i18n';

/**
 * Eén ding dat op jou wacht: je broodje, je shift van vanavond, je ticket.
 *
 * De volgorde en de dringendheid komen van de server; die weet welke van deze
 * dingen een deadline heeft. Wat hier gebeurt is enkel tekenen, en dat is met
 * opzet: zou de app zelf beslissen wat dringend is, dan zou die regel op twee
 * plaatsen staan en vroeg of laat uit elkaar lopen.
 *
 * Sinds voorstel F1 (november 2026) is elke taak een witte kaart op Home. De
 * broodjes dragen de foto van het Theokot-team, de rest een icoon in een vlakje;
 * een dringende taak krijgt dat vlakje in het geel, en de actie staat als gele
 * pil rechts.
 */
// De ploeg met het bord "broodjes hier", zo breed bijgesneden dat iedereen erop
// staat; het kasteel erboven mag wegvallen (`contentPosition` hieronder).
const THEOKOT_PHOTO = require('../../assets/snel/theokot-ploeg.jpg');
const THEOKOT_POSITION = { top: '80%', left: '50%' } as const;

const ICONS: Record<AppTodayTask['kind'], React.ComponentType<{ color: string; size: number }>> = {
  gate: TriangleAlert,
  'theokot-pickup': Sandwich,
  'theokot-order': Sandwich,
  ticket: TicketCheck,
  shift: Wrench,
  piano: Music,
  poll: MessageSquareText,
  scan: ScanLine,
};

export function TaskCard({ task, onPress }: { task: AppTodayTask; onPress?: () => void }) {
  const router = useTabRouter();
  const Icon = ICONS[task.kind] ?? CalendarCheck;
  const photo = task.kind === 'theokot-order' || task.kind === 'theokot-pickup';

  /**
   * De server geeft een pad met soms een querystring (`/poort?gate=onboarding`).
   * `router.push` wil dat als twee stukken, anders belandt de query in het pad en
   * vindt de router niets.
   *
   * `useTabRouter` zet het daarna in de tab waar de kaart staat, zodat teruggaan
   * je weer op die tab afzet. Zie src/navigation.ts.
   */
  const go = () => {
    const [pathname, query] = task.path.split('?');
    const params = Object.fromEntries(new URLSearchParams(query ?? ''));
    router.push({ pathname, params });
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[task.title, task.detail, task.actionLabel].filter(Boolean).join(', ')}
      onPress={onPress ?? go}
      style={({ pressed }) => [styles.card, photo && styles.cardPhoto, pressed && styles.pressed]}
    >
      {photo ? (
        <Image cachePolicy="memory-disk" source={THEOKOT_PHOTO} style={styles.photo} contentFit="cover" contentPosition={THEOKOT_POSITION} />
      ) : (
        <View style={[styles.icon, task.highlight && styles.iconHighlight]}>
          <Icon color={task.highlight ? COLORS.onYellow : COLORS.ink} size={20} />
        </View>
      )}
      <View style={[styles.text, photo && styles.textPhoto]}>
        <Text style={styles.title} numberOfLines={2}>
          {task.title}
        </Text>
        {task.detail ? (
          <Text style={styles.detail} numberOfLines={2}>
            {task.detail}
          </Text>
        ) : null}
        {task.actionLabel && photo ? (
          <View style={styles.action}>
            <Text style={styles.actionText}>{task.actionLabel}</Text>
          </View>
        ) : null}
      </View>
      {task.actionLabel && !photo ? (
        <View style={[styles.action, styles.actionSide]}>
          <Text style={styles.actionText}>{task.actionLabel}</Text>
        </View>
      ) : task.actionLabel ? null : (
        // Ook bij een foto: zonder pijltje las de kaart van het broodje als een
        // mededeling, terwijl ze naar de broodjes leidt.
        <ChevronRight color={COLORS.muted} size={18} style={photo ? styles.chevronPhoto : undefined} />
      )}
    </Pressable>
  );
}

/**
 * Een vaste kaart onder "Voor jou": KURT voor een bibplaats, de broodjes, het
 * nieuwste Bakske. Dezelfde vorm als een taak. Wat naar een andere site gaat
 * (`external`) krijgt het pijltje naar buiten; een scherm van de app een gewone
 * pijl. `photo` zet een beeld links in plaats van het icoon (de foto van het
 * Theokot, de kaft van het Bakske).
 *
 * `page` is voor een kaft: even breed als de andere foto's (`PHOTO_WIDTH`), zodat
 * de tekst van alle kaarten onder "Voor jou" op dezelfde lijn begint. Een kaft
 * is 4:5, dus ze zoomt daarvoor een beetje in: de kop van het blad blijft staan,
 * van de onderrand valt een strook weg.
 */
export function LinkCard({
  title,
  detail,
  onPress,
  icon: Icon = BookOpen,
  external = true,
  photo,
  photoPosition = 'top',
  page = false,
}: {
  title: string;
  detail: string;
  onPress: () => void;
  icon?: React.ComponentType<{ color: string; size: number }>;
  external?: boolean;
  photo?: number | { uri: string } | null;
  photoPosition?: 'top' | { top: string; left: string };
  page?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={external ? 'link' : 'button'}
      accessibilityLabel={`${title}, ${detail}`}
      accessibilityHint={external ? t('Opent in de browser', 'Opens in the browser') : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        photo ? styles.cardPhoto : null,
        photo && page ? styles.cardPage : null,
        pressed && styles.pressed,
      ]}
    >
      {photo ? (
        <Image
          cachePolicy="memory-disk"
          source={photo}
          style={page ? styles.page : styles.photo}
          contentFit="cover"
          contentPosition={photoPosition}
        />
      ) : (
        <View style={styles.icon}>
          <Icon color={COLORS.ink} size={20} />
        </View>
      )}
      <View style={[styles.text, photo ? styles.textPhoto : null]}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.detail} numberOfLines={2}>
          {detail}
        </Text>
      </View>
      <View style={photo ? styles.chevronPhoto : null}>
        {external ? <ExternalLink color={COLORS.muted} size={17} /> : <ChevronRight color={COLORS.muted} size={18} />}
      </View>
    </Pressable>
  );
}

/** De foto van de Theokot-ploeg en hoe ze in het vak valt, voor de kaart naar de broodjes. */
export const THEOKOT_CARD_PHOTO = THEOKOT_PHOTO;
export const THEOKOT_CARD_POSITION = THEOKOT_POSITION;

/** Het fotovak links, even breed voor het broodje, de taken en de bib. */
export const PHOTO_WIDTH = 136;
/** De hoogte van een kaart met een kaft. */
const PAGE_HEIGHT = 130;

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md + 2,
    padding: SPACING.md,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  cardPhoto: { padding: 0, overflow: 'hidden', minHeight: 104, alignItems: 'stretch' },
  pressed: { opacity: 0.85 },
  photo: { width: PHOTO_WIDTH, backgroundColor: COLORS.paper2 },
  cardPage: { minHeight: PAGE_HEIGHT, height: PAGE_HEIGHT },
  page: {
    width: PHOTO_WIDTH,
    height: PAGE_HEIGHT,
    backgroundColor: COLORS.plate,
    // Een kaft is wit, net als de kaart: zonder lijn loopt ze erin over.
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: COLORS.line,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.paper2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconHighlight: { backgroundColor: COLORS.yellow },
  text: { flex: 1, gap: 3 },
  textPhoto: { justifyContent: 'center', paddingVertical: SPACING.md, paddingRight: SPACING.md },
  chevronPhoto: { alignSelf: 'center', marginRight: SPACING.md },
  title: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 21, letterSpacing: -0.3, color: COLORS.ink },
  detail: { ...TYPE.small, color: COLORS.muted },
  action: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.yellow,
  },
  actionSide: { alignSelf: 'center', marginTop: 0 },
  actionText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.onYellow },
});
