import { useEffect, useMemo, useState } from 'react';
import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import type { LineKind, RequestKind } from '../../types';
import {
  lookupService,
  type LookupCategory,
  type LookupOption,
  type LookupService,
} from '../../api/requisitions/LookupService.ts';

/** Loads organisation records once and the catalogue whenever the request type changes. */
export function useLookups(
  kind: RequestKind | '',
  campus: string,
  department: string,
  category: string,
  service: LookupService = lookupService,
) {
  const [campuses, setCampuses] = useState<LookupOption[]>([]);
  const [departments, setDepartments] = useState<LookupOption[]>([]);
  const [costCenters, setCostCenters] = useState<LookupOption[]>([]);
  const [catalogueResult, setCatalogueResult] = useState<{
    kind: RequestKind;
    category: string;
    service: LookupService;
    options: LookupOption[];
    error: string;
  }>();
  const [categories, setCategories] = useState<LookupCategory[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const activeCatalogue = catalogueResult?.kind === kind && catalogueResult.category === category &&
    catalogueResult.service === service ? catalogueResult : undefined;
  const catalogueLoading = Boolean(kind && category !== 'Other' && !activeCatalogue);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      service.campuses(),
      service.departments(),
      service.costCenters(),
      service.categories(),
    ])
      .then(([campusResult, departmentResult, costCenterResult, categoriesResult]) => {
        if (cancelled) return;
        const errors: string[] = [];
        if (campusResult.status === 'fulfilled') setCampuses(campusResult.value);
        else errors.push("Couldn't load campuses.");
        if (departmentResult.status === 'fulfilled') setDepartments(departmentResult.value);
        else errors.push("Couldn't load departments.");
        if (costCenterResult.status === 'fulfilled') setCostCenters(costCenterResult.value);
        else errors.push("Couldn't load cost centres.");
        if (categoriesResult.status === 'fulfilled') setCategories(categoriesResult.value);
        else errors.push("Couldn't load catalogue categories.");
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
    if (!kind || category === 'Other') return;
    let cancelled = false;
    const scope = { kind, category, service };
    // A Goods & services request draws on both catalogues; each option remembers which one.
    const kinds: LineKind[] = kind === 'mixed' ? ['goods', 'services'] : [kind];
    Promise.all(
      kinds.map((lineKind) =>
        service
          .catalogue(lineKind, category)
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
  }, [kind, category, service]);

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
        ? (activeCatalogue?.options ?? []).filter((item) => !category || catalogueCategories(item).includes(category))
        : [],
    error: activeCatalogue?.error || error,
    loading: loading || catalogueLoading,
  };
}
