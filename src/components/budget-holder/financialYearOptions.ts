export type FinancialYearOption = { id: number; name: string };

function yearNumber(name: string) {
  return Number(name.match(/\d{4}/)?.[0] ?? 0);
}

export function newestFinancialYearsFirst<T extends FinancialYearOption>(years: T[]) {
  return [...years].sort((left, right) =>
    yearNumber(right.name) - yearNumber(left.name) || right.id - left.id,
  );
}
