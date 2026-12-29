import { createContext, useContext } from 'react';
/** In de proefpagina is het scherm de telefoon, niet het venster. */
export const Maat = createContext({ width: 390, height: 780 });
export const useScreenSize = () => useContext(Maat);
export const useWide = () => false;
export const useHeadFrame = () => null;
