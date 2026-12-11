import { useEffect, useState } from 'react';
import { lookupService, type RequesterOrganisation } from '../../api/requisitions/LookupService.ts';

/** Shared account assignment for catalogue and non-catalogue requisitions. */
export function useRequesterOrganisation(enabled = true, workflow: 'legacy' | 'catalogue' = 'catalogue') {
  const [organisation, setOrganisation] = useState<RequesterOrganisation | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    lookupService
      .requester(workflow)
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
  }, [enabled, workflow]);
  const [selectedIndex, selectAssignment] = useState(0);
  const assignments = organisation?.assignments ?? [];
  const choice = assignments[selectedIndex];
  return {
    organisation:
      organisation && choice
        ? {
            ...organisation,
            ...choice,
            section: choice.section,
            section_name: choice.section_name,
            shop: choice.shop,
            shop_name: choice.shop_name,
          }
        : organisation,
    error,
    assignments,
    selectedIndex,
    selectAssignment,
  };
}
