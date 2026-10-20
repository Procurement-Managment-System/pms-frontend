import { useEffect, useMemo, useState } from 'react';
import type { RequestKind } from '../../types';
import { lookupService, type LookupOption, type LookupService } from '../../api/requisitions/LookupService.ts';

/** Loads organisation records once and the catalogue whenever Goods/Services changes. */
export function useLookups(
  kind: RequestKind | '',
  campus: string,
  department: string,
  service: LookupService = lookupService,
) {
  const [campuses, setCampuses] = useState<LookupOption[]>([]);
  const [departments, setDepartments] = useState<LookupOption[]>([]);
  const [costCenters, setCostCenters] = useState<LookupOption[]>([]);
  const [catalogue, setCatalogue] = useState<LookupOption[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([service.campuses(), service.departments(), service.costCenters()])
      .then(([campusResult, departmentResult, costCenterResult]) => {
        if (cancelled) return;
        const errors: string[] = [];
        if (campusResult.status === 'fulfilled') setCampuses(campusResult.value);
        else errors.push("Couldn't load campuses.");
        if (departmentResult.status === 'fulfilled') setDepartments(departmentResult.value);
        else errors.push("Couldn't load departments.");
        if (costCenterResult.status === 'fulfilled') setCostCenters(costCenterResult.value);
        else errors.push("Couldn't load cost centres.");
        setError(errors.join(' '));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [service]);

  useEffect(() => {
    if (!kind) return;
    let cancelled = false;
    service
      .catalogue(kind)
      .then((options) => !cancelled && setCatalogue(options))
      .catch(() => !cancelled && setError("Couldn't load the catalogue."));
    return () => {
      cancelled = true;
    };
  }, [kind, service]);

  const campusDepartments = useMemo(
    () => departments.filter((item) => !campus || item.campus === campus),
    [departments, campus],
  );
  const departmentCostCenters = useMemo(
    () =>
      costCenters.filter(
        (item) =>
          (!campus || item.campus === campus) &&
          (!department || String(item.department_id) === department),
      ),
    [costCenters, campus, department],
  );

  return {
    campuses,
    departments: campusDepartments,
    costCenters: departmentCostCenters,
    catalogue: kind ? catalogue : [],
    error,
    loading,
  };
}
