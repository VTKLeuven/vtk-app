import { useEffect } from 'react';
export function useFocusEffect(f: () => void | (() => void)) { useEffect(() => f(), [f]); }
export const useNavigation = () => ({ setOptions() {}, getParent: () => undefined });
export const useRouter = () => ({ canGoBack: () => true, back() {} });
