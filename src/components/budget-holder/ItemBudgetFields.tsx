import type { BudgetUploadOptions, BudgetUploadRow } from '../../api/budgets/submissions.ts';
import { itemBudgetAmount } from '../../utils/budgets/budgetDecimal.ts';
import { SearchableSelect } from '../../design-system/ui/index.ts';

export function ItemBudgetFields({ row, index, schools, sections = [], onChange }: {
  row: BudgetUploadRow;
  index: number;
  schools: NonNullable<BudgetUploadOptions['schools']>;
  sections?: BudgetUploadOptions['sections'];
  onChange: (value: BudgetUploadRow) => void;
}) {
  const schoolId = schools.find((school) => school.code === row.school_code)?.id;
  const schoolSections = sections.filter((section) => section.school_id === schoolId);

  const update = (field: keyof BudgetUploadRow, value: string) => {
    const next = { ...row, [field]: value };
    if (field === 'unit_cost' || field === 'maximum_quantity') {
      const amount = itemBudgetAmount(next.unit_cost || '', next.maximum_quantity || '');
      if (amount) { next.amount = amount; next.source = undefined; }
    }
    onChange(next);
  };
  return <details className="budget-item-fields"><summary>Item limits</summary><div>
    <label>School<SearchableSelect aria-label={`School for item ${index + 1}`} value={row.school_code || ''} onChange={(event) => onChange({ ...row, school_code: event.target.value, section_id: undefined, section_name: undefined })}><option value="">Choose school</option>{schools.map((school) => <option key={school.code} value={school.code}>{school.name}</option>)}</SearchableSelect></label>
    <label>Section
      <SearchableSelect value={row.section_id ?? ''} disabled={!schoolId || row.shared_department} onChange={(event) => {
        const section = schoolSections.find((entry) => String(entry.id) === event.target.value);
        onChange({ ...row, section_id: section?.id, section_name: section?.name });
      }}>
        <option value="">Entire school</option>
        {schoolSections.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}
      </SearchableSelect>
    </label>
    <label><input type="checkbox" checked={Boolean(row.shared_department)} onChange={(event) => {
      onChange({ ...row, shared_department: event.target.checked, section_id: undefined, section_name: undefined });
    }} /> Shared department limit</label>
    {(['item_code', 'category_code', 'unit', 'start_date', 'end_date', 'unit_cost', 'maximum_quantity'] as const).map((field) => <label key={field}>
      {{ item_code: 'Item code', category_code: 'Category code', unit: 'Unit', start_date: 'From', end_date: 'To', unit_cost: 'Unit cost', maximum_quantity: 'Max. quantity' }[field]}
      <input aria-label={`${field.replaceAll('_', ' ')} for item ${index + 1}`} type={field.endsWith('_date') ? 'date' : field === 'unit_cost' || field === 'maximum_quantity' ? 'number' : 'text'}
        min={field === 'unit_cost' ? '0.01' : field === 'maximum_quantity' ? '0.001' : undefined} step={field === 'unit_cost' ? '0.01' : field === 'maximum_quantity' ? '0.001' : undefined}
        value={row[field] || ''} onChange={(event) => update(field, event.target.value)} />
    </label>)}
  </div></details>;
}
