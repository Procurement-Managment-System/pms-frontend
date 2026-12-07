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
  const [catalogue, setCatalogue] = useState<LookupOption[]>([]);
  const [categories, setCategories] = useState<LookupCategory[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [catalogueLoading, setCatalogueLoading] = useState(false);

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
    if (!kind || category === 'Other') {
      setCatalogue([]);
      setCatalogueLoading(false);
      return;
    }
    let cancelled = false;
    setCatalogue([]);
    setCatalogueLoading(true);
    // A Goods & services request draws on both catalogues; each option remembers which one.
    const kinds: LineKind[] = kind === 'mixed' ? ['goods', 'services'] : [kind];
    Promise.all(
      kinds.map((lineKind) =>
        service
          .catalogue(lineKind, category)
          .then((options) => options.map((option) => ({ ...option, kind: lineKind }))),
      ),
    )
      .then((lists) => !cancelled && setCatalogue(lists.flat()))
      .catch(() => !cancelled && setError("Couldn't load the catalogue."))
      .finally(() => !cancelled && setCatalogueLoading(false));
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
        ? catalogue.filter((item) => !category || catalogueCategories(item).includes(category))
        : [],
    error,
    loading: loading || catalogueLoading,
  };
}
