import { formatMoney } from '../lib/format/index.ts';
import type { CataloguePreviewRow as Row } from '../components/system-admin/CataloguePreviewItem.tsx';

const price = (value: unknown) =>
  value === null || value === undefined || value === ''
    ? 'Not set'
    : formatMoney(value as string | number);
const text = (value: unknown) =>
  value === null || value === undefined || value === '' ? 'Not set' : String(value);

const FIELDS: [
  key: keyof NonNullable<Row['baseline']> & keyof Row,
  label: string,
  show: (value: unknown) => string,
][] = [
  ['name', 'Name', text],
  ['category', 'Category', text],
  ['type', 'Type', text],
  ['code', 'Code', text],
  ['unit', 'Unit', text],
  ['unit_price', 'Price', price],
  ['description', 'Description', text],
  ['is_active', 'Status', (value) => (value === false ? 'Inactive' : 'Active')],
];

/** The fields a submitted edit changes, as the reviewer sees them. */
export function catalogueChanges(row: Row) {
  const baseline = row.baseline;
  if (!baseline) return [];
  return FIELDS.flatMap(([key, label, show]) => {
    if (row[key] === undefined) return [];
    const before = show(baseline[key]);
    const after = show(row[key]);
    return before === after ? [] : [{ label, before, after }];
  });
}
