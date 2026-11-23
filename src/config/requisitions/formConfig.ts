import { buttonClasses } from '../../design-system/index.ts';

export const inputClass = 'requisition-input';

const invalidInputClass = ' requisition-input-invalid';

export const fieldClass = (invalid: boolean) =>
  invalid ? inputClass + invalidInputClass : inputClass;

export const labelClass = 'requisition-label';

export const sectionClass = 'requisition-step-section';

export const primaryButtonClass = buttonClasses({ variant: 'primary' });

export const secondaryButtonClass = buttonClasses({ variant: 'outline' });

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
  { value: 'emergency', label: 'Emergency' },
] as const;

export const CLARIFICATION_RECIPIENTS = [
  { value: 'procurement', label: 'Procurement Team' },
  { value: 'technical', label: 'Technical Team' },
  { value: 'stores', label: 'Stores Team' },
] as const;
