export const inputClass =
  'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-[#353C55] dark:bg-[#20263A] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-950';

const invalidInputClass =
  ' !border-rose-500 focus:!border-rose-500 focus:!ring-rose-100 dark:focus:!ring-rose-950';

export const fieldClass = (invalid: boolean) => (invalid ? inputClass + invalidInputClass : inputClass);

export const labelClass = 'block text-sm font-medium text-slate-700 dark:text-slate-200';

export const sectionClass =
  'rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-[#353C55] dark:bg-[#20263A]';

export const primaryButtonClass =
  'inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50';

export const secondaryButtonClass =
  'inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#454D68] dark:text-slate-200 dark:hover:bg-[#282E43]';

export const CAMPUSES = ['Primary', 'Junior High', 'Secondary', 'Head Office'] as const;

export const CATEGORIES = [
  'Teaching and learning',
  'ICT',
  'Office supplies',
  'Furniture and equipment',
  'Facilities and maintenance',
  'Transport',
  'Catering',
  'Professional services',
  'Other',
] as const;

export const PRIORITIES = [
  { value: 'normal', label: 'Normal' },
  { value: 'flexible', label: 'Flexible' },
  { value: 'emergency', label: 'Emergency' },
] as const;

export const CLARIFICATION_RECIPIENTS = [
  { value: 'procurement', label: 'Procurement Team' },
  { value: 'technical', label: 'Technical Team' },
  { value: 'stores', label: 'Stores Team' },
] as const;

const ugx = new Intl.NumberFormat('en-UG', {
  style: 'currency',
  currency: 'UGX',
  maximumFractionDigits: 0,
});

export const formatUGX = (amount: number) => ugx.format(amount);
