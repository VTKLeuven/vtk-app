import * as Haptics from 'expo-haptics';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { cel, chipHuis, print, type Cel } from '../../../spel/blok/machines';
import { WORLDS } from '../../../theme/tokens';
import { Pix, PixDoek } from '../blok/Pix';
import { Hud, HudHearts, HudScore } from '../wereld/Hud';
import { StopContext, useStop } from '../wereld/play';
import { Measure, Prompt, Stage } from '../wereld/Stage';
import type { GameProps } from './types';

const LIVES = 3;
/** Zes op zes met één cel die uit blijft: met alle 36 aan valt er niets meer te onthouden. */
const LAST = 35;

/** Hoeveel cellen de chip op een rij heeft: hij groeit telkens er te weinig uit blijft om te onthouden. */
const sizeFor = (count: number) => (count >= 25 ? 6 : count >= 7 ? 5 : 4);

type Phase = 'show' | 'input' | 'won' | 'lost' | 'full';

/**
 * Geheugenchip: een paar cellen lichten even op; tik ze daarna allemaal aan. Lukt
 * het, dan komt er één cel bij. Een fout kost een leven en geeft een nieuw patroon
 * van dezelfde grootte; drie fouten en het is gedaan. De score is hoeveel rondes je
 * haalde. Vanaf zeven cellen wordt de chip vijf op vijf, en vanaf 25 (na 22 rondes) zes op zes
 * (29 december 2026: te veel spelers haalden het einde). Na de ronde met 35 is hij vol: dan heb
 * je het spel uitgespeeld (intake #71 en #72). Stop je zelf, dan telt wat je haalde.
 */
export function Geheugen({ seed, onDone }: GameProps) {
  const leave = useStop();
  // Stoppen en het einde van het spel kunnen samenvallen: `onDone` mag maar één keer.
  const over = useRef(false);
  const rng = useMemo(() => makeRng(seed), [seed]);
  const [count, setCount] = useState(3);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [attempt, setAttempt] = useState(0);
  const size = sizeFor(count);
  // Een nieuw patroon voor elke poging; het zaadje maakt de reeks voor iedereen gelijk.
  const pattern = useMemo(
    () => new Set(rng.shuffle(Array.from({ length: size * size }, (_, index) => index)).slice(0, count)),
    // `attempt` vraagt bewust een nieuw patroon.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rng, size, count, attempt],
  );
  const [phase, setPhase] = useState<Phase>('show');
  const [found, setFound] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<number | null>(null);

  useEffect(() => {
    if (phase !== 'show') return;
    const timer = setTimeout(() => setPhase('input'), 900 + count * 150);
    return () => clearTimeout(timer);
  }, [phase, count, attempt]);

  const finish = (rounds: number) => {
    if (over.current) return;
    over.current = true;
    onDone(rounds);
  };

  const stop = () => {
    if (score > 0) return finish(score);
    over.current = true;
    leave?.();
  };

  const next = (won: boolean) => {
    setTimeout(() => {
      setFound(new Set());
      setWrong(null);
      if (won) setCount((value) => value + 1);
      setAttempt((value) => value + 1);
      setPhase('show');
    }, won ? 500 : 1100);
  };

  const tap = (cell: number) => {
    if (phase !== 'input' || found.has(cell)) return;
    if (pattern.has(cell)) {
      const all = new Set(found).add(cell);
      setFound(all);
      void Haptics.selectionAsync();
      if (all.size === pattern.size) {
        setScore(score + 1);
        setPhase(count >= LAST ? 'full' : 'won');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        if (count >= LAST) setTimeout(() => finish(score + 1), 1600);
        else next(true);
      }
      return;
    }
    setWrong(cell);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    const left = lives - 1;
    setLives(left);
    setPhase('lost');
    if (left <= 0) {
      setTimeout(() => finish(score), 1200);
      return;
    }
    next(false);
  };

  const status =
    phase === 'show' ? t('Onthoud...', 'Remember...') : phase === 'input' ? t(`Tik de ${count} cellen aan`, `Tap the ${count} cells`) : phase === 'won' ? t('Juist!', 'Right!') : phase === 'full' ? t('Je chip is vol: uitgespeeld!', 'Your chip is full: you beat the game!') : t('Mis', 'Missed');

  const world = WORLDS.geheugen;
  return (
    <Stage
      world={world}
      backdrop={<PixDoek id="geheugen-print" maak={print} px={4} />}
      flash={phase === 'won' || phase === 'full' ? 'good' : phase === 'lost' ? 'bad' : null}
      hud={
        <StopContext.Provider value={leave ? stop : null}>
          <Hud>
            <HudScore value={score} unit={t('rondes', 'rounds')} grow />
            <HudHearts lives={lives} of={LIVES} />
          </Hud>
        </StopContext.Provider>
      }
      panel={
        <View style={styles.status} accessibilityLiveRegion="polite">
          <Prompt world={world}>{status}</Prompt>
        </View>
      }
    >
      <Measure>
        {(w, h) => {
          const side = Math.min(w - 28, h - 66, 520);
          const gap = size > 5 ? 7 : 9;
          const cellW = (side - 28 - gap * (size - 1)) / size;
          const cellH = (side - 34 - gap * (size - 1)) / size;
          return (
            <View style={{ width: side, height: side }}>
              <Pins side={side} />
              <View style={[styles.board, { gap }]}>
                {Array.from({ length: size }, (_, row) => (
                  <View key={row} style={[styles.row, { gap }]}>
                    {Array.from({ length: size }, (_, column) => {
                      const cell = row * size + column;
                      const lit = phase === 'show' || phase === 'lost' ? pattern.has(cell) : false;
                      const state: Cel = wrong === cell ? 'fout' : found.has(cell) ? 'juist' : lit ? 'aan' : 'uit';
                      return (
                        <Pressable
                          key={cell}
                          accessibilityRole="button"
                          accessibilityLabel={t(`Cel ${cell + 1}`, `Cell ${cell + 1}`)}
                          onPressIn={() => tap(cell)}
                          style={[styles.cell, state === 'aan' && styles.lit]}
                        >
                          <CellFace state={state} w={cellW} h={cellH} />
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
            </View>
          );
        }}
      </Measure>
    </Stage>
  );
}

/** Een cel in blokjes: uit, aan, juist (vinkje) of fout (kruisje). */
const CellFace = memo(function CellFace({ state, w, h }: { state: Cel; w: number; h: number }) {
  const n = Math.max(12, Math.round(w / 3));
  return (
    <View pointerEvents="none">
      <Pix id={`geheugen-cel:${state}:${n}`} maak={() => cel(state, n)} px={w / n} style={{ width: w, height: h }} />
    </View>
  );
});

/** Het huis van de chip, met pootjes boven en onder. */
function Pins({ side }: { side: number }) {
  const n = Math.round(side / 3);
  const px = side / n;
  return (
    <View pointerEvents="none" style={[styles.pins, { top: -8 * px }]}>
      <Pix id={`geheugen-chip:${n}`} maak={() => chipHuis(n)} px={px} />
    </View>
  );
}

const styles = StyleSheet.create({
  status: { minHeight: 40, justifyContent: 'center' },
  pins: { position: 'absolute', left: 0 },
  board: { flex: 1, padding: 14, paddingTop: 20 },
  row: { flex: 1, flexDirection: 'row' },
  // Een cel die uit is, moet je nog goed kunnen zien staan: ze is lichter dan de chip en heeft een rand.
  cell: { flex: 1, borderRadius: 4 },
  lit: { boxShadow: '0px 0px 0px 3px rgba(255, 210, 63, 0.4)' },
});
