import { Image } from 'expo-image';
import { Check, ChevronRight } from 'lucide-react-native';
import { Fragment, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { AppPlanningExam } from '../api/contract';
import { addDays, daysBetween, dayNumber, mondayOf, shortDay } from '../planning/grid';
import { COLORS, FONTS, HEAD, RADIUS, SPACING } from '../theme/tokens';
import { IS_EN, t } from '../i18n';
import { getPref, setPref } from '../storage';
import { useHeadFrame, useScreenSize } from '../layout';
import { BAL_MIDDEN, Draad, KaartjeGrond, Kerstbal, Slinger, SlingerRij, TOUW, useWieg } from './Kerst';
import { HERO_SIDE } from './WeekHero';

/**
 * De examenlijn in de gele kop van Home (voorstel D uit
 * https://claude.ai/artifact/XfeHPrGnrnwffTkWG4wf5V, december 2026). Sinds
 * 18 december 2026 is ze één rechte lijn waar je opzij door veegt (voorstel F
 * uit https://claude.ai/artifact/46px3yos5QPiS29cTvPVwP): de S-bocht las op de
 * tweede regel van rechts naar links en kapte de namen af. De titel is "Je
 * examens", zonder regel eronder, en de eindhalte heet "Lesvrije week!!!".
 *
 * Tussen half december en eind januari (en in juni en augustus) zijn er geen
 * evenementen van VTK, en stond de strook van de week er leeg. Dan staan je
 * examens er als haltes op een lijn: wat gedaan is, is ingekleurd, "JIJ" staat
 * waar je nu bent, de volgende is groter, en de laatste halte is VTK, dat terug
 * is. Daaronder het volgende examen als kaart. De examens komen uit je
 * blokkalender (Kalender › Planning › Blok); wie er nog geen invulde, krijgt
 * in de blok een knop naar daar.
 */

/** Zoveel dagen vooruit telt een examen nog mee voor deze blok. */
const AHEAD = 60;
/** Zo lang blijft een gedaan examen op de lijn staan. */
const BEHIND = 35;
/** Zo lang na je laatste examen staat de lijn er nog, helemaal ingekleurd. */
const AFTER = 10;

/**
 * Wanneer er geblokt wordt, ook voor wie nog niets invulde: dan vraagt de kop
 * om je examens. Ruim genomen, want de data verschillen per richting: half
 * december tot begin februari, half mei tot half juli, en de tweede zit.
 */
const PERIODS: [string, string][] = [
  ['12-15', '02-07'],
  ['05-20', '07-10'],
  ['08-10', '09-15'],
];

function inExamPeriod(today: string): boolean {
  return examPeriodOf(today) !== null;
}

/** De examenperiode waarin `today` valt, als de dag waarop ze begon ("2026-12-15"), of `null`. */
function examPeriodOf(today: string): string | null {
  const md = today.slice(5);
  const year = Number(today.slice(0, 4));
  for (const [from, to] of PERIODS) {
    if (from <= to ? md >= from && md <= to : md >= from || md <= to) {
      // Een periode over nieuwjaar begon het jaar ervoor.
      return `${from > to && md <= to ? year - 1 : year}-${from}`;
    }
  }
  return null;
}

const DECLINED_KEY = 'examLine.declined';

/**
 * Of je bij de vraag om je examens "Nee bedankt" tikte, deze examenperiode. De
 * keuze staat op het toestel, met de periode erbij: de volgende blok vragen we het
 * opnieuw. Vul je toch examens in, dan staat de lijn er gewoon.
 */
export function useExamPromptDeclined(today: string): [boolean, () => void] {
  const period = examPeriodOf(today);
  const [stored, setStored] = useState(() => getPref(DECLINED_KEY));
  const decline = () => {
    if (!period) return;
    setPref(DECLINED_KEY, period);
    setStored(period);
  };
  return [period !== null && stored === period, decline];
}

export type ExamLineData =
  | { kind: 'empty' }
  | {
      kind: 'line';
      today: string;
      exams: AppPlanningExam[];
      /** Zoveel examens zijn voorbij (een examen van vandaag nog niet). */
      done: number;
      /** De eerste dag dat VTK weer iets doet, of `null`. */
      back: string | null;
    };

/**
 * Wat de kop toont wanneer er deze week niets van VTK is, of `null` wanneer
 * het geen examentijd is (dan blijft de lege week staan).
 *
 * `eventDays` zijn de dagen met een evenement in de komende twee maanden: de
 * eerste na je laatste examen is de eindhalte.
 */
export function examLineOf(
  exams: AppPlanningExam[] | undefined,
  today: string,
  eventDays: string[],
  /** "Nee bedankt" getikt: dan geen vraag om je examens, maar de week van het volgende evenement. */
  declined = false,
): ExamLineData | null {
  const sorted = [...(exams ?? [])]
    .filter((exam) => exam.date >= addDays(today, -BEHIND) && exam.date <= addDays(today, AHEAD))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
  const done = sorted.filter((exam) => exam.date < today).length;
  const last = sorted.at(-1);
  const current = last !== undefined && (done < sorted.length || daysBetween(last.date, today) <= AFTER);
  if (!current) return !declined && inExamPeriod(today) && sorted.length === 0 ? { kind: 'empty' } : null;
  const back = [...eventDays].sort().find((day) => day > last.date) ?? null;
  return { kind: 'line', today, exams: sorted, done, back };
}

const WEEKDAYS_LONG = IS_EN
  ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  : ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const MONTHS_LONG = IS_EN
  ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  : ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

function weekdayLong(date: string): string {
  return WEEKDAYS_LONG[daysBetween(mondayOf(date), date)];
}

/** "Maandag 18 januari". */
function longDay(date: string): string {
  const label = `${weekdayLong(date)} ${dayNumber(date)} ${MONTHS_LONG[Number(date.slice(5, 7)) - 1]}`;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function distance(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return t('vandaag', 'today');
  if (days === 1) return t('morgen', 'tomorrow');
  return t(`over ${days} dagen`, `in ${days} days`);
}

/* De maten van de lijn, zoals in voorstel F. */
/** Waar de lijn begint, vanaf de rand van het scherm: daar staat JIJ vandaag. */
const START = HERO_SIDE + 24;
/** De eerste halte staat zo ver na het begin, de volgende telkens `STEP` verder. */
const FIRST = 80;
const STEP = 104;
const LINE_Y = 26;
const STROKE = 10;
const LABEL_TOP = 48;
const LABEL_WIDTH = 96;
const HEIGHT = 104;
/** Met kerst: het midden van de ballen, en waar de namen eronder beginnen. */
const KERST_Y = TOUW - 2 + BAL_MIDDEN;
const KERST_LABEL_TOP = KERST_Y + 25;
const KERST_HEIGHT = KERST_LABEL_TOP + (HEIGHT - LABEL_TOP);

export function ExamLine({
  data,
  kerst = false,
  onOpenBlok,
  onDecline,
}: {
  data: ExamLineData;
  /** In de kerstperiode hangen je examens als ballen aan een slinger (`src/kerst.ts`). */
  kerst?: boolean;
  /** Kalender › Planning › Blok, waar je examens invult. */
  onOpenBlok: () => void;
  /** "Nee bedankt": niet meer vragen, en de week van het volgende evenement tonen. */
  onDecline: () => void;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const { width } = useScreenSize();
  const frame = useHeadFrame();
  const sway = useWieg(3200, kerst);
  const cardSway = useWieg(5000, kerst);
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${kerst ? cardSway.get() * 0.55 : 0}deg` }] }));

  if (data.kind === 'empty') {
    return (
      <View style={styles.wrap}>
        <Text accessibilityRole="header" style={styles.title}>
          {t('Je examens', 'Your exams')}
        </Text>
        {kerst ? <SlingerRij width={width - (frame ? 2 * frame.marginHorizontal : 0)} side={HERO_SIDE} /> : null}
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            {t(
              'Zet je examens in je blokkalender, dan staan ze hier als lijn tot de lesvrije week.',
              'Add your exams to your exam calendar and they show up here as a line until your week off.',
            )}
          </Text>
          <View style={styles.emptyActions}>
            <Pressable
              accessibilityRole="button"
              onPress={onOpenBlok}
              style={({ pressed }) => [styles.emptyButton, pressed && styles.pressed]}
            >
              <Text style={styles.emptyButtonText}>{t('Examens invullen', 'Add exams')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityHint={t('Toont de volgende evenementen van VTK', 'Shows the next VTK events')}
              onPress={onDecline}
              style={({ pressed }) => [styles.declineButton, pressed && styles.pressed]}
            >
              <Text style={styles.declineText}>{t('Nee bedankt', 'No thanks')}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  const { exams, done, today, back } = data;
  const next = exams[done] ?? null;
  const x = (i: number) => START + FIRST + i * STEP;
  const endIndex = exams.length;
  // JIJ staat vandaag aan het begin, en na een examen tussen het laatste gedane en het volgende.
  const you = done === 0 ? START : (x(done - 1) + x(done)) / 2;
  const contentWidth = x(endIndex) + LABEL_WIDTH / 2 + HERO_SIDE;
  const end = back ?? addDays(exams[exams.length - 1].date, 1);
  const endLabel = t('Lesvrije week!!!', 'Week off!!!');

  const a11y = [
    exams
      .map((exam, i) =>
        i < done
          ? t(`${exam.subjectLabel}, gedaan`, `${exam.subjectLabel}, done`)
          : `${exam.subjectLabel}, ${shortDay(exam.date)}`,
      )
      .join('; '),
    `${endLabel} ${shortDay(end)}`,
  ].join('. ');

  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('Je examens', 'Your exams')}
      </Text>

      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroller}
        onContentSizeChange={() => scroll.current?.scrollTo({ x: Math.max(0, you - START), animated: false })}
      >
        <View style={{ width: contentWidth, height: kerst ? KERST_HEIGHT : HEIGHT }} accessible accessibilityLabel={a11y}>
          {kerst ? (
            <>
              <Slinger width={Math.max(contentWidth, width)} anchors={[...new Set([START, ...exams.map((_, i) => x(i)), x(endIndex), you])].sort((a, b) => a - b)} />
              <Draad x={you} length={KERST_Y - TOUW - 10} />
              <Draad x={x(endIndex)} length={KERST_Y - TOUW - 10} />
            </>
          ) : (
            <View style={[styles.track, { left: START, width: x(endIndex) - START }]} />
          )}
          {!kerst && you > START ? <View style={[styles.track, styles.trackDone, { left: START, width: you - START }]} /> : null}

          {exams.map((exam, i) => {
            const isDone = i < done;
            const isNext = i === done;
            return (
              <Fragment key={exam.id}>
                {kerst ? (
                  <Kerstbal x={x(i)} sway={sway} index={i} big={isNext} done={isDone} />
                ) : isDone ? (
                  <View style={[styles.doneStop, { left: x(i) - 10 }]}>
                    <Check color={HEAD.onSelectedAccent} size={12} strokeWidth={3.5} />
                  </View>
                ) : isNext ? (
                  <View style={[styles.nextStop, { left: x(i) - 15 }]}>
                    <View style={styles.nextDot} />
                  </View>
                ) : (
                  <View style={[styles.stop, { left: x(i) - 10 }]} />
                )}
                <View style={[styles.label, kerst && styles.labelKerst, { left: x(i) - LABEL_WIDTH / 2 }, isDone && styles.labelDone]}>
                  <Text style={[styles.labelName, isNext && styles.labelNameNext]} numberOfLines={2}>
                    {exam.subjectLabel}
                  </Text>
                  <Text style={[styles.labelDay, isNext && styles.labelDayNext]} numberOfLines={1}>
                    {shortDay(exam.date)}
                  </Text>
                </View>
              </Fragment>
            );
          })}

          <View style={[styles.endStop, kerst && styles.endStopKerst, { left: x(endIndex) - 19 }]}>
            <Image
              source={require('../../assets/vtk-logo.png')}
              style={styles.endLogo}
              contentFit="contain"
              tintColor={COLORS.strong}
            />
          </View>
          <View style={[styles.label, kerst && styles.labelKerst, { left: x(endIndex) - LABEL_WIDTH / 2 }]}>
            <Text style={styles.labelName} numberOfLines={2}>
              {endLabel}
            </Text>
            <Text style={styles.labelDay} numberOfLines={1}>
              {shortDay(end)}
            </Text>
          </View>

          <View style={[styles.you, kerst && styles.youKerst, { left: you - 21 }]}>
            <Text style={styles.youText}>{t('JIJ', 'YOU')}</Text>
          </View>
          {done === 0 ? (
            <View style={[styles.todayLabel, kerst && styles.labelKerst, { left: START - 32 }]}>
              <Text style={styles.labelName}>{t('Vandaag', 'Today')}</Text>
              <Text style={styles.labelDay}>{shortDay(today)}</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {next ? (
        <Animated.View style={[styles.cardTurn, cardStyle]}>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('Opent je blokkalender', 'Opens your exam calendar')}
            onPress={onOpenBlok}
            style={({ pressed }) => [styles.card, kerst && styles.cardKerst, pressed && styles.cardPressed]}
          >
            {kerst ? <KaartjeGrond /> : null}
            <View style={styles.cardText}>
              <Text style={styles.cardWhen}>
                {`${longDay(next.date)} · ${distance(next.date, today)}`}
              </Text>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {next.subjectLabel}
              </Text>
              <Text style={styles.cardMeta}>
                {next.time ? t(`Om ${next.time}`, `At ${next.time}`) : t('Nog geen uur ingevuld', 'No time set yet')}
              </Text>
            </View>
            <View style={styles.cardButton}>
              <ChevronRight color={COLORS.onYellow} size={20} />
            </View>
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACING.lg },
  title: { fontFamily: FONTS.bold, fontSize: 34, lineHeight: 38, letterSpacing: -1.3, color: HEAD.title },
  pressed: { opacity: 0.7 },

  // De lijn loopt tot aan de randen van het scherm, zodat je ziet dat er meer is.
  scroller: { marginHorizontal: -HERO_SIDE },
  track: {
    position: 'absolute',
    top: LINE_Y - STROKE / 2,
    height: STROKE,
    borderRadius: STROKE / 2,
    backgroundColor: HEAD.line,
  },
  trackDone: { backgroundColor: HEAD.selected },

  stop: {
    position: 'absolute',
    top: LINE_Y - 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: HEAD.selected,
    backgroundColor: HEAD.raised,
  },
  doneStop: {
    position: 'absolute',
    top: LINE_Y - 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: HEAD.selected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextStop: {
    position: 'absolute',
    top: LINE_Y - 15,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 4,
    borderColor: HEAD.selected,
    backgroundColor: HEAD.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: HEAD.selected },
  endStop: {
    position: 'absolute',
    top: LINE_Y - 15,
    width: 38,
    height: 30,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: HEAD.selected,
    backgroundColor: HEAD.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  endLogo: { width: 24, height: 14 },
  you: {
    position: 'absolute',
    top: LINE_Y - 14,
    width: 42,
    height: 28,
    borderRadius: 14,
    backgroundColor: HEAD.selected,
    alignItems: 'center',
    justifyContent: 'center',
    // Een rand in de kleur van de kop, zodat JIJ los van de lijn staat.
    borderWidth: 3,
    borderColor: HEAD.bg,
  },
  youText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.8, color: HEAD.onSelectedAccent },

  label: { position: 'absolute', top: LABEL_TOP, width: LABEL_WIDTH, alignItems: 'center' },
  todayLabel: { position: 'absolute', top: LABEL_TOP, width: 64, alignItems: 'center' },
  labelKerst: { top: KERST_LABEL_TOP },
  endStopKerst: { top: KERST_Y - 15 },
  youKerst: { top: KERST_Y - 14 },
  labelName: { fontFamily: FONTS.bold, fontSize: 12, lineHeight: 15, color: HEAD.ink, textAlign: 'center' },
  labelNameNext: { fontSize: 13 },
  labelDay: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16, marginTop: 2, color: HEAD.ink },
  labelDayNext: { fontFamily: FONTS.bold },
  labelDone: { opacity: 0.55 },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
  },
  cardPressed: { opacity: 0.92 },
  // Het kaartje tekent zijn eigen vlak (`KaartjeGrond`), en draait rond het gaatje links.
  cardKerst: { backgroundColor: 'transparent', paddingLeft: 32 },
  cardTurn: { transformOrigin: 'left center' },
  cardText: { flex: 1, gap: 2 },
  cardWhen: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.strong },
  cardTitle: { fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.ink },
  cardMeta: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted },
  cardButton: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },

  empty: {
    gap: SPACING.md,
    padding: SPACING.lg,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: HEAD.line,
  },
  emptyText: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20, color: HEAD.ink },
  emptyActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  emptyButton: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    backgroundColor: HEAD.button,
    justifyContent: 'center',
  },
  emptyButtonText: { fontFamily: FONTS.bold, fontSize: 15, color: HEAD.onButton },
  // Een gewone tekstknop naast de navy knop, even hoog, zodat ze even makkelijk te raken is.
  declineButton: { height: 44, paddingHorizontal: 14, justifyContent: 'center' },
  declineText: { fontFamily: FONTS.semibold, fontSize: 15, color: HEAD.ink },
});
