import { useFestivity } from '../../blokken/feest';
import { useLocalSearchParams } from 'expo-router';
import { Maximize2 } from 'lucide-react-native';
import { memo, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';

import { STUDY_NOTE_FLOWERS, STUDY_NOTE_KINDS, STUDY_NOTE_MAX_TEXT, type AppStudyNoteKind } from '../../api/contract';
import { EMPTY, isBlank } from '../../avatar/drawing';
import { fetchStudyMemberIsland, leaveStudyNote } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { buildingName, landmarkLine, landmarkProgress } from '../../blokken/buildings';
import { skyColor, useDarkness } from '../../blokken/daylight';
import { isChristmas, themeToday } from '../../blokken/kerst';
import { lookAt } from '../../blokken/sprites';
import { HeadScroll } from '../../components/HeadScroll';
import { YellowHead } from '../../components/YellowHead';
import { VisitRuin, ruinProgress } from '../../components/studies/BlokPuin';
import { FigureTile, FLOWER_NAMES, FlowerTile, NOTE_NAMES, NOTE_TILES, NoteRow, noteFigures } from '../../components/studies/BlokBezoek';
import { TapName } from '../../components/studies/TapName';
import { DrawingBoard } from '../../components/studies/DrawingBoard';
import { Island } from '../../components/studies/BlokEiland';
import { EilandViewer } from '../../components/studies/EilandViewer';
import { LandmarkImage, ProgressBar } from '../../components/studies/blokArt';
import { Button, Card, CardList, ErrorState, Loading, SectionHeading, StaleNotice } from '../../components/ui';
import { t } from '../../i18n';
import { useApp } from '../../state/app';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { useScreenSize } from '../../layout';

/**
 * Op bezoek bij een groepsgenoot (december 2026): zijn eiland, wat er al ligt, en zelf iets
 * achterlaten. Een bloem, een tekening op een muurtje of een briefje aan de deur, één per dag.
 * De bloem kies je uit zestien, en de tekening maak je zelf op hetzelfde blad als je avatar
 * (`DrawingBoard`); enkel jij en wie ze krijgt, zien ze (december 2026).
 * Ligt er puin, dan kan je er een kar van nemen (29 december 2026, `BlokPuin.tsx`).
 * Via een groep die jullie delen, ook de praesidiumgroep; de server beslist (`lib/app-api/studyNotes.ts`).
 */
export default function BezoekScreen() {
  const params = useLocalSearchParams<{ id: string; groep?: string }>();
  const userId = params.id;
  const groupId = params.groep ?? '';
  const { width } = useScreenSize();
  const [drawingNow, setDrawingNow] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const { viewer } = useApp();
  const resource = useResource('studeren-bezoek', () => fetchStudyMemberIsland(groupId, userId), `${groupId}:${userId}`);
  const { reload } = resource;
  const island = resource.data;
  const dusk = useDarkness();
  const festivity = useFestivity();
  const name = island?.name ?? t('je groepsgenoot', 'your group member');
  // Binnen de kaart: de rand van het scherm, de kaart en haar binnenkant eraf.
  const inner = Math.min(width, 560) - SPACING.lg * 2 - SPACING.lg * 2;
  const boardWidth = Math.min(inner, 360);
  const flowerSize = Math.floor((inner - SPACING.xs * 2 * 4 - SPACING.xs * 3) / 4);

  const theme = themeToday(island?.theme);
  const islandPlots = useMemo(
    () =>
      island
        ? island.builds.map((build) => ({
            key: build.id,
            building: build.building,
            progress: build.completed ? 1 : ruinProgress(build.building, build.seconds, build.ruin),
            ruin: !build.completed,
          }))
        : [],
    [island],
  );
  const islandLook = useMemo(() => lookAt(theme, dusk), [theme, dusk]);
  const islandFigures = useMemo(
    () =>
      island
        ? noteFigures(
            island.notes,
            island.builds.map((build) => build.id),
          )
        : [],
    [island],
  );

  // Puin dat je kan helpen ruimen, of waar je al een kar van nam; een ruïne zonder helpers is van de eigenaar zelf.
  const ruins = useMemo(
    () => (island?.builds ?? []).flatMap((build) => (build.ruin && build.ruin.carts > 0 ? [{ ...build, ruin: build.ruin }] : [])),
    [island],
  );
  const pickedRuin = ruins.find((build) => build.id === picked) ?? null;
  const onTaken = (cleared: boolean) => {
    if (cleared) setPicked(null);
    void reload();
  };

  const renderIsland = (islandWidth: number, alive: boolean, onPlot?: (key: string) => void) =>
    island ? (
      <Island
        plots={islandPlots}
        landmarks={island.landmarks}
        look={islandLook}
        size={6}
        width={islandWidth}
        alive={alive}
        festivity={festivity}
        figures={islandFigures}
        onPlot={onPlot}
        label={t(`Het eiland van ${island.name}`, `${island.name}'s island`)}
      />
    ) : null;

  return (
    <HeadScroll
      head={
        <YellowHead
          title={t(`Bij ${name}`, `At ${name}'s`)}
          back
          titleContent={
            <>
              {t('Bij ', 'At ')}
              <TapName name={name} fullName={island?.fullName} onHead />
              {t('', "'s")}
            </>
          }
        />
      }
      style={styles.root}
      contentContainerStyle={styles.content}
      scrollEnabled={!drawingNow}
      refreshControl={<RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      {!island ? (
        resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <Loading label={t('Eiland ophalen', 'Loading island')} />
        )
      ) : (
        <>
          {/* Een tik opent het eiland over het hele scherm, om in te zoomen en rond te kijken, zoals op Mijn Leuven. */}
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('Opent het eiland over het hele scherm', 'Opens the island full screen')}
            onPress={() => setZoomed(true)}
            style={[styles.island, { backgroundColor: skyColor(!IS_DARK && isChristmas() ? PIXEL.tiles.sky : COLORS.paper2, COLORS.band, dusk) }]}
          >
            {renderIsland(Math.min(width - SPACING.lg * 2 - SPACING.md * 2, 520), !zoomed)}
            <View style={styles.zoomBadge} pointerEvents="none">
              <Maximize2 color={COLORS.strong} size={16} />
            </View>
          </Pressable>
          {island.builds.length === 0 ? (
            <Text style={styles.hint}>{t(`${island.name} bouwde nog niets.`, `${island.name} has not built anything yet.`)}</Text>
          ) : null}

          {ruins
            .filter((build) => build.ruin.canHelp)
            .slice(0, 3)
            .map((build) => (
              <Card key={build.id}>
                <VisitRuin groupId={groupId} userId={userId} build={build} you={viewer?.id} onTaken={onTaken} />
              </Card>
            ))}

          {/* Het grote bouwwerk waar die persoon nu naartoe studeert, en hoever het staat. */}
          {(() => {
            const landmark = island.landmark ? island.landmarks.find((entry) => entry.key === island.landmark) : null;
            if (!landmark) return null;
            return (
              <Card style={styles.landmark}>
                <LandmarkImage landmark={landmark} look={{ theme: themeToday(island.theme), night: false }} width={84} crane />
                <View style={styles.landmarkText}>
                  <Text style={styles.hint}>{t(`${island.name} bouwt aan`, `${island.name} is building`)}</Text>
                  <Text style={styles.title}>{buildingName(landmark.key)}</Text>
                  <Text style={styles.body}>{landmarkLine(landmark)}</Text>
                  <ProgressBar share={landmarkProgress(landmark)} />
                </View>
              </Card>
            );
          })()}

          <Card>
            <View style={styles.form}>
              <Text style={styles.title}>{t('Laat iets achter', 'Leave something')}</Text>
              {island.leftToday ? (
                <Text style={styles.body}>
                  {t(`Je liet vandaag al iets achter bij ${island.name}. Morgen kan het weer.`, `You already left something for ${island.name} today. Try again tomorrow.`)}
                </Text>
              ) : (
                <LeaveForm
                  groupId={groupId}
                  userId={userId}
                  name={island.name}
                  boardWidth={boardWidth}
                  flowerSize={flowerSize}
                  onDrawingActive={setDrawingNow}
                  onLeft={reload}
                />
              )}
            </View>
          </Card>

          {island.notes.length > 0 ? (
            <>
              <SectionHeading>{t('Wat er al ligt', 'Already here')}</SectionHeading>
              <CardList>
                {island.notes.map((note) => {
                  const built = island.builds.find((build) => build.id === note.buildId);
                  return <NoteRow key={note.id} note={note} building={built ? buildingName(built.building) : null} />;
                })}
              </CardList>
            </>
          ) : null}
        </>
      )}
      {zoomed && island ? (
        <EilandViewer
          title={t(`Bij ${island.name}`, `At ${island.name}'s`)}
          dusk={dusk}
          island={(islandWidth) => renderIsland(islandWidth, true, setPicked)}
          tappable={ruins.length > 0}
          footer={
            pickedRuin ? (
              <Card>
                <VisitRuin
                  groupId={groupId}
                  userId={userId}
                  build={pickedRuin}
                  you={viewer?.id}
                  onTaken={onTaken}
                  onClose={() => setPicked(null)}
                />
              </Card>
            ) : null
          }
          onClose={() => {
            setZoomed(false);
            setPicked(null);
          }}
        />
      ) : null}
    </HeadScroll>
  );
}

