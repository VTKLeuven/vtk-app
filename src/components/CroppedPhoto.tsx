import { Image, type ImageSource } from 'expo-image';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import type { AppImageCrop } from '../api/contract';
import { COLORS } from '../theme/tokens';

/**
 * Een eventfoto die het kader vult, bijgesneden zoals de redactie het in het
 * beheer koos (`imageCrop` uit het contract).
 *
 * `kind="hero"` is voor de grote foto bovenaan (Home, de eventpagina): de eigen
 * uitsnede van de app, met zoom. `kind="focus"` is voor een breed kader (een
 * kaart in 16/9, een duimnagel) en volgt het punt van de site.
 *
 * Zonder zoom doet `contentPosition` het werk, het `object-position` van de
 * site. Met zoom kan dat niet: cover snijdt altijd evenveel af, en schalen
 * verkleint enkel wat er al overbleef. Dan rekenen we de afmetingen van de foto
 * zelf uit, net als `cropBox` in `lib/imageFocus.ts` op de site, en vult een
 * vervaagde kopie wat de foto bij uitzoomen leeg laat.
 */
export function CroppedPhoto({
  source: given,
  crop,
  kind,
  transition = 150,
}: {
  /** `null`: er is geen foto; dan staat het logo er flauw, en geen leeg vlak. */
  source: ImageSource | number | null;
  crop?: AppImageCrop | null;
  kind: 'hero' | 'focus';
  transition?: number;
}) {
  // Zonder netwerk en niet in de cache: ook dan het logo.
  const [failed, setFailed] = useState<ImageSource | number | null>(null);
  const [frame, setFrame] = useState<{ width: number; height: number } | null>(null);
  const hero = kind === 'hero' ? crop?.hero : null;
  const point = (kind === 'hero' ? crop?.hero : crop?.focus) ?? { x: 0.5, y: 0.5 };
  const ratio = hero?.ratio ?? null;
  const zoom = hero && ratio ? hero.zoom : 1;
  const transitionMs = typeof given === 'number' ? 0 : transition;

  const onError = () => setFailed(given);

  // Terug in de app is er misschien weer netwerk: dan proberen we de foto nog eens.
  const missing = failed !== null;
  useEffect(() => {
    if (!missing) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setFailed(null);
    });
    return () => subscription.remove();
  }, [missing]);

  if (given === null || sameSource(failed, given)) return <NoPhoto />;
  const source = given;

  if (zoom === 1 || !ratio) {
    return (
      <Image
        source={source}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition={{ left: percent(point.x), top: percent(point.y) }}
        transition={transitionMs}
        cachePolicy="memory-disk"
        onError={onError}
      />
    );
  }

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) setFrame({ width, height });
  };
  const box = frame ? cropBox(ratio, frame.width / frame.height, point, zoom) : null;

  return (
    <View style={styles.frame} onLayout={onLayout}>
      {box ? (
        <>
          {zoom < 1 ? (
            <Image
              source={source}
              style={[StyleSheet.absoluteFill, styles.fill]}
              contentFit="cover"
              blurRadius={24}
              transition={transitionMs}
              cachePolicy="memory-disk"
            />
          ) : null}
          <Image
            source={source}
            style={{
              position: 'absolute',
              left: `${box.left}%`,
              top: `${box.top}%`,
              width: `${box.width}%`,
              height: `${box.height}%`,
            }}
            contentFit="fill"
            transition={transitionMs}
            cachePolicy="memory-disk"
            onError={onError}
          />
        </>
      ) : null}
    </View>
  );
}

/** `source` is bij elke render een nieuw object; enkel het adres telt. */
function sameSource(a: ImageSource | number | null, b: ImageSource | number): boolean {
  if (a === null || typeof a === 'number' || typeof b === 'number') return a === b;
  return a.uri === b.uri;
}

/** In de plaats van een foto die er niet is: het logo, flauw en in het midden. */
function NoPhoto() {
  return (
    <View style={styles.none} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={require('../../assets/vtk-logo.png')} tintColor={COLORS.strong} contentFit="contain" style={styles.logo} />
    </View>
  );
}

function percent(value: number): `${number}%` {
  return `${Math.min(1, Math.max(0, value)) * 100}%`;
}

/**
 * Waar de foto in het kader staat, in procenten van dat kader: de cover-uitsnede
 * rond `focus`, maal `zoom` rond hetzelfde punt. Gelijk aan `cropBox` in
 * `lib/imageFocus.ts` op de site; houd ze gelijk.
 */
export function cropBox(
  imageRatio: number,
  frameRatio: number,
  focus: { x: number; y: number },
  zoom: number,
): { left: number; top: number; width: number; height: number } {
  const width = zoom * Math.max(1, imageRatio / frameRatio) * 100;
  const height = zoom * Math.max(1, frameRatio / imageRatio) * 100;
  return { left: focus.x * (100 - width), top: focus.y * (100 - height), width, height };
}

const styles = StyleSheet.create({
  none: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  logo: { width: '42%', maxWidth: 120, aspectRatio: 2, opacity: 0.14 },
  frame: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  // Een vervaagde rand is lichter dan het midden; iets groter verbergt dat.
  fill: { transform: [{ scale: 1.15 }] },
});
