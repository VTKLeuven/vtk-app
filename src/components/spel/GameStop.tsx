import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { addDays, brusselsInstant } from '../../brussels';
import { t } from '../../i18n';
import { shortDay } from '../../planning/grid';
import { nowInLeuven } from '../../planning/now';
import { STOP_MAX_DAYS, stopGames, stopMoment, useGamesOffUntil } from '../../spel/stop';
import { COLORS, SPACING, TYPE } from '../../theme/tokens';
import { HeadScroll } from '../HeadScroll';
import { PageHead } from '../PageHead';
import { Sheet } from '../planning/PlanningSheets';
import { Button, Card } from '../ui';
import { Wheel } from '../Wheel';

const DAYS = Array.from({ length: STOP_MAX_DAYS + 1 }, (_, day) => day);
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

/**
 * De spelletjes een tijd uitzetten (`src/spel/stop.ts`), onder Spelen en in de instellingen
 * van je profiel. Staan ze uit, dan zegt deze kaart enkel nog tot wanneer: er is geen knop
 * om dat te wijzigen.
 */
export function GameStop() {
  const until = useGamesOffUntil();
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Text style={styles.title}>{until ? t('Spelletjes staan uit', 'Games are off') : t('Even geen spelletjes', 'A break from games')}</Text>
      <Text style={styles.body}>
        {until
          ? t(`Je kan weer spelen vanaf ${stopMoment(until)}.`, `You can play again from ${stopMoment(until)}.`)
          : t('Zet ze uit tot een dag die je zelf kiest. Tot dan kan je ze niet terug aanzetten.', 'Turn them off until a day you choose. You cannot turn them back on before then.')}
      </Text>
      {until ? null : <Button label={t('Spelletjes uitzetten', 'Turn off games')} variant="ghost" onPress={() => setOpen(true)} />}
      <StopSheet open={open} onClose={() => setOpen(false)} />
    </Card>
  );
}

function StopSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  // Standaard morgen op dit uur.
  const start = () => ({ day: 1, hour: Math.floor(nowInLeuven().minutes / 60) });
  const [draft, setDraft] = useState(start);
  // De bevestiging staat in het blad zelf: een `Alert` komt in de browser achter een blad.
  const [asking, setAsking] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(start());
      setAsking(false);
    }
  }
  const now = nowInLeuven();
  const past = draft.day === 0 && draft.hour * 60 <= now.minutes;
  const until = brusselsInstant(addDays(now.date, draft.day), draft.hour * 60).getTime();
  const dayLabel = (day: number) =>
    day === 0 ? t('Vandaag', 'Today') : day === 1 ? t('Morgen', 'Tomorrow') : shortDay(addDays(now.date, day));

  if (asking) {
    return (
      <Sheet visible={open} title={t('Zeker?', 'Are you sure?')} onClose={onClose}>
        <View style={styles.sheet}>
          <Text style={styles.body}>
            {t(
              `Je kan niet spelen tot ${stopMoment(until)}. Dit kan je niet terugdraaien.`,
              `You cannot play until ${stopMoment(until)}. You cannot undo this.`,
            )}
          </Text>
          <Button
            label={t('Ja, zet ze uit', 'Yes, turn them off')}
            disabled={past}
            onPress={() => {
              onClose();
              stopGames(until);
            }}
          />
          <Button label={t('Ander moment kiezen', 'Choose another time')} variant="ghost" onPress={() => setAsking(false)} />
        </View>
      </Sheet>
    );
  }

  return (
    <Sheet visible={open} title={t('Uitzetten tot', 'Turn off until')} onClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.wheels}>
          <Wheel label={t('Dag', 'Day')} values={DAYS} value={draft.day} format={dayLabel} onChange={(day) => setDraft({ ...draft, day })} width={150} />
          <Wheel
            label={t('Uur', 'Hour')}
            values={HOURS}
            value={draft.hour}
            format={(hour) => `${String(hour).padStart(2, '0')}:00`}
            onChange={(hour) => setDraft({ ...draft, hour })}
            width={90}
          />
        </View>
        <Text style={styles.hint}>
          {t(
            'Ook de quiz, Almadle en uitdagingen zijn dan dicht, op dit toestel. Een uitdaging blijft zeven dagen open, dus speel ze eerst als je ze niet wil missen.',
            'The quiz, Almadle and challenges are closed too, on this device. A challenge stays open for seven days, so play it first if you do not want to miss it.',
          )}
        </Text>
        <Button label={past ? t('Kies een later uur', 'Choose a later time') : t('Uitzetten', 'Turn off')} disabled={past} onPress={() => setAsking(true)} />
      </View>
    </Sheet>
  );
}

/**
 * Rond elk scherm waar je speelt. Staan de spelletjes uit, dan wordt het spel niet eens
 * geladen, langs welke weg je ook komt (Home, een uitdaging, een pushbericht).
 */
export function GamesGate({ title, children }: { title: string; children: React.ReactNode }) {
  const until = useGamesOffUntil();
  if (until === null) return children;
  return (
    <HeadScroll head={<PageHead title={title} />} style={styles.root} contentContainerStyle={styles.content}>
      <GameStop />
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  sheet: { gap: SPACING.lg, paddingTop: SPACING.sm },
  wheels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.xs },
});
