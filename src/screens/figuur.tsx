import { Image } from 'expo-image';
import { Check, RotateCw } from 'lucide-react-native';
import { Fragment, memo, useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  STUDY_AVATAR_FIGURE,
  STUDY_LOOK_DEFAULT,
  studyLookBase,
  studyLookVariants,
  type AppStudyLook,
  type AppStudyLookPart,
  type AppStudyShop,
} from '../api/contract';
import { fetchStudyShop, updateStudyShop } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { EXTRA_PLACE, LABELS, choicesOf, cleanLook, owns, priceOf, toBuy, toggleExtra, type LookPrice } from '../avatar/catalog';
import { lookKey, useFigureImage } from '../avatar/render';
import { EYES, HAIR, SKINS, type FigurePart } from '../avatar/voxel';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { barMargin, useTabBarSpace } from '../components/TabBar';
import { YellowHead } from '../components/YellowHead';
import { shopErrorText } from '../components/studies/BlokDoelen';
import { Coins, Segments } from '../components/studies/blokArt';
import { Button, ErrorState, Loading } from '../components/ui';
import { t } from '../i18n';
import { COLORS, FONTS, HEAD, PIXEL, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { useScreenSize } from '../layout';

type Tab = 'lichaam' | 'gezicht' | 'haar' | 'kleren' | 'hoofd' | 'extra';
const TABS: { value: Tab; label: string }[] = [
  { value: 'lichaam', label: t('Lichaam', 'Body') },
  { value: 'gezicht', label: t('Gezicht', 'Face') },
  { value: 'haar', label: t('Haar', 'Hair') },
  { value: 'kleren', label: t('Kleren', 'Clothes') },
  { value: 'hoofd', label: t('Hoofd', 'Head') },
  { value: 'extra', label: t("Extra's", 'Extras') },
];

/** Wat een tegel van elk deel toont: het hoofd recht van voren, of een stuk van de schuine figuur. */
const PREVIEW: Record<AppStudyLookPart, FigurePart> = {
  hair: 'hoofd',
  hairColor: 'hoofd',
  eyes: 'hoofd',
  beard: 'hoofd',
  glasses: 'hoofd',
  head: 'hoofd',
  top: 'boven',
  bottom: 'onder',
  shoes: 'voeten',
  extras: 'figuur',
};

const BODY_OPTIONS: { value: AppStudyLook['body']; label: string }[] = [
  { value: 'man', label: t('Man', 'Man') },
  { value: 'vrouw', label: t('Vrouw', 'Woman') },
  { value: 'neutraal', label: t('Neutraal', 'Neutral') },
];
const SKIN_COLORS = SKINS.map((color, index) => ({
  key: String(index),
  color,
  label: t(`Huidskleur ${index + 1}`, `Skin tone ${index + 1}`),
}));
const HEIGHT_LABELS = [t('Klein', 'Short'), t('Gemiddeld', 'Average'), t('Groot', 'Tall'), t('Heel groot', 'Very tall')];
const BUILD_LABELS = [t('Tenger', 'Slim'), t('Gewoon', 'Regular'), t('Stevig', 'Sturdy'), t('Fors', 'Broad')];
const MUSCLES_LABELS = [t('Gewoon', 'Regular'), t('Sportief', 'Athletic'), t('Gespierd', 'Muscular')];
const BROWS_LABELS = [t('Dun', 'Thin'), t('Gewoon', 'Regular'), t('Dik', 'Thick')];
const NOSE_LABELS = [t('Klein', 'Small'), t('Gewoon', 'Regular'), t('Groot', 'Large')];
const MOUTH_LABELS = [t('Neutraal', 'Neutral'), t('Glimlach', 'Smile'), t('Lach', 'Grin')];
const JAW_LABELS = [t('Smal', 'Narrow'), t('Gewoon', 'Regular'), t('Hoekig', 'Square')];
const FRECKLES_LABELS = [t('Geen', 'None'), t('Wat', 'Some'), t('Veel', 'Lots')];

/**
 * Welke extra's bij elkaar staan, naar hun plaats (`EXTRA_PLACE`). Wat in het gezicht zit,
 * staat onder Gezicht en toont het hoofd van voren; de rest staat onder Extra's (december
 * 2026, toen er meer dan honderd bijkwamen). Een plaats die hier niet staat, komt onder
 * "Nog meer", zodat geen extra ooit uit de kiezer valt.
 */
const at =
  (...places: string[]) =>
  (name: string) =>
    places.includes(EXTRA_PLACE[name] ?? '');
const ON_EYES = at('ogen');
const ON_EARS = at('oren', 'oorvorm');
const ON_NOSE = at('neus', 'neusvorm');
const ON_MOUTH = at('mond');
const ON_FACE = at('gezicht');
const IN_HANDS = at('rechts', 'links');
const ON_NECK = at('hals', 'lint');
const ON_BACK = at('rug', 'schouder');
const GROUPED = ['ogen', 'oren', 'oorvorm', 'neus', 'neusvorm', 'mond', 'gezicht', 'rechts', 'links', 'hals', 'lint', 'rug', 'schouder'];
const ELSEWHERE = (name: string) => !GROUPED.includes(EXTRA_PLACE[name] ?? '');

/**
 * Je figuur maken (december 2026): jezelf als blokjesfiguur, in de stijl van de stad.
 * Lichaam en gezicht zijn gratis; wat opvalt, koop je met bakstenen. Je ziet alles
 * meteen aan, ook wat je nog niet hebt, en pas bij het bewaren betaal je wat erbij komt.
 * De figuur komt in de ranglijst in de plaats van je foto als je dat kiest, en staat
 * altijd op de groepsfoto van je groepen.
 */
export default function FiguurScreen() {
  const resource = useResource('studeren-winkel', fetchStudyShop);
  const [fresh, setFresh] = useState<AppStudyShop | null>(null);
  const shop = fresh ?? resource.data;
  const [draft, setDraft] = useState<AppStudyLook | null>(null);
  const [tab, setTab] = useState<Tab>('lichaam');
  const [busy, setBusy] = useState(false);
  const tabSpace = useTabBarSpace();

  const shopLook = shop?.look ?? null;
  const saved = useMemo(() => (shopLook ? cleanLook(shopLook) : null), [shopLook]);
  const look = draft ?? saved ?? STUDY_LOOK_DEFAULT;
  const set = useCallback(
    (change: Partial<AppStudyLook>) => setDraft((prev) => ({ ...(prev ?? saved ?? STUDY_LOOK_DEFAULT), ...change })),
    [saved],
  );
  const setBody = useCallback((body: AppStudyLook['body']) => set({ body }), [set]);
  const setSkin = useCallback((key: string) => set({ skin: Number(key) }), [set]);
  const setHeight = useCallback((height: number) => set({ height }), [set]);
  const setBuild = useCallback((build: number) => set({ build }), [set]);
  const setMuscles = useCallback((muscles: number) => set({ muscles }), [set]);
  const setEyes = useCallback((eyes: string) => set({ eyes }), [set]);
  const setBrows = useCallback((brows: number) => set({ brows }), [set]);
  const setNose = useCallback((nose: number) => set({ nose }), [set]);
  const setMouth = useCallback((mouth: number) => set({ mouth }), [set]);
  const setJaw = useCallback((jaw: number) => set({ jaw }), [set]);
  const setFreckles = useCallback((freckles: number) => set({ freckles }), [set]);
  const setGlasses = useCallback((glasses: string | null) => set({ glasses }), [set]);
  const setBeard = useCallback((beard: string | null) => set({ beard }), [set]);
  const setHairColor = useCallback((hairColor: string) => set({ hairColor }), [set]);
  const setHair = useCallback((hair: string | null) => set({ hair: hair ?? 'kort' }), [set]);
  const setTop = useCallback((top: string | null) => set({ top: top ?? 'tshirt_wit' }), [set]);
  const setBottom = useCallback((bottom: string | null) => set({ bottom: bottom ?? 'jeans' }), [set]);
  const setShoes = useCallback((shoes: string | null) => set({ shoes: shoes ?? 'wit' }), [set]);
  const setHead = useCallback((headwear: string | null) => set({ head: headwear }), [set]);
  const setExtra = useCallback(
    (extra: string | null) => {
      if (!extra) return;
      setDraft((prev) => {
        const cur = prev ?? saved ?? STUDY_LOOK_DEFAULT;
        return { ...cur, extras: toggleExtra(cur.extras, extra) };
      });
    },
    [saved],
  );
  const extraChoices = useMemo(() => (shop ? choicesOf('extras', shop) : []), [shop]);
  const eyeColors = useMemo(
    () => (shop ? choicesOf('eyes', shop).map((key) => ({ key, color: EYES[key], label: LABELS.eyes[key].name })) : []),
    [shop],
  );
  const hairColors = useMemo(
    () =>
      shop
        ? choicesOf('hairColor', shop).map((key) => ({
            key,
            color: HAIR[key],
            label: LABELS.hairColor[key].name,
            price: owns(shop, 'hairColor', key) ? undefined : (priceOf('hairColor', key) as number),
          }))
        : [],
    [shop],
  );

  const head = (
    <YellowHead
      title={t('Je figuur', 'Your figure')}
      back
      right={shop ? <Coins amount={shop.coins} size={28} color={HEAD.ink} /> : undefined}
    />
  );
  if (!shop) {
    return (
      <HeadScroll head={head} style={styles.root} contentContainerStyle={styles.content}>
        {resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <Loading label={t('Je figuur ophalen', 'Loading your figure')} />
        )}
      </HeadScroll>
    );
  }

  const changed = !saved || lookKey(look) !== lookKey(saved);
  const { items, total } = toBuy(shop, look);
  const short = total - shop.coins;
  const wearing = shop.avatar === STUDY_AVATAR_FIGURE;

  const save = async () => {
    setBusy(true);
    try {
      if (items.length > 0) setFresh(await updateStudyShop({ buy: items }));
      const next = await updateStudyShop({ look });
      // Wie voor het eerst een figuur bewaart, draagt hem meteen; daarna kies je zelf.
      setFresh(!saved && next.avatar === null ? await updateStudyShop({ avatar: STUDY_AVATAR_FIGURE }) : next);
      setDraft(null);
      void resource.refresh();
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), shopErrorText(error));
    } finally {
      setBusy(false);
    }
  };
  const wear = async (on: boolean) => {
    setBusy(true);
    try {
      setFresh(await updateStudyShop({ avatar: on ? STUDY_AVATAR_FIGURE : null }));
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), shopErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  const tiles = (part: AppStudyLookPart, current: string | null, pick: (name: string | null) => void, none?: string) => (
    <Tiles part={part} look={look} shop={shop} current={current} onPick={pick} none={none} />
  );
  /** Een groep extra's, of niets als er op die plaats niets te kiezen valt. */
  const extraGroup = (title: string, only: (name: string) => boolean, face = false, hint?: string) =>
    extraChoices.some(only) ? (
      <Group title={title} hint={hint}>
        {extras(only, face)}
      </Group>
    ) : null;
  /** De extra's op één plaats; `face` toont ze aan het hoofd van voren in plaats van de hele figuur. */
  const extras = (only: (name: string) => boolean, face = false) => (
    <Tiles
      part="extras"
      look={look}
      shop={shop}
      current={null}
      selected={look.extras}
      onPick={setExtra}
      only={only}
      preview={face ? 'hoofd' : undefined}
    />
  );

  return (
    <View style={styles.root}>
      <HeadScroll head={head} style={styles.root} contentContainerStyle={styles.content}>
        <Stage look={look} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {TABS.map((option) => {
            const on = option.value === tab;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => setTab(option.value)}
                style={[styles.tab, on && styles.tabOn]}
              >
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {tab === 'lichaam' ? (
          <>
            <Group title={t('Lichaam', 'Body')}>
              <Segments value={look.body} options={BODY_OPTIONS} onChange={setBody} />
            </Group>
            <Group title={t('Huidskleur', 'Skin tone')}>
              <Swatches colors={SKIN_COLORS} current={String(look.skin)} onPick={setSkin} />
            </Group>
            <Group title={t('Lengte', 'Height')}>
              <Steps value={look.height} labels={HEIGHT_LABELS} onChange={setHeight} />
            </Group>
            <Group title={t('Postuur', 'Build')}>
              <Steps value={look.build} labels={BUILD_LABELS} onChange={setBuild} />
            </Group>
            <Group title={t('Spieren', 'Muscles')}>
              <Steps value={look.muscles} labels={MUSCLES_LABELS} onChange={setMuscles} />
            </Group>
          </>
        ) : null}

        {tab === 'gezicht' ? (
          <>
            <Group title={t('Ogen', 'Eyes')}>
              <Swatches colors={eyeColors} current={look.eyes} onPick={setEyes} />
              {extras(ON_EYES, true)}
            </Group>
            <Group title={t('Wenkbrauwen', 'Eyebrows')}>
              <Steps value={look.brows} labels={BROWS_LABELS} onChange={setBrows} />
            </Group>
            <Group title={t('Neus', 'Nose')}>
              <Steps value={look.nose} labels={NOSE_LABELS} onChange={setNose} />
              {extras(ON_NOSE, true)}
            </Group>
            <Group title={t('Mond', 'Mouth')}>
              <Steps value={look.mouth} labels={MOUTH_LABELS} onChange={setMouth} />
              {extras(ON_MOUTH, true)}
            </Group>
            <Group title={t('Kin', 'Chin')}>
              <Steps value={look.jaw} labels={JAW_LABELS} onChange={setJaw} />
            </Group>
            <Group title={t('Sproeten', 'Freckles')}>
              <Steps value={look.freckles} labels={FRECKLES_LABELS} onChange={setFreckles} />
            </Group>
            {extraGroup(t('Oren', 'Ears'), ON_EARS, true)}
            {extraGroup(t('Gezichtsverf', 'Face paint'), ON_FACE, true)}
            <Group title={t('Bril', 'Glasses')}>{tiles('glasses', look.glasses, setGlasses, t('Geen bril', 'No glasses'))}</Group>
            <Group title={t('Baard', 'Beard')}>{tiles('beard', look.beard, setBeard, t('Geen baard', 'No beard'))}</Group>
          </>
        ) : null}

        {tab === 'haar' ? (
          <>
            <Group title={t('Haarkleur', 'Hair colour')}>
              <Swatches colors={hairColors} current={look.hairColor} onPick={setHairColor} />
            </Group>
            <Group title={t('Kapsel', 'Hairstyle')}>{tiles('hair', look.hair, setHair)}</Group>
          </>
        ) : null}

        {tab === 'kleren' ? (
          <>
            <Group title={t('Bovenstuk', 'Top')}>{tiles('top', look.top, setTop)}</Group>
            <Group title={t('Broek', 'Trousers')}>{tiles('bottom', look.bottom, setBottom)}</Group>
            <Group title={t('Schoenen', 'Shoes')}>{tiles('shoes', look.shoes, setShoes)}</Group>
          </>
        ) : null}

        {tab === 'hoofd' ? (
          <Group title={t('Op je hoofd', 'On your head')}>{tiles('head', look.head, setHead, t('Niets', 'Nothing'))}</Group>
        ) : null}

        {tab === 'extra' ? (
          <>
            {extraGroup(t('In je handen', 'In your hands'), IN_HANDS, false, t('Eén ding per hand.', 'One thing per hand.'))}
            {extraGroup(t('Om je hals', 'Around your neck'), ON_NECK, false, t('Eén ding tegelijk.', 'One at a time.'))}
            {extraGroup(t('Op je rug en schouder', 'On your back and shoulder'), ON_BACK)}
            {extraGroup(t('Nog meer', 'More'), ELSEWHERE)}
          </>
        ) : null}

        {saved ? (
          <View style={styles.wearRow}>
            <Text style={[styles.body, styles.flex]}>
              {wearing
                ? t('Je figuur staat in de ranglijst in de plaats van je foto.', 'Your figure replaces your photo on the leaderboard.')
                : t('In de ranglijst staat nu je foto of je avatar.', 'The leaderboard now shows your photo or avatar.')}
            </Text>
            <Button
              label={wearing ? t('Toon mijn foto', 'Show my photo') : t('Gebruik figuur', 'Use figure')}
              variant="ghost"
              disabled={busy}
              onPress={() => void wear(!wearing)}
            />
          </View>
        ) : null}
        <Text style={styles.hint}>
          {t(
            'Je figuur staat ook op de groepsfoto van elke groep waar je in zit.',
            'Your figure is also in the group photo of every group you are in.',
          )}
        </Text>
      </HeadScroll>

      {changed ? (
        <View style={[styles.bar, { marginBottom: barMargin(tabSpace) }]}>
          <View style={styles.flex}>
            {total > 0 ? <Coins amount={total} size={24} /> : <Text style={styles.barTotal}>{t('Alles is van jou', 'You own all of it')}</Text>}
            {short > 0 ? (
              <Text style={styles.hint}>{t(`Nog ${short} bakstenen te gaan`, `${short} bricks to go`)}</Text>
            ) : draft ? (
              <Text style={styles.link} onPress={() => setDraft(null)}>
                {t('Terugzetten', 'Reset')}
              </Text>
            ) : null}
          </View>
          <View style={styles.barButton}>
            <Button
              label={total > 0 ? t('Kopen en bewaren', 'Buy and save') : t('Bewaren', 'Save')}
              disabled={busy || short > 0}
              busy={busy}
              onPress={() => void save()}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** De figuur in het groot, schuin of recht van voren, en om te draaien. */
const Stage = memo(function Stage({ look }: { look: AppStudyLook }) {
  const { width } = useScreenSize();
  const [view, setView] = useState<'figuur' | 'portret'>('figuur');
  const [turns, setTurns] = useState(0);
  const image = useFigureImage(look, view, 4, view === 'figuur' ? turns : 0, true);
  const box = Math.min(width - SPACING.lg * 2, 420);
  const tall = box * 0.86;
  let size = { width: 0, height: 0 };
  if (image) {
    const fit = Math.min((box - SPACING.lg * 2) / image.w, (tall - SPACING.lg) / image.h);
    size = { width: image.w * fit, height: image.h * fit };
  }
  return (
    <View style={styles.stage}>
      <View style={[styles.stageImage, { height: tall }]}>
        {image ? <Image source={{ uri: image.uri }} contentFit="fill" style={size} accessibilityLabel={t('Je figuur', 'Your figure')} /> : null}
      </View>
      <View style={styles.stageBar}>
        <Segments
          value={view}
          options={[
            { value: 'figuur', label: t('Figuur', 'Figure') },
            { value: 'portret', label: t('Portret', 'Portrait') },
          ]}
          onChange={setView}
          style={styles.flex}
        />
        {view === 'figuur' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Draaien', 'Turn around')}
            onPress={() => setTurns((n) => (n + 1) % 4)}
            style={({ pressed }) => [styles.turn, pressed && styles.pressed]}
          >
            <RotateCw color={COLORS.strong} size={20} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {children}
    </View>
  );
}

const Steps = memo(function Steps({ value, labels, onChange }: { value: number; labels: string[]; onChange: (next: number) => void }) {
  const options = useMemo(() => labels.map((label, index) => ({ value: String(index), label })), [labels]);
  const handleChange = useCallback((next: string) => onChange(Number(next)), [onChange]);
  return <Segments value={String(value)} options={options} onChange={handleChange} />;
});

const Swatches = memo(function Swatches({
  colors,
  current,
  onPick,
}: {
  colors: { key: string; color: string; label: string; price?: number }[];
  current: string;
  onPick: (key: string) => void;
}) {
  return (
    <View style={styles.swatches}>
      {colors.map((entry) => {
        const on = entry.key === current;
        return (
          <Pressable
            key={entry.key}
            accessibilityRole="button"
            accessibilityLabel={entry.price ? `${entry.label}, ${entry.price} ${t('bakstenen', 'bricks')}` : entry.label}
            accessibilityState={{ selected: on }}
            onPress={() => onPick(entry.key)}
            style={[styles.swatchRing, on && styles.swatchRingOn]}
          >
            <View style={[styles.swatch, { backgroundColor: entry.color }]} />
            {entry.price ? <Text style={styles.swatchPrice}>{entry.price}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
});

/** Tegels met elk stuk van een deel aan jouw figuur; wat je niet hebt, toont zijn prijs. */
const Tiles = memo(function Tiles({
  part,
  look,
  shop,
  current,
  selected,
  onPick,
  none,
  only,
  preview = PREVIEW[part],
}: {
  part: AppStudyLookPart;
  look: AppStudyLook;
  shop: AppStudyShop;
  current: string | null;
  /** Voor de extra's: alles wat aanstaat. */
  selected?: string[];
  onPick: (name: string | null) => void;
  /** Een tegel om dit deel leeg te laten, met deze naam. */
  none?: string;
  /** Enkel deze stukken (een vaste functie, anders tekent alles opnieuw). */
  only?: (name: string) => boolean;
  /** Welk stuk van de figuur een tegel toont, als het niet dat van het deel is. */
  preview?: FigurePart;
}) {
  const { width } = useScreenSize();
  const tile = Math.floor((Math.min(width, 560) - SPACING.lg * 2 - SPACING.sm * 2) / 3);
  const names = useMemo(() => choicesOf(part, shop).filter((name) => !only || only(name)), [part, shop, only]);
  if (names.length === 0 && !none) return null;
  // Draag je een stuk met meer versies, dan staan die onder de rij van zijn tegel.
  const worn = current === null ? null : studyLookBase(part, current);
  const versions = worn === null ? [] : studyLookVariants(part, worn);
  const perRow = Math.max(1, Math.floor((width - SPACING.lg * 2 + SPACING.sm) / (tile + SPACING.sm)));
  const first = none ? 1 : 0;
  const wornAt = versions.length > 1 && worn !== null ? names.indexOf(worn) : -1;
  const under = wornAt < 0 ? -1 : Math.min(names.length - 1, (Math.floor((wornAt + first) / perRow) + 1) * perRow - 1 - first);
  return (
    <View style={styles.tiles}>
      {none ? (
        <Tile part={part} look={look} name={null} label={none} on={current === null} size={tile} preview={preview} onPick={onPick} />
      ) : null}
      {names.map((name, index) => {
        const price = priceOf(part, name);
        const mine = owns(shop, part, name);
        const on = selected ? selected.includes(name) : worn === name;
        return (
          <Fragment key={name}>
            <Tile
              part={part}
              look={look}
              // De tegel van wat je draagt, toont de versie die je koos.
              name={on && current !== null ? current : name}
              label={LABELS[part][name].name}
              hint={LABELS[part][name].hint}
              price={mine ? undefined : price}
              on={on}
              size={tile}
              preview={studyLookVariants(part, name).length > 1 ? 'figuur' : preview}
              onPick={onPick}
            />
            {index === under && current !== null ? (
              <Versions part={part} look={look} names={versions} current={current} onPick={onPick} />
            ) : null}
          </Fragment>
        );
      })}
    </View>
  );
});

/** De versies van een stuk dat je draagt (`STUDY_LOOK_VARIANTS`), zoals bij de panda in de winkel. */
function Versions({
  part,
  look,
  names,
  current,
  onPick,
}: {
  part: AppStudyLookPart;
  look: AppStudyLook;
  names: string[];
  current: string;
  onPick: (name: string) => void;
}) {
  return (
    <View style={styles.versions}>
      <Text style={styles.hint}>
        {t(`${names.length} versies in één: je kiest zelf welke je draagt.`, `${names.length} versions in one: you choose which one you wear.`)}
      </Text>
      <View style={styles.versionRow} accessibilityRole="radiogroup">
        {names.map((name) => (
          <Version key={name} part={part} look={look} name={name} on={name === current} onPick={onPick} />
        ))}
      </View>
    </View>
  );
}

const VERSION_HEIGHT = 104;

function Version({
  part,
  look,
  name,
  on,
  onPick,
}: {
  part: AppStudyLookPart;
  look: AppStudyLook;
  name: string;
  on: boolean;
  onPick: (name: string) => void;
}) {
  const image = useFigureImage(tileVariant(part, look, name), 'figuur', 3);
  const label = LABELS[part][name]?.version ?? LABELS[part][name]?.name ?? name;
  const height = VERSION_HEIGHT - 12;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={() => onPick(name)}
      style={({ pressed }) => [styles.version, on && styles.tileOn, pressed && styles.pressed]}
    >
      <View style={[styles.tileImage, { height: VERSION_HEIGHT }]}>
        {image ? <Image source={{ uri: image.uri }} contentFit="contain" style={{ width: '88%', height }} /> : null}
      </View>
      <Text style={styles.tileName} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

function tileVariant(part: AppStudyLookPart, look: AppStudyLook, name: string | null): AppStudyLook {
  return part === 'extras'
    ? { ...look, extras: name ? toggleExtra(look.extras.includes(name) ? look.extras.filter((e) => e !== name) : look.extras, name) : look.extras }
    : { ...look, [part]: name, ...(part === 'hair' ? { head: null } : {}) };
}

const Tile = memo(
  function Tile({
    part,
    look,
    name,
    label,
    hint,
    price,
    on,
    size,
    preview,
    onPick,
  }: {
    part: AppStudyLookPart;
    look: AppStudyLook;
    name: string | null;
    label: string;
    hint?: string;
    price?: LookPrice;
    on: boolean;
    size: number;
    preview: FigurePart;
    onPick: (name: string | null) => void;
  }) {
    // De tegel toont jou met dit stuk aan. Bij een kapsel zonder hoed, anders zie je het niet.
    const variant = name === null ? null : tileVariant(part, look, name);
    const image = useFigureImage(variant, preview, 3);
    const inner = size - 16;
    let imageSize = { width: 0, height: 0 };
    if (image) {
      const fit = Math.min(inner / image.w, (inner * 0.86) / image.h);
      imageSize = { width: image.w * fit, height: image.h * fit };
    }
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[label, hint, typeof price === 'number' ? `${price} ${t('bakstenen', 'bricks')}` : null].filter(Boolean).join(', ')}
        accessibilityState={{ selected: on }}
        onPress={() => onPick(name)}
        style={({ pressed }) => [styles.tile, { width: size }, on && styles.tileOn, pressed && styles.pressed]}
      >
        <View style={[styles.tileImage, { height: inner * 0.9 }]}>
          {name === null ? null : image ? <Image source={{ uri: image.uri }} contentFit="fill" style={imageSize} /> : null}
          {on ? (
            <View style={styles.tick}>
              <Check color={COLORS.onSelectedAccent} size={12} strokeWidth={3} />
            </View>
          ) : null}
        </View>
        <Text style={styles.tileName} numberOfLines={2}>
          {label}
        </Text>
        {hint ? (
          <Text style={styles.tileHint} numberOfLines={1}>
            {hint}
          </Text>
        ) : null}
        {price === 'praesidium' ? (
          <Text style={styles.tileHint}>{t('Praesidium', 'Praesidium')}</Text>
        ) : typeof price === 'number' && price > 0 ? (
          <Coins amount={price} size={16} />
        ) : null}
      </Pressable>
    );
  },
  (prev, next) =>
    prev.part === next.part &&
    prev.name === next.name &&
    prev.label === next.label &&
    prev.hint === next.hint &&
    prev.price === next.price &&
    prev.on === next.on &&
    prev.size === next.size &&
    prev.preview === next.preview &&
    prev.onPick === next.onPick &&
    (prev.name === null ||
      prev.look === next.look ||
      lookKey(tileVariant(prev.part, prev.look, prev.name)) === lookKey(tileVariant(next.part, next.look, next.name))),
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.lg, gap: SPACING.lg },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  body: { ...TYPE.body, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  link: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.strong, textDecorationLine: 'underline' },
  stage: { backgroundColor: COLORS.raised, borderRadius: 20, padding: SPACING.md, gap: SPACING.sm, ...CARD_SHADOW },
  stageImage: { borderRadius: RADIUS.md, backgroundColor: PIXEL.tiles.sky, alignItems: 'center', justifyContent: 'center' },
  stageBar: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  turn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.wash, alignItems: 'center', justifyContent: 'center' },
  tabs: { gap: SPACING.xs, paddingVertical: 2 },
  tab: { height: 40, paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash, justifyContent: 'center' },
  tabOn: { backgroundColor: COLORS.selected },
  tabText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  tabTextOn: { color: COLORS.onSelectedAccent },
  group: { gap: SPACING.sm },
  groupTitle: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  swatchRing: { width: 46, height: 46, borderRadius: 23, padding: 3, borderWidth: 2, borderColor: 'transparent', alignItems: 'center' },
  swatchRingOn: { borderColor: COLORS.strong },
  swatch: { flex: 1, alignSelf: 'stretch', borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.controlBorder },
  swatchPrice: { position: 'absolute', bottom: -6, fontFamily: FONTS.semibold, fontSize: 10, color: COLORS.ink, backgroundColor: COLORS.raised, borderRadius: 6, paddingHorizontal: 3, overflow: 'hidden' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  tile: { backgroundColor: COLORS.raised, borderRadius: 16, padding: 8, gap: 4, alignItems: 'center', borderWidth: 2, borderColor: 'transparent', ...CARD_SHADOW },
  tileOn: { borderColor: COLORS.strong },
  tileImage: { alignSelf: 'stretch', borderRadius: 10, backgroundColor: PIXEL.tiles.sky, alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: COLORS.selected, alignItems: 'center', justifyContent: 'center' },
  tileName: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 15, color: COLORS.ink, textAlign: 'center' },
  versions: { width: '100%', backgroundColor: COLORS.raised, borderRadius: 20, padding: SPACING.md, gap: SPACING.sm, ...CARD_SHADOW },
  versionRow: { flexDirection: 'row', gap: SPACING.sm },
  version: { flex: 1, backgroundColor: COLORS.wash, borderRadius: 16, padding: 6, gap: 4, alignItems: 'center', borderWidth: 2, borderColor: 'transparent' },
  tileHint: { fontSize: 11, lineHeight: 14, fontFamily: FONTS.regular, color: COLORS.muted, textAlign: 'center' },
  wearRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginHorizontal: SPACING.md,
    paddingLeft: SPACING.lg,
    paddingRight: SPACING.md,
    paddingVertical: SPACING.md,
    borderRadius: 22,
    backgroundColor: COLORS.surface,
    shadowColor: COLORS.navy,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  barTotal: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  barButton: { minWidth: 150 },
});
