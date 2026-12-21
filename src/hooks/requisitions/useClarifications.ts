import { useEffect, useState } from 'react';
import { clarificationsApi, type Clarification } from '../../api/requisitions/clarifications.ts';

/** The questions already asked about a saved draft, with their replies. */
export function useClarifications(draftId: number | undefined) {
  const [clarifications, setClarifications] = useState<Clarification[]>([]);

  useEffect(() => {
    if (draftId === undefined) return;
    const controller = new AbortController();
    clarificationsApi
      .list(draftId, controller.signal)
      .then((threads) => {
        if (!controller.signal.aborted) setClarifications(threads);
      })
      .catch(() => {
        /* The draft stays editable; replies are also in the requester's notifications. */
      });
    return () => controller.abort();
  }, [draftId]);

  return [clarifications, setClarifications] as const;
}
