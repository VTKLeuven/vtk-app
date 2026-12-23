import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, Share, StyleSheet, Text, View, type AlertButton } from 'react-native';

import { IS_EN, t } from '../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';

/**
 * De webversie (app.vtk.be) in de wortel van de app.
 *
 * **`Alert.alert`.** In react-native-web doet dat niets: geen venster, en de knop
 * die je erin zette (Uitschrijven, Verwijderen, Opnieuw) is er nooit. De app
 * gebruikt het honderd keer, voor een bevestiging en voor een fout. Hier komt
 * het als een eigen venster in de stijl van de app, met al zijn knoppen; Escape
 * is Annuleren.
 *
 * **`Share.share`.** De browser kan delen op een telefoon en op sommige laptops
 * (`navigator.share`). Kan het niet, dan staat de tekst op het klembord.
 *
 * **Waar je typt.** De browser tekent een rechthoek rond het invoerveld zelf, en dat staat bij
 * ons vaak zonder rand in een pil of een kaart. Hier krijgt het vlak eromheen de rand, met zijn ronding.
 *
 * En de taal van de pagina staat op `<html lang>`.
 */

type Dialog = { title: string; message?: string; buttons: AlertButton[] };

let push: ((dialog: Dialog) => void) | null = null;
const waiting: Dialog[] = [];

function show(dialog: Dialog) {
  if (push) push(dialog);
  else waiting.push(dialog);
}

Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
  show({ title, message, buttons: buttons && buttons.length > 0 ? buttons : [{ text: 'OK' }] });
};

Share.share = async (content) => {
  const text = 'message' in content && content.message ? content.message : '';
  const url = 'url' in content && content.url ? content.url : undefined;
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: content.title, text, url });
      return { action: Share.sharedAction, activityType: undefined };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return { action: Share.dismissedAction, activityType: undefined };
    }
  }
  try {
    await navigator.clipboard.writeText([text, url].filter(Boolean).join('\n'));
    show({ title: t('Gekopieerd', 'Copied'), message: t('Het staat op je klembord; plak het waar je wil.', 'It is on your clipboard; paste it wherever you like.'), buttons: [{ text: 'OK' }] });
    return { action: Share.sharedAction, activityType: undefined };
  } catch {
    show({ title: t('Delen', 'Share'), message: [text, url].filter(Boolean).join('\n'), buttons: [{ text: 'OK' }] });
    return { action: Share.dismissedAction, activityType: undefined };
  }
};

if (typeof document !== 'undefined') document.documentElement.lang = IS_EN ? 'en' : 'nl';

/** Het vlak waarin je typt: het veld zelf als het een rand heeft, anders het ronde vlak vlak eromheen. Is er geen, dan volstaat de cursor. */
function fieldOf(input: Element): Element | null {
  let element: Element | null = input;
  for (let level = 0; element && level < 3; level += 1) {
    const { borderTopWidth, borderTopLeftRadius } = getComputedStyle(element);
    if (parseFloat(borderTopWidth) > 0 || parseFloat(borderTopLeftRadius) > 0) return element;
    element = element.parentElement;
  }
  return null;
}

if (typeof document !== 'undefined') {
  const typing = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea';
  const sheet = document.createElement('style');
  sheet.textContent = `:is(${typing}):focus { outline: none; } [data-typing] { outline: 2px solid ${COLORS.strong} !important; outline-offset: -1px; }`;
  document.head.appendChild(sheet);
  document.addEventListener('focusin', ({ target }) => {
    if (target instanceof Element && target.matches(typing)) fieldOf(target)?.setAttribute('data-typing', '');
  });
  document.addEventListener('focusout', () => {
    document.querySelectorAll('[data-typing]').forEach((element) => element.removeAttribute('data-typing'));
  });
}

export function WebRoot() {
  const [queue, setQueue] = useState<Dialog[]>(() => waiting.splice(0));

  useEffect(() => {
    push = (dialog) => setQueue((q) => [...q, dialog]);
    return () => {
      push = null;
    };
  }, []);

  const dialog = queue[0];

  useEffect(() => {
    if (!dialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Enkel dit venster: een blad eronder luistert ook naar Escape.
      event.stopPropagation();
      const cancel = dialog.buttons.find((b) => b.style === 'cancel');
      close(cancel ?? (dialog.buttons.length === 1 ? dialog.buttons[0] : undefined));
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  if (!dialog) return null;

  function close(button?: AlertButton) {
    setQueue((q) => q.slice(1));
    button?.onPress?.();
  }

  // Annuleren links, de rest rechts in de volgorde van de app; de laatste is de hoofdknop.
  const ordered = [...dialog.buttons.filter((b) => b.style === 'cancel'), ...dialog.buttons.filter((b) => b.style !== 'cancel')];
  const many = ordered.length > 2;

  return (
    // In een eigen `Modal`: een blad is dat ook, en een venster in de app zelf kwam daarachter.
    <Modal visible transparent animationType="none">
      <View style={styles.backdrop} role="dialog" aria-modal accessibilityLabel={dialog.title}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityElementsHidden onPress={() => undefined} />
        <View style={styles.card}>
          <Text style={styles.title}>{dialog.title}</Text>
          {dialog.message ? <Text style={styles.message}>{dialog.message}</Text> : null}
          <View style={[styles.buttons, many ? styles.buttonsColumn : null]}>
            {ordered.map((button, index) => {
              const main = index === ordered.length - 1 && button.style !== 'cancel';
              const danger = button.style === 'destructive';
              return (
                <Pressable
                  key={`${button.text}-${index}`}
                  accessibilityRole="button"
                  {...({ autoFocus: main } as object)}
                  onPress={() => close(button)}
                  style={(state) => [
                    styles.button,
                    many ? styles.buttonWide : null,
                    danger ? styles.danger : main ? styles.main : styles.ghost,
                    (state as { hovered?: boolean }).hovered ? styles.hover : null,
                  ]}
                >
                  <Text style={[styles.buttonText, danger ? styles.dangerText : main ? styles.mainText : null]}>
                    {button.text ?? 'OK'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
    backgroundColor: 'rgba(10, 15, 31, 0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    padding: SPACING.xl,
    gap: SPACING.md,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    boxShadow: '0 20px 60px rgba(10, 15, 31, 0.25)',
  },
  title: { ...TYPE.sectionTitle, color: COLORS.ink },
  message: { ...TYPE.body, color: COLORS.body },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: SPACING.sm, marginTop: SPACING.sm },
  buttonsColumn: { flexDirection: 'column-reverse', alignItems: 'stretch' },
  button: {
    minHeight: 42,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonWide: { alignSelf: 'stretch' },
  ghost: { backgroundColor: COLORS.wash },
  main: { backgroundColor: COLORS.selected },
  danger: { backgroundColor: COLORS.dangerBg },
  hover: { opacity: 0.85 },
  buttonText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  mainText: { color: COLORS.onSelected },
  dangerText: { color: COLORS.dangerInk },
});
