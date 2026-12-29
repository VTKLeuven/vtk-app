export const IS_EN = typeof location !== 'undefined' && new URLSearchParams(location.search).get('taal') === 'en';
export const LANG = IS_EN ? 'en' : 'nl';
export const t = (nl: string, en: string) => (IS_EN ? en : nl);
