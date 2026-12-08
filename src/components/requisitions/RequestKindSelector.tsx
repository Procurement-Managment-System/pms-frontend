import type { RequestKind } from '../../types';
import { labelClass } from '../../config/requisitions/formConfig.ts';

const OPTIONS: { value: Exclude<RequestKind, ''>; label: string; description: string }[] = [
  { value: 'goods', label: 'Goods', description: 'Equipment, supplies and materials' },
  { value: 'services', label: 'Services', description: 'Repairs, maintenance and expertise' },
  {
    value: 'mixed',
    label: 'Goods & services',
    description: 'Items and the work to install or set them up',
  },
];

interface RequestKindSelectorProps {
  value: RequestKind | '';
  error?: string;
  onChange: (kind: RequestKind) => void;
  /** Which request types to offer; all three by default. */
  kinds?: Exclude<RequestKind, ''>[];
  className?: string;
}

export function RequestKindSelector({
  value,
  error,
  onChange,
  kinds,
  className = '',
}: RequestKindSelectorProps) {
  const options = kinds ? OPTIONS.filter((option) => kinds.includes(option.value)) : OPTIONS;
  return (
    <fieldset className={`requisition-kind ${className}`}>
      <legend className={labelClass}>Request type </legend>
      <div className="requisition-kind-options">
        {options.map(({ value: optionValue, label, description }) => {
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
      {value === 'mixed' && (
        <p className="requisition-kind-note">
          One approval covers the whole request. After approval, goods go to a purchase order and
          services to a contract.
        </p>
      )}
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
