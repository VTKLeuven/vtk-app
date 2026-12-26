import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import type { AppBoardRow, AppEveryoneBoard } from '../../api/contract';
import { fetchEveryoneBoard, setEveryoneHidden } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { t } from '../../i18n';
import { useApp } from '../../state/app';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { Segments } from '../studies/blokArt';
import { InlineError } from '../ui';
import { Board } from './SpelCards';

/**
 * De ranglijst van een spel, met twee tabbladen (26 december 2026, intake #58 en #69): je
 * vrienden en je blokgroepen, zoals altijd en standaard open, en iedereen: de beste dertig van
 * alle leden. Je staat daar standaard bij; onderaan zet je dat uit, voor elk spel tegelijk.
 *
 * Het algemene klassement wordt pas opgehaald als je het opent.
 */
export function Leaderboard({
  board,
  rows,
  format,
  empty,
}: {
  board: AppEveryoneBoard['board'];
  /** Jij, je vrienden en je blokgroepen. */
  rows: AppBoardRow[];
  format: (row: AppBoardRow) => string;
  empty: string;
}) {
  const [tab, setTab] = useState<'friends' | 'everyone'>('friends');
  return (
    <View style={styles.root}>
      <Segments
        value={tab}
        options={[
          { value: 'friends', label: t('Vrienden en groepen', 'Friends and groups') },
          { value: 'everyone', label: t('Iedereen', 'Everyone') },
        ]}
        onChange={setTab}
      />
      {tab === 'friends' ? <Board rows={rows} format={format} empty={empty} /> : <Everyone board={board} format={format} />}
    </View>
  );
}

function Everyone({ board, format }: { board: AppEveryoneBoard['board']; format: (row: AppBoardRow) => string }) {
  const { viewer } = useApp();
  const resource = useResource(`spel-iedereen:${board}`, () => fetchEveryoneBoard(board), `${board}:${viewer?.id ?? ''}`, Boolean(viewer));
  // Wat je net koos, tot de lijst opnieuw opgehaald is.
  const [choice, setChoice] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const data = resource.data;
  if (!data) {
    return resource.error ? (
      <InlineError>{messageFor(resource.error)}</InlineError>
    ) : (
      <Text style={styles.hint}>{t('Klassement ophalen...', 'Loading leaderboard...')}</Text>
    );
  }
  const shown = !(choice ?? data.hidden);

  const show = async (next: boolean) => {
    setChoice(!next);
    setError(null);
    try {
      await setEveryoneHidden(!next);
      await resource.reload();
    } catch (caught) {
      setError(messageFor(caught instanceof Error ? caught : null));
    } finally {
      setChoice(null);
    }
  };

  return (
    <View style={styles.root}>
      {resource.stale ? <InlineError>{t('Dit klassement kon niet vernieuwd worden.', 'This leaderboard could not be refreshed.')}</InlineError> : null}
      <Board rows={data.rows} format={format} empty={t('Nog niemand speelde.', 'Nobody played yet.')} />
      {data.mine ? (
        <>
          <View style={styles.gap} />
          <Board rows={[data.mine.row]} from={data.mine.rank} format={format} empty="" />
        </>
      ) : null}
      {data.players > data.rows.length ? (
        <Text style={styles.hint}>{t(`${data.players} spelers in totaal`, `${data.players} players in total`)}</Text>
      ) : null}
      <View style={styles.setting}>
        <View style={styles.flex}>
          <Text style={styles.settingTitle}>{t('Mij hier tonen', 'Show me here')}</Text>
          <Text style={styles.hint}>
            {t(
              'Met je voornaam en de eerste letter van je achternaam. Geldt voor elk spel; je vrienden zien je altijd.',
              'With your first name and the first letter of your last name. Applies to every game; your friends always see you.',
            )}
          </Text>
        </View>
        <Switch
          value={shown}
          disabled={choice !== null}
          onValueChange={(next) => void show(next)}
          trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
          thumbColor={COLORS.plate}
          accessibilityLabel={t('Mij tonen in het algemene klassement', 'Show me in the general leaderboard')}
        />
      </View>
      {error ? <InlineError>{error}</InlineError> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.sm },
  flex: { flex: 1, minWidth: 0 },
  gap: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.line, marginHorizontal: SPACING.sm },
  hint: { ...TYPE.small, color: COLORS.muted },
  setting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginTop: SPACING.xs,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  settingTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
});
