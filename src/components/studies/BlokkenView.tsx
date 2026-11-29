import { useFocusEffect } from 'expo-router';

import { Check, ChevronDown, ChevronRight, Pause, Pencil, Play, Plus, Settings2, Square, Trash2, Users } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';

import type { AppStudyGroup, AppStudyMemberState, AppStudyOverview } from '../../api/contract';
import {
  fetchStudyOverview,
  setStudySubjects,
  startStudySession,
  stopStudySession,
  updateStudySession,
} from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { Columns } from '../Columns';
import { GlassButton } from '../glass/GlassButton';
import { GlassScroll } from '../head';
import { Sheet } from '../planning/PlanningSheets';
import {
  Skyline,
  buildingFor,
  relativeBuildings,
  type Building,
} from '../Skyline';
import { Button, Card, ErrorState, InlineError, Loading, Section, StaleNotice } from '../ui';
import { formatClock, formatSpan } from '../../format';
import { useApp } from '../../state/app';
import { useTabRouter } from '../../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { STUDIES_HEAD } from './tabs';
import { IS_EN, t } from '../../i18n';

/**
 * Samen blokken.
 *
 * **De groep staat vooraan, niet je eigen cijfer.** Dat is de hele keuze achter
 * dit scherm. Een ranglijst motiveert de eerste drie; een lege plaats naast je
 * vrienden motiveert iedereen, en het is meteen het enige wat een app kan en een
 * website niet. Je eigen getallen staan er wel, maar onderaan.
 *
 * **De klok loopt hier lokaal en de waarheid staat op de server.** De app telt elke
 * seconde door vanaf wat ze kreeg, en meldt zich elke minuut opnieuw. Blijft dat
 * levensteken weg, dan telt de server de sessie tot het laatste moment waarop hij
 * wist dat ze liep; zie `lib/app-api/study.ts` aan de andere kant.
 *
 * **De teller loopt door buiten de app** (sinds november 2026; tot dan was weg
 * uit de app pauze). Wie studeert, legt zijn telefoon weg. Pauzeren doe je met de
 * knop. Blijft de app langer dan drie uur dicht, dan sluit de server de sessie
 * drie uur na het laatste levensteken (`STUDY_AWAY_SECONDS` op de site), zodat
 * een vergeten teller geen nacht oplevert.
 */

/** Hoe vaak de app zich meldt terwijl er een sessie loopt. */
const HEARTBEAT_MS = 60_000;
/** Hoe vaak de zaal ververst wanneer er geen sessie loopt maar het scherm openstaat. */
const ROOM_REFRESH_MS = 45_000;
/** De hoogte van het skylinepaneel; bepaalt hoeveel verdiepingen er passen. */
const SKYLINE_HEIGHT = 126;

/**
 * Samen blokken, het eerste tabblad van Studies (`src/screens/tab-studies.tsx`).
 * `segments` is het segment met de drie tabbladen; het staat onder de grote
 * titel, met eronder een regel over wie er nu zit.
 *
 * **De groep kies je bij de zaal, niet in de kop.** Tot november 2026 stonden je
 * groepen als pillen onder de tabbladen, en dan lezen ze als nog een rij
 * tabbladen. Nu is de naam van de groep de kop boven "wie zit er nu", met een
 * pijltje dat een blad met je groepen opent (`GroupSheet`).
 *
 * Op een tablet staan de delen in twee kolommen: links je sessie, je groepsdoel
 * en je week, rechts de zaal en de ranglijst. Op een telefoon blijft de volgorde
 * die van boven: de groep vooraan, je eigen week onderaan.
 */