/**
 * Het formulier om iets achter te laten heeft zijn eigen state, zodat typen en tekenen
 * het geanimeerde eiland erboven niet bij elke toets of pixel opnieuw tekenen.
 */
const LeaveForm = memo(function LeaveForm({
  groupId,
  userId,
  name,
  boardWidth,
  flowerSize,
  onDrawingActive,
  onLeft,
}: {
  groupId: string;
  userId: string;
  name: string;
  boardWidth: number;
  flowerSize: number;
  onDrawingActive: (active: boolean) => void;
  onLeft: () => Promise<void> | void;
}) {
  const [kind, setKind] = useState<AppStudyNoteKind>('briefje');
  const [text, setText] = useState('');
  const [flower, setFlower] = useState(0);
  const [drawing, setDrawing] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  const leave = () => {
    if (kind === 'briefje' && !text.trim()) {
      Alert.alert(t('Nog leeg', 'Still empty'), t('Schrijf eerst iets op je briefje.', 'Write something on your note first.'));
      return;
    }
    if (kind === 'tekening' && isBlank(drawing)) {
      Alert.alert(t('Nog leeg', 'Still empty'), t('Teken eerst iets op het muurtje.', 'Draw something on the wall first.'));
      return;
    }
    setBusy(true);
    leaveStudyNote(
      groupId,
      userId,
      kind === 'briefje' ? { kind, text: text.trim() } : kind === 'tekening' ? { kind, drawing } : { kind, flower },
    )
      .then(() => {
        setText('');
        setDrawing(EMPTY);
        return onLeft();
      })
      .catch((error: unknown) => {
        const code = error instanceof Error ? error.message : '';
        Alert.alert(
          t('Dat lukte niet', 'That did not work'),
          code.includes('ALREADY_TODAY')
            ? t(`Je liet vandaag al iets achter bij ${name}. Morgen kan het weer.`, `You already left something for ${name} today. Try again tomorrow.`)
            : messageFor(error instanceof Error ? error : null),
        );
      })
      .finally(() => setBusy(false));
  };

  return (
    <>
      <Text style={styles.body}>
        {t(
          `Eén ding per dag. ${name} ziet het de volgende keer op Mijn Leuven.`,
          `One thing a day. ${name} sees it next time on My Leuven.`,
        )}
      </Text>
      <View style={styles.options}>
        {STUDY_NOTE_KINDS.map((option) => (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected: kind === option }}
            onPress={() => setKind(option)}
            style={({ pressed }) => [
              styles.option,
              { backgroundColor: NOTE_TILES[option] },
              kind === option && styles.optionOn,
              pressed && styles.pressed,
            ]}
          >
            <FigureTile figure={option} tile={NOTE_TILES[option]} size={44} />
            <Text style={styles.optionText}>{NOTE_NAMES[option]}</Text>
          </Pressable>
        ))}
      </View>
      {kind === 'briefje' ? (
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('Succes morgen!', 'Good luck tomorrow!')}
          placeholderTextColor={COLORS.muted}
          maxLength={STUDY_NOTE_MAX_TEXT}
          accessibilityLabel={t('Je briefje', 'Your note')}
          returnKeyType="done"
          style={styles.input}
        />
      ) : kind === 'bloem' ? (
        <>
          <View style={styles.flowers}>
            {Array.from({ length: STUDY_NOTE_FLOWERS }, (_, index) => (
              <Pressable
                key={index}
                accessibilityRole="button"
                accessibilityLabel={FLOWER_NAMES[index]}
                accessibilityState={{ selected: flower === index }}
                onPress={() => setFlower(index)}
                style={({ pressed }) => [styles.flower, flower === index && styles.flowerOn, pressed && styles.pressed]}
              >
                <FlowerTile flower={index} size={flowerSize} />
              </Pressable>
            ))}
          </View>
          <Text style={styles.hint}>
            {t(
              `${FLOWER_NAMES[flower]}. Ze staat drie dagen bij het nieuwste gebouw.`,
              `${FLOWER_NAMES[flower]}. It stays by the newest building for three days.`,
            )}
          </Text>
        </>
      ) : (
        <>
          <DrawingBoard value={drawing} onChange={setDrawing} width={boardWidth} onActive={onDrawingActive} bare />
          <Text style={styles.hint}>
            {t(
              `Het muurtje met je tekening staat een week bij het nieuwste gebouw. Iedereen die bij ${name} op bezoek komt, ziet wat erop staat.`,
              `The little wall with your drawing stays by the newest building for a week. Everyone who visits ${name} can see what is on it.`,
            )}
          </Text>
        </>
      )}
      <Button
        label={
          kind === 'bloem'
            ? t('Bloem neerzetten', 'Leave a flower')
            : kind === 'tekening'
              ? t('Tekening achterlaten', 'Leave the drawing')
              : t('Briefje ophangen', 'Leave the note')
        }
        busy={busy}
        onPress={leave}
      />
    </>
  );
});

const styles = StyleSheet.create({
  landmark: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  landmarkText: { flex: 1, gap: 4 },
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  island: { alignItems: 'center', padding: SPACING.md, borderRadius: 26, backgroundColor: COLORS.paper2 },
  zoomBadge: {
    position: 'absolute',
    top: SPACING.sm,
    right: SPACING.sm,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  form: { gap: SPACING.md },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  options: { flexDirection: 'row', gap: SPACING.sm },
  option: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: SPACING.sm,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionOn: { borderColor: COLORS.onYellow },
  flowers: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
  flower: { padding: SPACING.xs - 2, borderRadius: 16, borderWidth: 2, borderColor: 'transparent' },
  flowerOn: { borderColor: COLORS.strong },
  optionText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.onYellow },
  input: {
    ...TYPE.body,
    color: COLORS.ink,
    backgroundColor: COLORS.paper2,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
  },
  pressed: { opacity: 0.6 },
});
