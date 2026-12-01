import type { ReactNode } from 'react';
import { fieldClass, labelClass, sectionClass } from '../../config/requisitions/formConfig.ts';

export interface FieldControlProps {
  id: string;
  className: string;
  'data-ds': '';
  'aria-invalid': boolean;
  'aria-describedby'?: string;
}

interface FormFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
}

/** Label, control and error message wired together for accessibility. */
export function FormField({ id, label, error, hint, className, children }: FormFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className={`requisition-field ${className || ''}`}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children({
        id,
        className: fieldClass(Boolean(error)),
        'data-ds': '',
        'aria-invalid': Boolean(error),
        'aria-describedby':
          [hint && `${id}-hint`, error && errorId].filter(Boolean).join(' ') || undefined,
      })}
      {hint && (
        <p id={`${id}-hint`} className="requisition-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="requisition-field-error">
          {error}
        </p>
      )}
    </div>
  );
}

interface SectionCardProps {
  step: number;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
  hidden?: boolean;
  children: ReactNode;
}

export function SectionCard({
  title,
  description,
  action,
  className = '',
  hidden,
  children,
}: SectionCardProps) {
  return (
    <section className={`${sectionClass} ${className}`} hidden={hidden} aria-label={title}>
      <div className="requisition-section-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
