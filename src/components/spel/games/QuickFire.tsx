import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AppGameKey } from '../../../api/contract';
import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import type { RoundMaker } from '../../../spel/rounds';
import { WORLDS } from '../../../theme/tokens';
import { Hud, HudScore, HudTimeBar } from '../wereld/Hud';
import { Key } from '../wereld/Key';
import { KeyLabel } from '../wereld/KeyLabel';
import { MathText } from '../wereld/MathText';
import { Measure, Prompt, Stage, useKeyHeight } from '../wereld/Stage';
import { RoundScene, SceneBackdrop } from '../wereld/scenes';
import type { GameProps } from './types';

const DURATION_MS = 60_000;
/** Drie seconden en niet twee (intake #53): anders haalde blind tikken meer dan echt proberen. */
const PENALTY_MS = 3_000;
/** Hoogstens één antwoord per halve seconde: zo snel leest niemand een opgave, en blijven tikken op één hoek loont niet. */
const ANSWER_GAP_MS = 500;

/**
 * Een snel spelletje: een minuut, telkens een opgave met vier (of twee) knoppen,
 * met tekst of met een tekening (`optionVisuals`). Elk spel is een eigen voorwerp met eigen
 * toetsen (`wereld/`): een rekenmachine, een printplaat, een klapbord.
 * Juist telt één; fout kost drie seconden, en er telt hoogstens één antwoord per halve
 * seconde. De opgaven komen uit `make` met het zaadje, dus wie hetzelfde zaadje speelt, krijgt dezelfde reeks.
 */
export function QuickFire({ game, seed, onDone, make }: GameProps & { game: AppGameKey; make: RoundMaker }) {
  const rng = useMemo(() => makeRng(seed), [seed]);
  const [level, setLevel] = useState(0);
  const [round, setRound] = useState(() => make(rng, 0));
  const [score, setScore] = useState(0);
  const [flash, setFlash] = useState<'good' | 'bad' | null>(null);
  const [penalty, setPenalty] = useState(false);
  const [left, setLeft] = useState(DURATION_MS);
  const deadline = useRef(0);
  const scoreRef = useRef(0);
  const finished = useRef(false);
  const locked = useRef(false);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    deadline.current = Date.now() + DURATION_MS;
    const timer = setInterval(() => {
      const remaining = deadline.current - Date.now();
      setLeft(Math.max(0, remaining));
      if (remaining <= 0 && !finished.current) {
        finished.current = true;
        clearInterval(timer);
        doneRef.current(scoreRef.current);
      }
    }, 100);
    return () => clearInterval(timer);
  }, []);

  const pick = (index: number) => {
    if (finished.current || locked.current) return;
    locked.current = true;
    setTimeout(() => {
      locked.current = false;
    }, ANSWER_GAP_MS);
    const good = index === round.answer;
    if (good) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      void Haptics.selectionAsync();
    } else {
      deadline.current -= PENALTY_MS;
      setPenalty(true);
      setTimeout(() => setPenalty(false), 700);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    setFlash(good ? 'good' : 'bad');
    setTimeout(() => setFlash(null), 180);
    const next = level + 1;
    setLevel(next);
    setRound(make(rng, next));
  };

  const seconds = Math.ceil(left / 1000);
  const world = WORLDS[game];
  const pair = round.options.length === 2;
  const keyHeight = useKeyHeight(pair ? 132 : round.optionVisuals ? 98 : 90, pair ? 96 : 72);
  // De tekening en de toetsen hangen enkel van de opgave af; de klok hertekent ze niet elke tiende.
  const scene = useMemo(() => <RoundScene game={game} visual={round.visual} />, [game, round.visual]);
  const backdrop = useMemo(() => <SceneBackdrop game={game} />, [game]);
  return (
    <Stage
      world={world}
      backdrop={backdrop}
      flash={flash}
      hud={
        <Hud>
          <HudTimeBar fraction={left / DURATION_MS} seconds={seconds} low={left < 10_000} penalty={penalty} />
          <HudScore value={score} unit={t('juist', 'correct')} label={t(`${score} juist`, `${score} correct`)} />
        </Hud>
      }
      panel={
        <>
          <Prompt world={world}>{round.prompt}</Prompt>
          {game === 'afgeleiden' ? (
            <View style={styles.equals}>
              <MathText text="f′(x) =" size={26} color={world.ink} />
            </View>
          ) : null}
          <View style={styles.options}>
            {round.options.map((option, index) => (
              <Key
                key={`${level}:${index}`}
                label={option}
                tone={game === 'poorten' && option === '1' ? LIT : world}
                height={keyHeight}
                onPress={() => pick(index)}
                style={styles.option}
              >
                <Measure style={styles.label}>
                  {(w, h) => <KeyLabel game={game} option={option} all={round.options} visual={round.optionVisuals?.[index]} width={w} height={h} color={game === 'poorten' && option === '1' ? LIT.keyInk : world.keyInk} />}
                </Measure>
              </Key>
            ))}
          </View>
        </>
      }
    >
      {scene}
    </Stage>
  );
}

/** De toets met een lamp die brandt, bij Logica. */
const LIT = { key: '#FFF3C4', keyInk: '#1D2742', keyEdge: '#D9B84A' };

const styles = StyleSheet.create({
  equals: { alignItems: 'center', marginTop: -8, marginBottom: -4 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  option: { flexBasis: '46%', flexGrow: 1 },
  label: { alignSelf: 'stretch' },
});
