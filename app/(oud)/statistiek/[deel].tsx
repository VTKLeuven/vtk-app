// Gemaakt door scripts/genereer-routes.mjs. Pas src/navigation.ts aan.

import { Redirect, useLocalSearchParams } from 'expo-router';

export default function OudAdres() {
  const { deel } = useLocalSearchParams<{ deel: string }>();
  return <Redirect href={`/studies/statistiek/${deel}`} withAnchor />;
}
