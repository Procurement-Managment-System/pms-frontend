import { useEffect, useState } from 'react';
import { lookupService, type RequesterOrganisation } from '../../api/requisitions/LookupService.ts';

/** Shared account assignment for catalogue and non-catalogue requisitions. */
export function useRequesterOrganisation(enabled = true) {
  const [organisation, setOrganisation] = useState<RequesterOrganisation | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    lookupService
      .requester()
      .then((value) => {
        if (active) {
          setOrganisation(value);
          setError(value.message);
        }
      })
      .catch(() => {
        if (active) setError('Could not load your school and department. Please reopen the form.');
      });
    return () => {
      active = false;
    };
  }, [enabled]);
  const [selectedIndex, selectAssignment] = useState(0);
  const assignments = organisation?.assignments ?? [];
  const choice = assignments[selectedIndex];
  return {
    organisation:
      organisation && choice
        ? { ...organisation, ...choice, section: choice.section, shop: choice.shop }
        : organisation,
    error,
    assignments,
    selectedIndex,
    selectAssignment,
  };
}
