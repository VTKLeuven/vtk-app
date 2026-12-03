/**
 * Wat elk spelletje krijgt: het zaadje (zodat een uitdaging hetzelfde spel is) en
 * waar het zijn score naartoe stuurt als het gedaan is. Een tijd gaat in
 * milliseconden, een aantal als geheel getal; `onDone` wordt precies één keer
 * opgeroepen.
 */
export type GameProps = {
  seed: number;
  onDone: (score: number) => void;
};
