import { Platform, Switch, type SwitchProps } from 'react-native';

import { COLORS } from '../theme/tokens';

/** In de browser heet de kleur van de knop anders zodra hij aan staat; zonder dit wordt hij groenblauw. */
const WEB_THUMB = Platform.OS === 'web' ? ({ activeThumbColor: COLORS.plate } as object) : null;

/** De schakelaar van de app: geel als hij aan staat, met een witte knop, in elk thema en ook in de browser. */
export function Toggle(props: Omit<SwitchProps, 'trackColor' | 'thumbColor'>) {
  return <Switch {...props} {...WEB_THUMB} trackColor={{ true: COLORS.yellow, false: COLORS.line2 }} thumbColor={COLORS.plate} />;
}
