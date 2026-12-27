import { useEffect, useMemo, useState } from 'react';
import type { LineKind, RequestKind } from '../../types';
import {
  lookupService,
  type LookupOption,
  type LookupService,
  type RequestDestination,
} from '../../api/requisitions/LookupService.ts';

/** Loads organisation records once and the catalogue whenever the request type changes. */
export function useLookups(
  kind: RequestKind | '',
  campus: string,
  department: string,
  service: LookupService = lookupService,
  destination: RequestDestination = {},
) {
  const school = destination.shop ? null : destination.school ?? null;
  const shop = destination.shop ?? null;
  const destinationKey = shop ? `shop:${shop}` : school ? `school:${school}` : '';
  const [campuses, setCampuses] = useState<LookupOption[]>([]);
  const [departments, setDepartments] = useState<LookupOption[]>([]);
  const [costCenters, setCostCenters] = useState<LookupOption[]>([]);
  const [catalogueResult, setCatalogueResult] = useState<{
    kind: RequestKind;
    destinationKey: string;
    service: LookupService;
    options: LookupOption[];
    error: string;
  }>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const activeCatalogue = catalogueResult?.kind === kind && catalogueResult.destinationKey === destinationKey &&
    catalogueResult.service === service ? catalogueResult : undefined;
  const catalogueLoading = Boolean(kind && !activeCatalogue);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      service.campuses(),
      service.departments(),
      service.costCenters(),
    ])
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
    const scope = { kind, service, destinationKey };
    // A Goods & services request draws on both catalogues; each option remembers which one.
    const kinds: LineKind[] = kind === 'mixed' ? ['goods', 'services'] : [kind];
    Promise.all(
      kinds.map((lineKind) =>
        service
          .catalogue(lineKind, '', { school, shop })
          .then((options) => options.map((option) => ({ ...option, kind: lineKind }))),
      ),
    )
      .then((lists) => {
        if (!cancelled) setCatalogueResult({ ...scope, options: lists.flat(), error: '' });
      })
      .catch(() => {
        if (!cancelled) setCatalogueResult({ ...scope, options: [], error: "Couldn't load the catalogue." });
      });
    return () => {
      cancelled = true;
    };
  }, [kind, service, school, shop, destinationKey]);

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
    catalogue: kind ? (activeCatalogue?.options ?? []) : [],
    error: activeCatalogue?.error || error,
    loading: loading || catalogueLoading,
  };
}