export function BlokkenView({ segments }: { segments: React.ReactNode }) {
  const router = useTabRouter();
  const { viewer } = useApp();

  const resource = useResource(
    'studeren',
    () => (viewer ? fetchStudyOverview() : Promise.resolve(null)),
    viewer?.id ?? 'anon',
  );

  const [overview, setOverview] = useState<AppStudyOverview | null>(null);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [pickingGroup, setPickingGroup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // De klok telt lokaal door vanaf wat de server zei. `setTick` heeft geen waarde
  // die iemand leest; het enige doel is opnieuw tekenen, één keer per seconde.
  const [, setTick] = useState(0);
  const anchor = useRef<{ seconds: number; at: number } | null>(null);

  const applyOverview = useCallback((next: AppStudyOverview) => {
    setOverview(next);
    anchor.current = next.session ? { seconds: next.session.seconds, at: Date.now() } : null;
    setTick((value) => value + 1);
  }, []);

  useEffect(() => {
    if (resource.data) applyOverview(resource.data);
  }, [resource.data, applyOverview]);

  const session = overview?.session ?? null;
  const groups = overview?.groups ?? [];
  const group = groups.find((item) => item.id === activeGroupId) ?? groups[0] ?? null;

  /** De klok tikt enkel wanneer er iets te tikken valt. */
  useEffect(() => {
    if (!session || session.paused) return;
    const timer = setInterval(() => setTick((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [session]);

  const liveSeconds = (() => {
    if (!session) return 0;
    if (session.paused || !anchor.current) return session.seconds;
    return session.seconds + Math.floor((Date.now() - anchor.current.at) / 1000);
  })();

  const call = useCallback(
    async (action: () => Promise<AppStudyOverview>) => {
      setBusy(true);
      setProblem(null);
      try {
        applyOverview(await action());
      } catch (error) {
        setProblem(messageFor(error instanceof Error ? error : null));
      } finally {
        setBusy(false);
      }
    },
    [applyOverview],
  );

  /**
   * Het levensteken, en meteen de verversing van de zaal.
   *
   * Eén tijdklok voor allebei: het antwoord op een levensteken is het volledige
   * overzicht, dus wie zit er nu en hoelang al komt er gratis bij. Een tweede
   * timer die hetzelfde ophaalt, zou enkel dubbel werk zijn.
   */
  useEffect(() => {
    if (!viewer) return;
    const period = session ? HEARTBEAT_MS : ROOM_REFRESH_MS;
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      if (session) {
        void updateStudySession({ action: 'heartbeat' }).then(applyOverview).catch(() => {});
      } else {
        void fetchStudyOverview().then(applyOverview).catch(() => {});
      }
    }, period);
    return () => clearInterval(timer);
  }, [viewer, session, applyOverview]);

  /**
   * Terug in de app: meteen een levensteken, zodat de klok en de zaal kloppen
   * met wat de server telde terwijl de telefoon weg lag. Weggaan pauzeert niet:
   * de teller loopt door (zie boven).
   */
  useEffect(() => {
    if (!session) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void updateStudySession({ action: 'heartbeat' }).then(applyOverview).catch(() => {});
    });
    return () => subscription.remove();
  }, [session, applyOverview]);

  // Terugkomen van het groepsscherm hoort de lijst bij te werken; daar kan net
  // een groep bijgekomen of verdwenen zijn. De eerste keer haalt `useResource` zelf op.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current && viewer) void resource.reload();
      focusedOnce.current = true;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewer?.id]),
  );

  /** Onder de titel: het segment, en een regel over wat er in dit tabblad gebeurt. */
  const head = (line: string) => (
    <>
      {segments}
      <Text style={styles.headLine}>{line}</Text>
    </>
  );

  if (!viewer) {
    return (
      <GlassScroll
        {...STUDIES_HEAD}
        headChildren={head(t('Blok samen met je vrienden', 'Study together with your friends'))}
        contentContainerStyle={styles.content}
      >
        <Card>
          <Text style={styles.cardTitle}>{t('Log eerst in', 'Log in first')}</Text>
          <Text style={styles.body}>
            {t('Je studietijd en je groepen hangen aan je account.', 'Your study time and your groups are linked to your account.')}
          </Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
      </GlassScroll>
    );
  }

  // Laden en fouten in het scherm zelf, zodat de titel en het segment er al staan.
  // Is het overzicht binnen maar nog niet toegepast (dat doet het effect hierboven),
  // dan is dat nog laden en geen fout.
  if (!overview) {
    return (
      <GlassScroll
        {...STUDIES_HEAD}
        headChildren={head(t('Blok samen met je vrienden', 'Study together with your friends'))}
        contentContainerStyle={styles.content}
      >
        {resource.loading || resource.data ? (
          <Loading label={t('Studeren ophalen', 'Loading studying')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const yours = group?.members.find((member) => member.isYou) ?? null;

  return (
    <GlassScroll
      {...STUDIES_HEAD}
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      right={
        group ? (
          <GlassButton
            icon={Settings2}
            accessibilityLabel={t(`Instellingen van ${group.name}`, `Settings of ${group.name}`)}
            onPress={() => router.push(`/studiegroep/${group.id}`)}
          />
        ) : undefined
      }
      headChildren={head(roomLine(group, overview))}
      contentContainerStyle={styles.content}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      <Columns max={2}>
        <View style={styles.stack}>
          <SessionPanel
            overview={overview}
            group={group}
            seconds={liveSeconds}
            busy={busy}
            onStart={(subject) => call(() => startStudySession({ subject }))}
            onPause={() =>
              call(() => updateStudySession({ action: session?.paused ? 'resume' : 'pause' }))
            }
            onStop={() => call(async () => (await stopStudySession()).overview)}
            onSaveSubjects={(subjects) => call(() => setStudySubjects(subjects))}
          />
          {problem ? <InlineError>{problem}</InlineError> : null}
        </View>

        {group ? (
          <View style={styles.stack}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(
                `Groep: ${group.name}. Tik om van groep te wisselen of een groep te maken`,
                `Group: ${group.name}. Tap to switch groups or create a group`,
              )}
              onPress={() => setPickingGroup(true)}
              hitSlop={6}
              style={({ pressed }) => [styles.groupTitle, pressed && styles.pressed]}
            >
              <Text style={styles.groupName} numberOfLines={1}>
                {group.name}
              </Text>
              <ChevronDown color={COLORS.muted} size={20} strokeWidth={2.4} />
            </Pressable>
            <Room group={group} onOpen={() => router.push(`/studiegroep/${group.id}`)} />
          </View>
        ) : (
          <NoGroups onNew={() => router.push('/studiegroep/nieuw')} />
        )}

        {group?.weeklyGoalMinutes ? <GroupGoal group={group} /> : null}
        {group ? <Leaderboard group={group} /> : null}

        <YourWeek overview={overview} yours={yours} />
      </Columns>

      <GroupSheet
        visible={pickingGroup}
        groups={groups}
        activeId={group?.id ?? null}
        onPick={(id) => {
          setActiveGroupId(id);
          setPickingGroup(false);
        }}
        onNew={() => {
          setPickingGroup(false);
          router.push('/studiegroep/nieuw');
        }}
        onClose={() => setPickingGroup(false)}
      />
    </GlassScroll>
  );
}

function roomLine(group: AppStudyGroup | null, overview: AppStudyOverview): string {
  if (!group) return t('Maak een groep en deel de code met je vrienden', 'Create a group and share the code with your friends');
  if (group.liveCount === 0) {
    return overview.session ? t('Je bent de eerste die zit', 'You are the first one studying') : t('Niemand studeert nu', 'Nobody is studying now');
  }
  return t(
    `${group.liveCount} van de ${group.memberCount} ${group.liveCount === 1 ? 'is' : 'zijn'} nu bezig`,
    `${group.liveCount} of ${group.memberCount} ${group.liveCount === 1 ? 'is' : 'are'} studying now`,
  );
}

// ── De sessie ───────────────────────────────────────────────────────────────

/**
 * De navy kaart met de skyline en de klok. Ze houdt haar donkere vlak in Glas:
 * de nachtlucht van de skyline loopt erin door. Beginnen en Stoppen zijn de
 * prominente knop van dit tabblad; er staat er altijd maar één.
 */
function SessionPanel({
  overview,
  group,
  seconds,
  busy,
  onStart,
  onPause,
  onStop,
  onSaveSubjects,
}: {
  overview: AppStudyOverview;
  group: AppStudyGroup | null;
  seconds: number;
  busy: boolean;
  onStart: (subject?: string) => void;
  onPause: () => void;
  onStop: () => void;
  onSaveSubjects: (subjects: string[]) => Promise<void>;
}) {
  const [subject, setSubject] = useState('');
  const session = overview.session;

  if (!session) {
    return (
      <View style={styles.panel}>
        <Skyline buildings={idleSkyline(overview, group)} height={SKYLINE_HEIGHT} moon />
        <View style={styles.panelBody}>
          <Text style={styles.panelTitle}>{t('Kom erbij', 'Join in')}</Text>
          <Text style={styles.panelHint}>
            {t('Elke tien minuten komt er een verdieping bij. Leg je telefoon gerust weg: de teller loopt door tot je stopt.', 'Every ten minutes a floor is added. Feel free to put your phone away: the counter keeps running until you stop.')}
          </Text>

          <SubjectRow
            value={subject}
            onChange={setSubject}
            suggestions={overview.subjects}
            onSave={onSaveSubjects}
          />

          <Button
            label={busy ? t('Bezig', 'Busy') : t('Beginnen', 'Start')}
            variant="prominent"
            onPress={() => onStart(subject.trim() || undefined)}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <Skyline
        buildings={[buildingFor('jij', seconds, !session.paused)]}
        height={SKYLINE_HEIGHT}
        moon
      />
      <View style={styles.panelBody}>
        <Text style={styles.clock}>{formatClock(seconds)}</Text>
        <Text style={styles.panelHint}>
          {session.paused
            ? t('Gepauzeerd. De bouw ligt stil.', 'Paused. Construction has stopped.')
            : session.subject
              ? t(`Bezig met ${session.subject}`, `Working on ${session.subject}`)
              : t('Bezig', 'Busy')}
        </Text>

        <View style={styles.controls}>
          <Pressable collapsable={false}
            accessibilityRole="button"
            accessibilityLabel={session.paused ? t('Hervatten', 'Resume') : t('Pauzeren', 'Pause')}
            disabled={busy}
            onPress={onPause}
            style={({ pressed }) => [styles.control, pressed && styles.pressed]}
          >
            {session.paused ? (
              <Play color={COLORS.onDark} size={17} />
            ) : (
              <Pause color={COLORS.onDark} size={17} />
            )}
            <Text style={styles.controlLabel}>{session.paused ? t('Hervatten', 'Resume') : t('Pauze', 'Pause')}</Text>
          </Pressable>

          {/* Stoppen is de prominente knop zolang de sessie loopt, in het geel van `Button variant="prominent"`. */}
          <Pressable collapsable={false}
            accessibilityRole="button"
            accessibilityLabel={t('Sessie stoppen', 'Stop session')}
            disabled={busy}
            onPress={onStop}
            style={({ pressed }) => [
              styles.control,
              styles.controlStop,
              pressed && styles.pressed,
            ]}
          >
            <Square color={COLORS.onBrand} size={15} />
            <Text style={[styles.controlLabel, styles.controlStopLabel]}>{t('Stoppen', 'Stop')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * De skyline zonder lopende sessie: wat je groep vandaag deed, of anders je eigen
 * week. Een leeg stuk grond zou zeggen dat er niets is, terwijl je vanochtend
 * misschien vier uur zat.
 *
 * Hier telt de **onderlinge** verhouding en niet de absolute tijd: de langste zit
 * staat op volle hoogte en de rest daaronder. In de sessie zelf is dat net
 * omgekeerd, want daar is tien minuten per verdieping juist de beloning.
 */
function idleSkyline(overview: AppStudyOverview, group: AppStudyGroup | null): Building[] {
  if (group && group.members.length > 1) {
    return relativeBuildings(
      group.members.slice(0, 8).map((member) => ({
        key: member.userId,
        seconds: member.todaySeconds,
        active: member.studying,
      })),
      SKYLINE_HEIGHT,
    );
  }
  return relativeBuildings(
    overview.week.map((day) => ({ key: day.date, seconds: day.seconds })),
    SKYLINE_HEIGHT,
  );
}

/**
 * Waaraan je werkt, met je vakken als chips eronder. Op de navy kaart is een
 * gekozen vak wit met navy tekst: navy op navy zou wegvallen.
 */
function SubjectRow({
  value,
  onChange,
  suggestions,
  onSave,
}: {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  onSave: (subjects: string[]) => Promise<void>;
}) {
  const [managing, setManaging] = useState(false);

  return (
    <View style={styles.subject}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={t('Waaraan werk je? (mag leeg blijven)', 'What are you working on? (optional)')}
        placeholderTextColor={COLORS.onDarkMuted}
        style={styles.subjectInput}
        maxLength={60}
        returnKeyType="done"
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {suggestions.map((item) => {
          const on = value === item;
          return (
            <Pressable collapsable={false}
              key={item}
              accessibilityRole="button"
              accessibilityLabel={item}
              accessibilityState={{ selected: on }}
              onPress={() => onChange(item)}
              style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{item}</Text>
            </Pressable>
          );
        })}
        <Pressable collapsable={false}
          accessibilityRole="button"
          accessibilityLabel={t('Vakken beheren', 'Manage courses')}
          onPress={() => setManaging(true)}
          style={({ pressed }) => [styles.chip, styles.chipManage, pressed && styles.pressed]}
        >
          {suggestions.length > 0 ? <Pencil color={COLORS.onDarkMuted} size={13} /> : <Plus color={COLORS.onDarkMuted} size={14} />}
          <Text style={styles.chipText}>{suggestions.length > 0 ? t('Beheren', 'Manage') : t('Vakken toevoegen', 'Add courses')}</Text>
        </Pressable>
      </ScrollView>
      {/* Pas getekend wanneer het open gaat, zodat het telkens begint van de lijst zoals ze nu is. */}
      {managing ? (
        <SubjectsSheet
          subjects={suggestions}
          onClose={() => setManaging(false)}
          onSave={async (next) => {
            await onSave(next);
            setManaging(false);
          }}
        />
      ) : null}
    </View>
  );
}

/**
 * De vakken onder "Waaraan werk je?" beheren: hernoemen, weggooien, toevoegen.
 * Het blad werkt op een kopie en bewaart de hele lijst in één keer; sluiten
 * zonder bewaren laat alles zoals het was. Een oude sessie houdt haar vak.
 */
function SubjectsSheet({
  subjects,
  onClose,
  onSave,
}: {
  subjects: string[];
  onClose: () => void;
  onSave: (subjects: string[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState<string[]>(subjects);
  const [added, setAdded] = useState('');
  const [saving, setSaving] = useState(false);

  const add = () => {
    const name = added.trim();
    if (!name) return;
    if (!draft.some((item) => item.trim().toLowerCase() === name.toLowerCase())) setDraft([...draft, name]);
    setAdded('');
  };

  const save = async () => {
    setSaving(true);
    try {
      const pending = added.trim();
      const all = pending && !draft.some((item) => item.trim().toLowerCase() === pending.toLowerCase()) ? [...draft, pending] : draft;
      await onSave(all.map((item) => item.trim()).filter(Boolean));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet visible title={t('Waaraan werk je?', 'What are you working on?')} onClose={onClose}>
      <Text style={styles.sheetHint}>
        {t('De vakken die je onder het tekstveld ziet. Tik op een naam om ze aan te passen.', 'The courses you see below the text field. Tap a name to edit them.')}
      </Text>
      {draft.map((item, index) => (
        <View key={index} style={styles.sheetRow}>
          <TextInput
            value={item}
            onChangeText={(text) => setDraft(draft.map((other, at) => (at === index ? text : other)))}
            style={styles.sheetInput}
            maxLength={60}
            accessibilityLabel={t(`Vak ${index + 1}`, `Course ${index + 1}`)}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(`${item || 'Vak'} verwijderen`, `Remove ${item || 'course'}`)}
            hitSlop={8}
            onPress={() => setDraft(draft.filter((_, at) => at !== index))}
            style={({ pressed }) => [styles.sheetAction, pressed && styles.pressed]}
          >
            <Trash2 color={COLORS.dangerInk} size={18} />
          </Pressable>
        </View>
      ))}
      <View style={styles.sheetRow}>
        <TextInput
          value={added}
          onChangeText={setAdded}
          placeholder={t('Nieuw vak', 'New course')}
          placeholderTextColor={COLORS.muted}
          style={styles.sheetInput}
          maxLength={60}
          returnKeyType="done"
          onSubmitEditing={add}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Vak toevoegen', 'Add course')}
          hitSlop={8}
          disabled={!added.trim()}
          onPress={add}
          style={({ pressed }) => [styles.sheetAction, !added.trim() && styles.disabled, pressed && styles.pressed]}
        >
          <Plus color={COLORS.strong} size={20} />
        </Pressable>
      </View>
      <Button label={t('Bewaren', 'Save')} onPress={() => void save()} busy={saving} />
    </Sheet>
  );
}

// ── De zaal ─────────────────────────────────────────────────────────────────

function Room({ group, onOpen }: { group: AppStudyGroup; onOpen: () => void }) {
  const present = group.members.filter((member) => member.studying || member.paused);

  return (
    <Card>
      <Text style={styles.label}>{t('Nu aan het studeren', 'Studying now')}</Text>

      {present.length === 0 ? (
        <Text style={styles.body}>
          {t(
            `Niemand van ${group.name} zit nu. Begin jij, dan krijgen ze een bericht.`,
            `Nobody from ${group.name} is studying now. If you start, they get a notification.`,
          )}
        </Text>
      ) : (
        present.map((member) => <Seat key={member.userId} member={member} />)
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`De groep ${group.name} openen`, `Open the group ${group.name}`)}
        onPress={onOpen}
        style={({ pressed }) => [styles.groupLink, pressed && styles.pressed]}
      >
        <Text style={styles.groupLinkText}>
          {t(
            `${group.memberCount} ${group.memberCount === 1 ? 'lid' : 'leden'} · code ${group.code}`,
            `${group.memberCount} ${group.memberCount === 1 ? 'member' : 'members'} · code ${group.code}`,
          )}
        </Text>
        <ChevronRight color={COLORS.muted} size={17} />
      </Pressable>
    </Card>
  );
}

function Seat({ member }: { member: AppStudyMemberState }) {
  return (
    <View style={styles.seat}>
      <Avatar member={member} live={member.studying} />
      <View style={styles.seatText}>
        <Text style={styles.seatName} numberOfLines={1}>
          {member.isYou ? t('Jij', 'You') : member.name}
        </Text>
        <Text style={styles.seatSub} numberOfLines={1}>
          {member.paused ? t('Even gepauzeerd', 'Paused for a moment') : (member.subject ?? t('Aan het studeren', 'Studying'))}
        </Text>
      </View>
      <Text style={[styles.seatTime, member.paused && styles.seatTimeDim]}>
        {formatSpan(member.liveSeconds ?? 0)}
      </Text>
    </View>
  );
}

/** Je foto of je initialen; een groene ring wie nu bezig is. */
function Avatar({ member, live }: { member: AppStudyMemberState; live: boolean }) {
  if (member.avatarUrl) {
    return (
      <Image cachePolicy="memory-disk"
        source={{ uri: member.avatarUrl }}
        style={[styles.avatar, live && styles.avatarLive]}
        contentFit="cover"
      />
    );
  }
  return (
    <View style={[styles.avatar, styles.avatarEmpty, live && styles.avatarLive]}>
      <Text style={styles.initials}>{initialsOf(member.name)}</Text>
    </View>
  );
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

// ── Het groepsdoel ──────────────────────────────────────────────────────────

/** De balk is navy, en groen zodra het doel gehaald is. */
function GroupGoal({ group }: { group: AppStudyGroup }) {
  const goal = (group.weeklyGoalMinutes ?? 0) * 60;
  const share = goal > 0 ? Math.min(1, group.weekSeconds / goal) : 0;

  return (
    <Section title={t('Samen deze week', 'Together this week')}>
      <Card>
        <Text style={styles.goalLine}>
          {t(`${formatSpan(group.weekSeconds)} van de ${formatSpan(goal)}`, `${formatSpan(group.weekSeconds)} of ${formatSpan(goal)}`)}
        </Text>
        <View style={styles.track}>
          <View style={[styles.trackFill, share >= 1 && styles.fillMet, { width: `${Math.round(share * 100)}%` }]} />
        </View>
        <Text style={styles.hint}>
          {share >= 1
            ? t('Gehaald. Iedereen heeft eraan meegedaan.', 'Reached. Everyone contributed.')
            : t(`Nog ${formatSpan(goal - group.weekSeconds)} te gaan.`, `${formatSpan(goal - group.weekSeconds)} to go.`)}
        </Text>
      </Card>
    </Section>
  );
}

// ── De ranglijst ────────────────────────────────────────────────────────────

/** Jouw balk in de kleur van wat van jou is (navy), die van de anderen gedempt. */
function Leaderboard({ group }: { group: AppStudyGroup }) {
  const best = Math.max(1, ...group.members.map((member) => member.weekSeconds));

  return (
    <Section title={t('Deze week', 'This week')}>
      <Card>
        {group.members.map((member, index) => (
          <View key={member.userId} style={styles.rank}>
            <Text style={styles.pos}>{index + 1}</Text>
            <Avatar member={member} live={member.studying} />
            <View style={styles.rankText}>
              <Text style={styles.rankName} numberOfLines={1}>
                {member.isYou ? t('Jij', 'You') : member.name}
              </Text>
              <View style={styles.bar}>
                <View
                  style={[
                    styles.barFill,
                    member.isYou && styles.barFillMine,
                    { width: `${Math.round((member.weekSeconds / best) * 100)}%` },
                  ]}
                />
              </View>
            </View>
            <Text style={styles.rankTime}>{formatSpan(member.weekSeconds)}</Text>
          </View>
        ))}
      </Card>
    </Section>
  );
}

// ── Jouw week ───────────────────────────────────────────────────────────────

/** Elke dag een navy balk, groen op een dag dat je je dagdoel haalde. */
function YourWeek({
  overview,
  yours,
}: {
  overview: AppStudyOverview;
  yours: AppStudyMemberState | null;
}) {
  const best = Math.max(1, ...overview.week.map((day) => day.seconds));
  const days = IS_EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

  return (
    <Section title={t('Jouw week', 'Your week')}>
      <Card>
        <View style={styles.stats}>
          <Stat label={t('Vandaag', 'Today')} value={formatSpan(overview.todaySeconds)} />
          <Stat label={t('Deze week', 'This week')} value={formatSpan(overview.weekSeconds)} />
          <Stat
            label={t('Reeks', 'Streak')}
            value={overview.streak === 0 ? '0 d' : `${overview.streak} d`}
          />
        </View>

        <View style={styles.week}>
          {overview.week.map((day, index) => (
            <View key={day.date} style={styles.weekDay}>
              <View style={styles.weekTrack}>
                <View
                  style={[
                    styles.weekFill,
                    day.goalMet && styles.fillMet,
                    { height: `${Math.round((day.seconds / best) * 100)}%` },
                  ]}
                />
              </View>
              <Text style={styles.weekLabel}>
                {days[(new Date(day.date).getUTCDay() + 6) % 7] ?? days[index]}
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.hint}>
          {t(
            `Je dagdoel staat op ${formatSpan(overview.dailyGoalMinutes * 60)}.`,
            `Your daily goal is ${formatSpan(overview.dailyGoalMinutes * 60)}.`,
          )}
          {yours && yours.todaySeconds >= overview.dailyGoalMinutes * 60
            ? t(' Vandaag gehaald.', ' Reached today.')
            : ''}
        </Text>
      </Card>
    </Section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label.toUpperCase()}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

// ── Groepen ─────────────────────────────────────────────────────────────────

/**
 * Je groepen, in een blad dat opent vanaf de naam van de groep boven de zaal:
 * wie er in elke groep nu zit, en onderaan een nieuwe groep maken of er een
 * binnengaan met een code.
 */
function GroupSheet({
  visible,
  groups,
  activeId,
  onPick,
  onNew,
  onClose,
}: {
  visible: boolean;
  groups: AppStudyGroup[];
  activeId: string | null;
  onPick: (id: string) => void;
  onNew: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title={t('Je groepen', 'Your groups')} onClose={onClose}>
      <View style={styles.sheetList}>
        {groups.map((item, index) => {
          const active = item.id === activeId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={t(`${item.name}, ${item.liveCount} nu bezig`, `${item.name}, ${item.liveCount} studying now`)}
              onPress={() => onPick(item.id)}
              style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
            >
              {index > 0 ? <View style={styles.sheetLine} /> : null}
              <View style={styles.sheetText}>
                <Text style={styles.sheetName}>{item.name}</Text>
                <Text style={styles.sheetSub}>
                  {item.liveCount > 0
                    ? t(`${item.liveCount} van de ${item.memberCount} nu bezig`, `${item.liveCount} of ${item.memberCount} studying now`)
                    : `${item.memberCount} ${item.memberCount === 1 ? t('lid', 'member') : t('leden', 'members')}`}
                </Text>
              </View>
              {active ? <Check color={COLORS.strong} size={18} /> : null}
            </Pressable>
          );
        })}
      </View>
      <Button label={t('Groep maken of deelnemen', 'Create or join a group')} variant="ghost" onPress={onNew} />
    </Sheet>
  );
}

function NoGroups({ onNew }: { onNew: () => void }) {
  return (
    <Card>
      <View style={styles.cardHead}>
        <View style={styles.cardIcon}>
          <Users color={COLORS.strong} size={21} />
        </View>
        <Text style={styles.cardTitle}>{t('Blok samen', 'Study together')}</Text>
      </View>
      <Text style={styles.body}>
        {t('Maak een groep, deel de code met je vrienden, en jullie zien van elkaar wie er zit. Je tijd is enkel zichtbaar voor wie in dezelfde groep zit.', 'Create a group, share the code with your friends, and you see who is studying. Your time is only visible to people in the same group.')}
      </Text>
      <Button label={t('Groep maken of deelnemen', 'Create or join a group')} onPress={onNew} />
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  stack: { gap: SPACING.md },
  headLine: { ...TYPE.subhead, color: COLORS.muted },
  pressed: { opacity: 0.7 },
  rowPressed: { backgroundColor: COLORS.wash },

  // De naam van de groep boven de zaal, met een pijltje: tik om te wisselen. Op
  // de lijn van de grote titel, zoals een kop op Home.
  groupTitle: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, alignSelf: 'flex-start', paddingHorizontal: SPACING.xs },
  groupName: { ...TYPE.title2, flexShrink: 1, color: COLORS.ink },

  sheetList: { backgroundColor: COLORS.surface, borderRadius: RADIUS.cell, overflow: 'hidden' },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 48, paddingVertical: 11, paddingHorizontal: SPACING.lg },
  sheetLine: {
    position: 'absolute',
    top: 0,
    left: SPACING.lg,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.line2,
  },
  sheetText: { flex: 1, gap: 1 },
  sheetName: { ...TYPE.bodyText, color: COLORS.ink },
  sheetSub: { ...TYPE.subhead, color: COLORS.muted },

  // De navy kaart met de skyline: blijft donker, zoals de nacht in de skyline.
  panel: {
    backgroundColor: COLORS.band,
    borderRadius: RADIUS.card,
    overflow: 'hidden',
  },
  panelBody: { padding: SPACING.lg + 2, gap: SPACING.md },
  panelTitle: { ...TYPE.title2, color: COLORS.onDark },
  panelHint: { ...TYPE.footnote, color: COLORS.onDarkMuted },
  clock: {
    ...TYPE.largeTitle,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.9,
    color: COLORS.onDark,
    fontVariant: ['tabular-nums'],
  },

  controls: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
  control: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 48,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'transparent',
  },
  controlLabel: { ...TYPE.headline, color: COLORS.onDark },
  controlStop: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  controlStopLabel: { color: COLORS.onBrand, fontFamily: FONTS.bold },

  subject: { gap: SPACING.sm },
  subjectInput: {
    ...TYPE.bodyText,
    color: COLORS.onDark,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: COLORS.onDarkControlBorder,
    borderRadius: 14,
    paddingHorizontal: SPACING.md,
    minHeight: 48,
  },

  chipRow: { flexGrow: 0 },
  chip: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'transparent',
    marginRight: SPACING.sm,
  },
  // Gekozen: de witte plaat met navy tekst, want navy (`selected`) valt weg op de navy kaart.
  chipOn: { backgroundColor: COLORS.plate, borderColor: COLORS.plate },
  chipManage: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  chipText: { ...TYPE.footnote, color: COLORS.onDarkMuted },
  chipTextOn: { color: COLORS.onPlate, fontFamily: FONTS.semibold },

  sheetHint: { ...TYPE.footnote, color: COLORS.muted },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  sheetInput: {
    ...TYPE.bodyText,
    flex: 1,
    color: COLORS.ink,
    backgroundColor: COLORS.wash,
    borderRadius: 12,
    paddingHorizontal: SPACING.md,
    minHeight: 44,
  },
  sheetAction: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },

  label: {
    ...TYPE.footnote,
    fontFamily: FONTS.semibold,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: COLORS.muted,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  // Het tegeltje bij "Blok samen": navy op een navy waas, zoals een `RowIcon`.
  cardIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.wash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { ...TYPE.headline, flexShrink: 1, color: COLORS.ink },
  body: { ...TYPE.bodyText, color: COLORS.body },
  hint: { ...TYPE.footnote, color: COLORS.muted },

  seat: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: 8 },
  seatText: { flex: 1, minWidth: 0 },
  seatName: { ...TYPE.headline, color: COLORS.ink },
  seatSub: { ...TYPE.subhead, color: COLORS.muted },
  seatTime: { ...TYPE.headline, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  seatTimeDim: { color: COLORS.muted },

  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.paper2 },
  avatarEmpty: { alignItems: 'center', justifyContent: 'center' },
  // Wie nu bezig is: een groene ring, de kleur van wat loopt.
  avatarLive: { borderWidth: 2, borderColor: COLORS.okInk },
  initials: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.strong },

  groupLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line2,
    marginTop: SPACING.xs,
    paddingTop: SPACING.md,
  },
  groupLinkText: { ...TYPE.footnote, color: COLORS.muted, flex: 1 },

  goalLine: { ...TYPE.title3, color: COLORS.ink },
  track: {
    height: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.paper2,
    overflow: 'hidden',
    marginTop: SPACING.xs,
  },
  trackFill: { height: '100%', backgroundColor: COLORS.strong, borderRadius: RADIUS.pill },
  // Een doel dat gehaald is, groen: de balk van de groep en de dag van je week.
  fillMet: { backgroundColor: COLORS.okInk },

  rank: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: 6 },
  pos: {
    ...TYPE.footnote,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    minWidth: 14,
    fontVariant: ['tabular-nums'],
  },
  rankText: { flex: 1, minWidth: 0, gap: 5 },
  rankName: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.ink },
  bar: { height: 4, borderRadius: RADIUS.pill, backgroundColor: COLORS.paper2, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: COLORS.muted, borderRadius: RADIUS.pill },
  barFillMine: { backgroundColor: COLORS.selected },
  rankTime: {
    ...TYPE.subhead,
    fontFamily: FONTS.semibold,
    color: COLORS.body,
    fontVariant: ['tabular-nums'],
  },

  stats: { flexDirection: 'row', gap: SPACING.sm },
  stat: {
    flex: 1,
    backgroundColor: COLORS.wash,
    borderRadius: 12,
    paddingVertical: SPACING.md,
    alignItems: 'center',
  },
  statLabel: { ...TYPE.caption2, letterSpacing: 0.4, color: COLORS.muted },
  statValue: {
    ...TYPE.headline,
    color: COLORS.ink,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },

  week: { flexDirection: 'row', gap: 6, marginTop: SPACING.sm, height: 80 },
  weekDay: { flex: 1, gap: 5 },
  weekTrack: {
    flex: 1,
    backgroundColor: COLORS.paper2,
    borderRadius: 5,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  weekFill: { backgroundColor: COLORS.strong, borderRadius: 5 },
  weekLabel: { ...TYPE.caption2, color: COLORS.muted, textAlign: 'center' },
});
