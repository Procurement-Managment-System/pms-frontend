export function filterByCampus<T extends { campus: string }>(items: T[], campus: string) {
  return campus ? items.filter((item) => item.campus === campus) : items;
}

export function addUniqueCampus(
  campuses: string[],
  name: string,
): { campuses: string[]; error: '' } | { campuses: null; error: string } {
  const normalized = name.trim();
  if (!normalized) return { campuses: null, error: 'Enter a campus name.' };
  if (campuses.some((campus) => campus.toLowerCase() === normalized.toLowerCase()))
    return { campuses: null, error: 'That campus already exists.' };
  return { campuses: [...campuses, normalized], error: '' };
}
