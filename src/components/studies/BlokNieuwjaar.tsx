import { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Alert, Modal, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STUDY_AVATAR_FIGURE, STUDY_LOOK_DEFAULT, STUDY_NEW_YEAR_HAT, type AppStudyLook, type AppStudyShop } from '../../api/contract';
import { fetchStudyShop, updateStudyShop } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { useFigureImage } from '../../avatar/render';
import { useNewYear, type NewYearMoment } from '../../blokken/middernacht';
import { t } from '../../i18n';
import { COLORS, FONTS, KERST, SPACING, TYPE } from '../../theme/tokens';
import { useSheetOpen } from '../SlideSheet';
import { Button } from '../ui';
import { KerstHeuvel, KerstLucht, type Den } from './BlokWerfKerst';
import { useShowClock, Vuurwerk } from './Middernacht';

/**
 * Wie op 1 januari om middernacht zat te blokken, krijgt een hoedje (28 december 2026). De server beslist
 * wie (`gift` in het overzicht, `studyNewYear.ts` op de site); dit toont het één keer, met je eigen
 * figuur in de sneeuw onder het vuurwerk, en zet het met één tik op. Wie nog geen figuur had, ziet de
 * gewone, en heeft er met die tik een.
 *
 * **Het wacht op het juiste moment**: niet over de eerste halve minuut van het vuurwerk, en nooit over
 * een blad of over `BlokKlaar`, want twee modals tegelijk laten op een iPhone de tab vastlopen
 * (`SlideSheet.tsx`). Sluit je de app voor je koos, dan is het er de volgende keer nog, twee maanden lang.
 */
type Gift = { item: string; year: number };

/** Zo lang kijk je eerst gewoon naar het vuurwerk. */
const AFTER_MIDNIGHT = 25_000;
/** Zo lang na een blad of een ander venster, zodat iOS er klaar mee is. */
const SETTLE = 700;
const DENNEN: readonly Den[] = [[-165, 42], [-139, 62], [-108, 46], [104, 48], [134, 66], [164, 44]];

export function Nieuwjaarsgeschenk({
  gift,
  quiet,
  onOpen,
  onChange,
  onFigure,
}: {
  gift: Gift | undefined;
  /** Er staat niets anders open, en Blokken is in beeld. */
  quiet: boolean;
  /** Of het nu op het scherm staat: tot het weg is, mag er geen ander venster komen. */
  onOpen: (open: boolean) => void;
  /** De server weet dat je het opende: haal het overzicht opnieuw op. */
  onChange: () => void;
  onFigure: () => void;
}) {
  const newYear = useNewYear();
  const sheet = useSheetOpen();
  const [open, setOpen] = useState<(Gift & { rehearsal: boolean }) | null>(null);
  // Wat je net sloot, blijft dicht, ook als het overzicht uit de cache het nog meedraagt.
  const closed = useRef('');

  // Naspelen in developer mode: dan is er een zonder de server, en bewaart het niets.
  const rehearsal = newYear.rehearsal && newYear.phase === 'show';
  const item = rehearsal ? `head.${STUDY_NEW_YEAR_HAT}` : gift?.item;
  const year = rehearsal ? newYear.year : gift?.year;
  const show = newYear.phase === 'show' ? newYear.at - newYear.offset : 0;
  // De laatste minuut voor middernacht is van het aftellen.
  const ready = quiet && !sheet && newYear.phase !== 'soon' && item === `head.${STUDY_NEW_YEAR_HAT}` && year !== undefined;

  useEffect(() => {
    if (!ready || open) return;
    const key = `${item}:${year}:${rehearsal ? newYear.at : ''}`;
    if (closed.current === key) return;
    const wait = Math.max(SETTLE, show + AFTER_MIDNIGHT - Date.now());
    const timer = setTimeout(() => {
      closed.current = key;
      setOpen({ item, year, rehearsal });
      onOpen(true);
    }, wait);
    return () => clearTimeout(timer);
  }, [ready, open, item, year, rehearsal, newYear.at, show, onOpen]);

  if (!open) return null;
  const close = (then?: () => void) => {
    setOpen(null);
    if (!open.rehearsal) onChange();
    setTimeout(() => {
      onOpen(false);
      then?.();
    }, SETTLE);
  };
  return <Moment gift={open} onClose={() => close()} onFigure={() => close(onFigure)} />;
}

