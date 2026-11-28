/**
 * Hoe een WebView afremt na een veeg: zoals een gewone lijst op iOS
 * (`UIScrollView.DecelerationRate.normal`). Zonder deze waarde krijgt hij op iOS
 * 0 mee en stopt scrollen meteen, alsof het vastklikt.
 *
 * Een getal en niet `'normal'`: enkel de iOS-kant van react-native-webview zet
 * dat woord om in 0.998. Op Android gaat het als tekst naar een eigenschap die
 * een getal verwacht, en dan valt de app om zodra de WebView verschijnt
 * ("java.lang.String cannot be cast to java.lang.Double"). Android doet er
 * verder niets mee.
 */
export const WEBVIEW_DECELERATION = 0.998;
