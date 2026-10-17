import { useEffect, useState } from 'react';
import type { RequestKind } from '../../../types';
import { lookupService, type LookupOption, type LookupService } from '../api/LookupService';

/** Loads departments once and the catalogue whenever Goods/Services changes. */
export function useLookups(kind: RequestKind | '', service: LookupService = lookupService) {
  const [departments, setDepartments] = useState<LookupOption[]>([]);
  const [catalogue, setCatalogue] = useState<LookupOption[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    service
      .departments()
      .then(setDepartments)
      .catch(() => setError("Couldn't load departments."));
  }, [service]);

  useEffect(() => {
    if (!kind) {
      setCatalogue([]);
      return;
    }
    let cancelled = false;
    service
      .catalogue(kind)
      .then((options) => !cancelled && setCatalogue(options))
      .catch(() => !cancelled && setError("Couldn't load the catalogue."));
    return () => {
      cancelled = true;
    };
  }, [kind, service]);

  return { departments, catalogue, error };
}
