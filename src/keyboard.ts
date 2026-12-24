import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

/**
 * Hoeveel het klavier onderaan het scherm inneemt, nul wanneer het weg is.
 *
 * Voor een blad dat van onder opkomt (`SlideSheet`): dat ligt in een eigen
 * `Modal`, en daar schuift niets vanzelf mee als het klavier opkomt. Zet deze
 * hoogte bij de `paddingBottom` van het blad, dan groeit het er net genoeg mee
 * naar boven zodat het tekstveld erboven blijft.
 *
 * `KeyboardAvoidingView` stond in de scanner eerst en deed te veel: die duwt het
 * hele paneel omhoog en liet het bij het openen al opengeklapt staan nog voor er
 * iemand tikte.
 *
 * `willChangeFrame` op iOS omdat het klavier daar animeert en we mee willen
 * bewegen; op Android bestaat dat event niet en is `didShow` het juiste moment.
 */
export function useKeyboardInset() {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(
      ios ? 'keyboardWillChangeFrame' : 'keyboardDidShow',
      ({ endCoordinates: end }) =>
        // Op iOS komt dit event ook als het klavier weggaat, met zijn volle hoogte maar onder het scherm:
        // enkel wat er echt van te zien is, telt. Anders bleef er onderaan een blad een lege strook staan.
        setInset(ios ? Math.max(0, Math.min(end.height, Dimensions.get('screen').height - end.screenY)) : end.height),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setInset(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return inset;
}
