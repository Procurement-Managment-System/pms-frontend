import type { RequestKind } from '../../types';
import { labelClass } from '../../config/requisitions/formConfig.ts';

const OPTIONS: { value: RequestKind; label: string; description: string }[] = [
  { value: 'goods', label: 'Goods', description: 'Equipment, supplies and materials' },
  { value: 'services', label: 'Services', description: 'Repairs, maintenance and expertise' },
];

interface RequestKindSelectorProps {
  value: RequestKind | '';
  error?: string;
  onChange: (kind: RequestKind) => void;
  className?: string;
}

export function RequestKindSelector({
  value,
  error,
  onChange,
  className = '',
}: RequestKindSelectorProps) {
  return (
    <fieldset className={`requisition-kind ${className}`}>
      <legend className={labelClass}>Request type </legend>
      <div className="requisition-kind-options">
        {OPTIONS.map(({ value: optionValue, label, description }) => {
          const selected = value === optionValue;
          return (
            <label
              key={optionValue}
              className={`requisition-kind-option ${selected ? 'is-selected' : ''} ${error ? 'is-invalid' : ''}`}
            >
              <input
                type="radio"
                name="requestKind"
                value={optionValue}
                checked={selected}
                onChange={() => onChange(optionValue)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'request-kind-error' : undefined}
              />
              <span>
                <strong>{label}</strong>
                <small>{description}</small>
              </span>
            </label>
          );
        })}
      </div>
      {error && (
        <p
          id="request-kind-error"
          role="alert"
          className="mt-1 text-xs text-rose-600 dark:text-rose-400"
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}
