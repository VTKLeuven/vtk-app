/* eslint-disable import/no-unresolved -- react-native-web komt uit de site, zie bouw.mjs */
export * from 'react-native-web';
export const TurboModuleRegistry = { get: () => null, getEnforcing: () => ({}) };
export const codegenNativeComponent = (n) => n;
export const codegenNativeCommands = () => ({});
