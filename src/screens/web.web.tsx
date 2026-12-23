import { useLocalSearchParams, useRouter } from 'expo-router';

import { WebFlow } from '../components/WebFlow';

/**
 * De webversie van `web.tsx`. Een knop opent zo'n pagina al meteen in een nieuw
 * tabblad (`useTabRouter`); dit scherm is er voor wie hier via een link of een
 * vorige pagina belandt, met een knop om ze te openen.
 */
export default function WebScreen() {
  const router = useRouter();
  const { url, title } = useLocalSearchParams<{ url?: string; title?: string }>();
  const target = typeof url === 'string' && /^https:\/\/([a-z0-9-]+\.)*vtk\.be(\/|$)/i.test(url) ? url : 'https://vtk.be';
  return (
    <WebFlow
      url={target}
      title={typeof title === 'string' ? title : 'vtk.be'}
      isDone={() => false}
      onDone={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  );
}
