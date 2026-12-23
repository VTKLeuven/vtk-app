import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useCurrentTab, useTabRouter } from '../navigation';

/**
 * Naar Tickets › Mijn tickets, en de stapel waar je vandaan komt terug op haar tabscherm. Bleef
 * daar iets op liggen (de betaalde bestelling, of de omleiding hieronder), dan bracht een tik op
 * die tab je telkens opnieuw naar Tickets.
 */
export function useOpenMyTickets(): () => void {
  const router = useRouter();
  const tabRouter = useTabRouter();
  const tab = useCurrentTab();
  return useCallback(() => {
    if (tab !== 'tickets' && router.canDismiss()) router.dismissAll();
    tabRouter.push({ pathname: '/tickets', params: { tab: 'mijne' } });
  }, [router, tabRouter, tab]);
}

/**
 * Het oude adres van "mijn tickets", dat nu een segment van de Tickets-tab is.
 * Zie `bestellen.tsx` ernaast voor waarom deze omleiding er staat.
 */
export default function MijnTicketsRedirect() {
  const open = useOpenMyTickets();
  useFocusEffect(open);
  return null;
}