function Moment({ gift, onClose, onFigure }: { gift: Gift & { rehearsal: boolean }; onClose: () => void; onFigure: () => void }) {
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const { width: full, height } = useWindowDimensions();
  // Op een liggende gsm staan de tekst en de knoppen naast het tafereel: eronder bleef er te weinig hoogte over.
  const beside = height < 480 && full > height;
  const width = beside ? full / 2 : full;
  const [scene, setScene] = useState(0);
  // Een eigen middernacht: het begint te knallen zodra dit opengaat, en nog eens als je het hoedje opzet.
  const [moment, setMoment] = useState<NewYearMoment>(() => showFrom(gift.year));
  const clock = useShowClock(moment, !still);

  const [shop, setShop] = useState<AppStudyShop | null>(null);
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState<'wear' | 'later' | null>(null);
  const [worn, setWorn] = useState(false);
  useEffect(() => {
    let live = true;
    fetchStudyShop()
      .then((next) => live && setShop(next))
      .catch(() => undefined)
      .finally(() => live && setAsked(true));
    return () => {
      live = false;
    };
  }, []);

  // Het hoedje staat al op: zo zie je wat je krijgt.
  const own = shop?.look ?? null;
  const look: AppStudyLook | null = asked ? { ...(own ?? STUDY_LOOK_DEFAULT), head: STUDY_NEW_YEAR_HAT } : null;
  const image = useFigureImage(look, 'figuur', 4, 0, true);
  const jump = useSharedValue(0);
  const jumping = useAnimatedStyle(() => ({ transform: [{ translateY: jump.value }] }));

  const answer = async (wear: boolean) => {
    if (busy) return;
    setBusy(wear ? 'wear' : 'later');
    try {
      if (!gift.rehearsal) await updateStudyShop({ gift: gift.item, wear });
    } catch (error) {
      setBusy(null);
      // "Nu niet" lukt altijd: weet de server het niet, dan staat het er de volgende keer nog.
      if (!wear) return onClose();
      Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
      return;
    }
    setBusy(null);
    if (!wear) return onClose();
    setWorn(true);
    if (still) return;
    setMoment(showFrom(gift.year));
    jump.set(withSequence(withTiming(-26, { duration: 170 }), withSpring(0, { stiffness: 320, damping: 11 })));
  };

  const figure = shop?.avatar === STUDY_AVATAR_FIGURE;
  const line = !worn
    ? t('Dit hoedje kan je niet kopen. Je krijgt het enkel door om middernacht te blokken.', 'You can’t buy this hat. You only get it by studying at midnight.')
    : asked && shop && !own
      ? t('Dit is nu je figuur. Hoe die eruitziet, kies je zelf.', 'This is your character now. You choose what it looks like.')
      : figure
        ? t('Iedereen in je groep ziet het.', 'Everyone in your group can see it.')
        : t('Je ziet het op je eiland en op de groepsfoto.', 'You’ll see it on your island and in the group photo.');

  // Hele punten per pixel, zodat elk blokje even groot blijft.
  const factor = image ? Math.max(1.5, Math.min(4, Math.floor(((scene * 0.5) / image.h) * 2) / 2)) : 1;
  return (
    <Modal visible animationType="fade" onRequestClose={() => (worn ? onClose() : void answer(false))} statusBarTranslucent>
      <View style={[styles.root, beside && styles.beside]}>
        <View style={styles.scene} onLayout={(event) => setScene(Math.round(event.nativeEvent.layout.height))}>
          <KerstLucht dark />
          {scene > 0 ? (
            <View pointerEvents="none" style={[styles.sky, { top: insets.top }]}>
              <Vuurwerk
                moment={moment}
                clock={clock}
                width={width}
                sky={(scene - insets.top) * 0.4}
                floor={scene - insets.top - 80}
                pixel={Math.min(3, width / 175, height / 330)}
              />
            </View>
          ) : null}
          <View style={styles.hill}>
            <KerstHeuvel dennen={DENNEN} rise={0} />
          </View>
          {image ? (
            <Animated.View style={[styles.figure, jumping]}>
              <Image
                source={{ uri: image.uri }}
                contentFit="contain"
                style={{ width: image.w * factor, height: image.h * factor }}
                accessibilityLabel={t('Je figuur met de vuurwerkhoed', 'Your character with the firework hat')}
              />
            </Animated.View>
          ) : null}
        </View>
        <View style={[styles.body, { paddingBottom: insets.bottom + SPACING.lg }, beside && { width: width - insets.right, marginRight: insets.right }]}>
          <Text style={styles.title} accessibilityRole="header">
            {worn ? t('Gelukkig nieuwjaar', 'Happy new year') : t(`Je blokte ${gift.year} in`, `You studied into ${gift.year}`)}
          </Text>
          <Text style={styles.line}>{line}</Text>
          <View style={styles.buttons}>
            {worn ? (
              <>
                <Button label={t('Klaar', 'Done')} onPress={onClose} />
                {shop && !own ? <Button variant="ghost" label={t('Pas je figuur aan', 'Change your character')} onPress={onFigure} /> : null}
              </>
            ) : (
              <>
                <Button label={t('Zet het op', 'Put it on')} busy={busy === 'wear'} disabled={!asked || busy !== null} onPress={() => void answer(true)} />
                <Button variant="ghost" label={t('Nu niet', 'Not now')} busy={busy === 'later'} disabled={busy !== null} onPress={() => void answer(false)} />
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const showFrom = (year: number): NewYearMoment => ({ phase: 'show', at: Date.now() + 400, year, offset: 0, rehearsal: true });

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: KERST.winter.ground },
  beside: { flexDirection: 'row' },
  scene: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  sky: { position: 'absolute', left: 0, right: 0 },
  hill: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 92 },
  figure: { marginBottom: 58 },
  body: { alignSelf: 'center', width: '100%', maxWidth: 460, paddingHorizontal: SPACING.xl, gap: SPACING.sm },
  title: { fontFamily: FONTS.bold, fontSize: 28, lineHeight: 34, color: COLORS.strong, textAlign: 'center' },
  line: { ...TYPE.body, color: COLORS.body, textAlign: 'center' },
  buttons: { gap: SPACING.sm, marginTop: SPACING.lg },
});
