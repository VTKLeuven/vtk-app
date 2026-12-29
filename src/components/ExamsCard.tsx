import { useFocusEffect } from 'expo-router';
import { PencilLine } from 'lucide-react-native';
import { Fragment, useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { AppStudyExamWish, AppStudyExamsSoon } from '../api/contract';
import { fetchStudyExamsSoon } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { asMember, examWhen, firstName, shortTime } from '../exams';
import { t } from '../i18n';
import { useApp } from '../state/app';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';
import { Clover } from './Clover';
import { ExamRecallCard } from './ExamRecallCard';
import { CARD_SHADOW } from './HomeSection';
import { TapName } from './studies/TapName';
import { MemberAvatar } from './studies/blokArt';
import { WishButtons, Wished } from './studies/BlokExamens';
import { isFreshWrapped, WrappedCard } from './studies/BlokWrapped';

/** Zoveel groepsgenoten staan er op Home; de rest staat in de groep. Het praesidium telt er tachtig. */
const MAX_OTHERS = 3;

/**
 * "Examens in je groepen" onder Voor jou op Home (december 2026): wie van je groepen
 * vandaag of morgen examen heeft, met "Wens Marie succes" en het klavertje en een eigen berichtje, en
 * wie jou succes wenste voor je eigen examen van vandaag of morgen. Enkel vandaag en
 * morgen: alle examens staan in de examenkalender van de groep. Zonder iets daarvan
 * staat er niets.
 *
 * Na je laatste examen staat hier je Blok Wrapped (28 december 2026), tot je de laatste kaart zag en
 * hoogstens een week. Daarna vind je ze op Mijn Leuven.
 */
export function ExamsCard() {
  const { locale, viewer } = useApp();
  const resource = useResource<AppStudyExamsSoon>('studeren-examens', () => fetchStudyExamsSoon(locale), locale, Boolean(viewer));
  // Zolang ze open staat, mag de kaart eronder niet verdwijnen.
  const [viewing, setViewing] = useState(false);
  const { reload } = resource;
  const [wished, setWished] = useState<Set<string>>(new Set());
  useFocusEffect(
    useCallback(() => {
      if (viewer) void reload();
    }, [reload, viewer]),
  );
  const data = resource.data;
  if (!viewer || !data) return null;
  // Je eigen examen dat net voorbij is, boven die van je groepen (`ExamRecallCard.tsx`).
  const recall = data.recall?.length ? <ExamRecallCard exams={data.recall} /> : null;

  const others = data.others.map((exam) => (wished.has(exam.id) ? { ...exam, wished: true } : exam));
  const shown = others.slice(0, MAX_OTHERS);
  const mine = data.mine.filter((exam) => exam.from.length > 0);
  const wrapped = data.wrapped && (viewing || isFreshWrapped(data.wrapped)) ? <WrappedCard ready={data.wrapped} onOpen={setViewing} /> : null;
  const groups = shown.length > 0 || mine.length > 0;
  if (!recall && !wrapped && !groups) return null;

  const card = groups ? (
    <View style={styles.card}>
      <View style={styles.head}>
        <PencilLine color={COLORS.strong} size={18} />
        <Text style={styles.title}>{t('Examens in je groepen', 'Exams in your groups')}</Text>
      </View>

      {mine.map((exam) => {
        return (
          <View key={exam.id} style={styles.block}>
            <View style={styles.nameRow}>
              <Text style={styles.nameFlex}>
                {exam.from.length === 1 ? (
                  <>
                    <TapName name={exam.from[0].name} fullName={exam.from[0].fullName} />
                    {t(' wenst je succes', ' wishes you luck')}
                  </>
                ) : (
                  t(`${exam.from.length} mensen wensen je succes`, `${exam.from.length} people wish you luck`)
                )}
              </Text>
              <Clover size={18} />
            </View>
            <Text style={styles.detail}>
              {`${exam.subject}, ${examWhen(exam, data.today)}.`}
              {exam.from.length > 1 ? <JoinedNames wishes={exam.from} /> : null}
            </Text>
            {exam.from
              .filter((wish) => wish.message)
              .map((wish) => (
                <Text key={wish.userId} style={styles.quote}>
                  <TapName name={wish.name} fullName={wish.fullName} />
                  {`: ${wish.message}`}
                </Text>
              ))}
          </View>
        );
      })}

      {shown.map((exam, index) => {
        const name = firstName(exam.person.name);
        return (
          <View key={exam.id} style={[styles.block, (index > 0 || mine.length > 0) && styles.divided]}>
            <View style={styles.person}>
              <MemberAvatar member={asMember(exam.person)} size={44} ring={false} />
              <View style={styles.personText}>
                <Text style={styles.name}>
                  <TapName name={name} fullName={exam.person.name} />
                  {exam.date === data.today ? t(' heeft vandaag examen', ' has an exam today') : t(' heeft morgen examen', ' has an exam tomorrow')}
                </Text>
                <Text style={styles.detail} numberOfLines={2}>
                  {`${exam.time ? t(`${exam.subject} om ${shortTime(exam.time)}`, `${exam.subject} at ${shortTime(exam.time)}`) : exam.subject}, ${exam.groupName}`}
                </Text>
              </View>
            </View>
            {exam.wished ? (
              <Wished name={name} />
            ) : (
              <WishButtons
                exam={exam}
                name={name}
                today={data.today}
                onWished={(id) => setWished((previous) => new Set(previous).add(id))}
              />
            )}
          </View>
        );
      })}
      {others.length > shown.length ? (
        <Text style={styles.detail}>
          {t(
            `En nog ${others.length - shown.length}; alle examens staan in de examenkalender van je groep.`,
            `And ${others.length - shown.length} more; all exams are in your group's exam calendar.`,
          )}
        </Text>
      ) : null}
    </View>
  ) : null;
  // Elk op een vaste plaats: valt er een weg, dan blijft een open Wrapped staan.
  return (
    <View style={styles.stack}>
      {recall}
      {wrapped}
      {card}
    </View>
  );
}

/** " Daan, Noor en Lotte." achter het examen, elke naam aan te tikken. */
function JoinedNames({ wishes }: { wishes: AppStudyExamWish[] }) {
  return (
    <>
      {wishes.map((wish, index) => (
        <Fragment key={wish.userId}>
          {index === 0 ? ' ' : index === wishes.length - 1 ? t(' en ', ' and ') : ', '}
          <TapName name={wish.name} fullName={wish.fullName} />
        </Fragment>
      ))}
      .
    </>
  );
}

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.lg,
    gap: SPACING.md,
    ...CARD_SHADOW,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  title: { ...TYPE.cardTitle, color: COLORS.ink, flex: 1 },
  block: { gap: SPACING.sm },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line, paddingTop: SPACING.md },
  person: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  personText: { flex: 1, minWidth: 0 },
  name: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nameFlex: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink, flexShrink: 1 },
  detail: { ...TYPE.small, color: COLORS.muted },
  quote: {
    ...TYPE.small,
    color: COLORS.body,
    backgroundColor: COLORS.paper,
    borderRadius: 12,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    overflow: 'hidden',
  },
});
