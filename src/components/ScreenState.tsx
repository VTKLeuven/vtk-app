import { StyleSheet, View } from 'react-native';

import { messageFor, type Resource } from '../api/useResource';
import { COLORS } from '../theme/tokens';
import { PageHead } from './PageHead';
import { ErrorState, Loading } from './ui';

/**
 * Een doorklikscherm dat nog niets te tonen heeft: de kop met de terugknop, en
 * eronder de spinner of de fout.
 *
 * **Geef nooit een kale `Loading` of `ErrorState` terug als heel scherm.** De
 * stacks draaien zonder systeemkop, dus zonder `PageHead` staat er geen
 * terugknop: zonder netwerk zat je op iOS vast op "Dat lukte niet", met de tekst
 * onder de statusbalk. Met de kop erbij verspringt het scherm ook niet meer
 * wanneer de gegevens binnenkomen.
 */
export function ScreenState({
  title,
  resource,
  loading = resource.loading,
  label,
}: {
  /** Dezelfde titel als het scherm zelf, of een algemene als die uit de gegevens komt. */
  title: string;
  resource: Pick<Resource<unknown>, 'loading' | 'error' | 'refresh'>;
  /** Enkel wanneer het scherm op meer wacht dan op deze ene ophaling. */
  loading?: boolean;
  /** Wat de schermlezer zegt terwijl er geladen wordt. */
  label?: string;
}) {
  return (
    <View style={styles.root}>
      <PageHead title={title} />
      {loading ? (
        <Loading label={label} />
      ) : (
        <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
});
