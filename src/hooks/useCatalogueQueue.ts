import { createContext, useContext, useEffect } from 'react';
import { CATALOGUE_QUEUE_PATH, type CatalogueQueueEntry } from '../api/requisitions/catalogueWorkflow.ts';
import { catalogueDestination, catalogueWorkItems, hasCatalogueDecisions } from '../utils/catalogueDecisions.ts';
import { useApiCollection } from './useApiCollection.ts';

type Queue = ReturnType<typeof useApiCollection<CatalogueQueueEntry>>;
export const CatalogueQueueContext = createContext<Queue | null>(null);

export function useCatalogueQueue() {
  const shared = useContext(CatalogueQueueContext);
  const local = useApiCollection<CatalogueQueueEntry>(CATALOGUE_QUEUE_PATH, !shared);
  return shared ?? local;
}

export function useApprovalNavigation(role: string, page: string) {
  const destination = catalogueDestination(role);
  const queue = useApiCollection<CatalogueQueueEntry>(CATALOGUE_QUEUE_PATH, !!destination);
  const { reload } = queue;
  useEffect(() => {
    if (!destination) return;
    window.addEventListener('focus', reload);
    const timer = window.setInterval(() => {
      if (!document.hidden) reload();
    }, 60000);
    return () => {
      window.removeEventListener('focus', reload);
      window.clearInterval(timer);
    };
  }, [destination, reload]);
  useEffect(() => {
    if (hasCatalogueDecisions(role, page)) reload();
  }, [role, page, reload]);
  const count = destination ? queue.records.filter(entry => catalogueWorkItems(entry).length > 0).length : 0;
  return { queue: destination ? queue : null, badges: destination ? { [destination]: count } : {} };
}
