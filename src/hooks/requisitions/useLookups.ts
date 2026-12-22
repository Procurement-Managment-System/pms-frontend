import { useEffect, useMemo, useState } from 'react';
import type { LineKind, RequestKind } from '../../types';
import {
  lookupService,
  type LookupCategory,
  type LookupOption,
  type LookupService,
  type RequestDestination,
} from '../../api/requisitions/LookupService.ts';

/** Loads organisation records once and the catalogue whenever the request type changes. */
export function useLookups(
  kind: RequestKind | '',
  campus: string,
  department: string,
  category: string,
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
  const [categories, setCategories] = useState<LookupCategory[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const nonCatalogue = category === 'Other';
  const activeCatalogue = catalogueResult?.kind === kind && catalogueResult.destinationKey === destinationKey &&
    catalogueResult.service === service ? catalogueResult : undefined;
  const catalogueLoading = Boolean(kind && category !== 'Other' && !activeCatalogue);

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

  // Categories follow the selected school or shop.
  const [categoriesError, setCategoriesError] = useState('');
  useEffect(() => {
    let cancelled = false;
    service
      .categories({ school, shop })
      .then((records) => {
        if (!cancelled) { setCategories(records); setCategoriesError(''); }
      })
      .catch(() => {
        if (!cancelled) setCategoriesError("Couldn't load catalogue categories.");
      });
    return () => {
      cancelled = true;
    };
  }, [service, school, shop]);

  useEffect(() => {
    if (!kind || nonCatalogue) return;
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
  }, [kind, nonCatalogue, service, school, shop, destinationKey]);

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
    categories: categories.filter((item) => item.status === 'Active'),
    catalogue:
      kind && category !== 'Other'
        ? (activeCatalogue?.options ?? [])
        : [],
    error: activeCatalogue?.error || [error, categoriesError].filter(Boolean).join(' '),
    loading: loading || catalogueLoading,
  };
}
