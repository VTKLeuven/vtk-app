import { View } from 'react-native';
import Svg from 'react-native-svg';

import type { AppGameKey } from '../../../../api/contract';
import { t } from '../../../../i18n';
import { ohmText, type Network, type Visual } from '../../../../spel/rounds';
import { Measure } from '../Stage';
import { R } from '../svg';
import {
  Blocks,
  BlueprintBackdrop,
  BoardBackdrop,
  BrickBackdrop,
  Circuit,
  GearTrain,
  Hoist,
  Oscilloscope,
  RaysBackdrop,
  ResistorNetwork,
  Seesaw,
  describeCircuit,
} from './Drawn';
import { Calculator, Chalkboard, ComplexPlane, ElementTile, ElementsBackdrop, FlipBoard, FoldingRule, LabReaction, LampPanel, PaperBackdrop, PaperMatrix } from './Text';

/** Wat er achter het hele scherm hangt, per spel. */
export function SceneBackdrop({ game }: { game: AppGameKey }) {
  switch (game) {
    case 'poorten':
      return <BoardBackdrop />;
    case 'elementen':
      return <ElementsBackdrop />;
    case 'matrix':
      return <PaperBackdrop />;
    case 'netwerk':
      return <BlueprintBackdrop />;
    case 'katrol':
      return <BrickBackdrop />;
    case 'draaien':
      return <RaysBackdrop />;
    default:
      return null;
  }
}

function describeNetwork(node: Network): string {
  return node.kind === 'r'
    ? ohmText(node.ohm)
    : `${node.kind === 'series' ? t('in serie', 'in series') : t('parallel', 'parallel')} (${node.parts.map(describeNetwork).join(', ')})`;
}

/** Wat de schermlezer over de opgave zegt. */
function describe(visual: Visual): string {
  switch (visual.type) {
    case 'big':
      return visual.text;
    case 'circuit':
      return describeCircuit(visual.root);
    case 'network':
      return describeNetwork(visual.root);
    case 'matrix':
      return visual.rows.map((row) => row.map((value) => (value < 0 ? `−${-value}` : String(value))).join(' ')).join('; ');
    case 'pulley':
      return t(
        `${visual.mass} kg aan een takel met ${visual.strands} touwen naar de onderste blok`,
        `${visual.mass} kg on a pulley with ${visual.strands} ropes to the lower block`,
      );
    case 'shape':
      return t('Een vorm uit vakjes', 'A shape made of squares');
    case 'graph':
      return t('Een grafiek', 'A graph');
    case 'gears': {
      const label = visual.teeth.map((count) => t(`${count} tanden`, `${count} teeth`)).join(', ');
      return t(`${label}; het eerste draait ${visual.rpm} tpm`, `${label}; the first turns at ${visual.rpm} rpm`);
    }
    case 'lever':
      return t(
        `${visual.weight} kg op ${visual.left} m links van het steunpunt, rechts op ${visual.right} m`,
        `${visual.weight} kg at ${visual.left} m left of the pivot, right side at ${visual.right} m`,
      );
  }
}

/** Bij `big` hangt het voorwerp van het spel af, bij de rest van de tekening zelf. */
function draw(game: AppGameKey, visual: Visual, w: number, h: number) {
  switch (visual.type) {
    case 'circuit':
      return <Circuit visual={visual} w={w} h={h} />;
    case 'graph':
      return <Oscilloscope visual={visual} w={w} h={h} />;
    case 'gears':
      return <GearTrain visual={visual} w={w} h={h} />;
    case 'lever':
      return <Seesaw visual={visual} w={w} h={h} />;
    case 'network':
      return <ResistorNetwork visual={visual} w={w} h={h} />;
    case 'matrix':
      return <PaperMatrix visual={visual} w={w} h={h} />;
    case 'pulley':
      return <Hoist visual={visual} w={w} h={h} />;
    case 'shape': {
      const side = Math.min(w - 60, h - 20, 380);
      return (
        <View style={{ width: side, height: side, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={side} height={side} style={{ position: 'absolute' }}>
            <R x={0} y={8} w={side} h={side - 8} c="#D9A814" r={32} />
            <R x={0} y={0} w={side} h={side - 8} c="#FFF7DC" r={32} />
          </Svg>
          <View>
            <Blocks cells={visual.cells} w={side - 56} h={side - 64} color="#2F62C9" max={82} />
          </View>
        </View>
      );
    }
    case 'big':
      switch (game) {
        case 'eenheden':
          return <FoldingRule visual={visual} w={w} h={h} />;
        case 'binair':
          return <LampPanel visual={visual} w={w} h={h} />;
        case 'elementen':
          return <ElementTile visual={visual} w={w} h={h} />;
        case 'afgeleiden':
          return <Chalkboard visual={visual} w={w} h={h} />;
        case 'complex':
          return <ComplexPlane visual={visual} w={w} h={h} />;
        case 'reeksen':
          return <FlipBoard visual={visual} w={w} h={h} />;
        case 'reacties':
          return <LabReaction visual={visual} w={w} h={h} />;
        default:
          return <Calculator visual={visual} w={w} h={h} />;
      }
  }
}

/** Het voorwerp van een snel spelletje, met de opgave erop, in de plaats die er is. */
export function RoundScene({ game, visual }: { game: AppGameKey; visual: Visual }) {
  return (
    <View style={{ flex: 1 }} accessible accessibilityLabel={describe(visual)}>
      <Measure>{(w, h) => draw(game, visual, w, h)}</Measure>
    </View>
  );
}
