import { CLASSIFICATION_OPTIONS as OPTIONS, type RequestClassification } from '../../utils/requisitionFormUtils.ts';
import { labelClass } from '../../config/requisitions/formConfig.ts';

interface RequestClassificationSelectorProps {
  value: RequestClassification | undefined;
  error?: string;
  onChange: (value: Exclude<RequestClassification, ''>) => void;
  className?: string;
}

/** Whether a school request is academic or non-academic: it decides the approver for every line. */
export function RequestClassificationSelector({
  value,
  error,
  onChange,
  className = '',
}: RequestClassificationSelectorProps) {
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
                name="requestClassification"
                value={optionValue}
                checked={selected}
                onChange={() => onChange(optionValue)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'request-classification-error' : undefined}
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
          id="request-classification-error"
          role="alert"
          className="mt-1 text-xs text-rose-600 dark:text-rose-400"
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}
