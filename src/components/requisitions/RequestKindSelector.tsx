import type { IconType } from 'react-icons';
import { LuPackage, LuWrench } from 'react-icons/lu';
import type { RequestKind } from '../../types';
import { labelClass } from '../../config/requisitions/formConfig.ts';

const OPTIONS: { value: RequestKind; label: string; description: string; Icon: IconType }[] = [
  { value: 'goods', label: 'Goods', description: 'Equipment, supplies and materials', Icon: LuPackage },
  { value: 'services', label: 'Services', description: 'Repairs, maintenance and expertise', Icon: LuWrench },
];

interface RequestKindSelectorProps {
  value: RequestKind | '';
  error?: string;
  onChange: (kind: RequestKind) => void;
  className?: string;
}

const cardState = (selected: boolean, invalid: boolean) => {
  if (selected) return 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500 dark:bg-indigo-950/40';
  if (invalid) return 'border-rose-500 hover:border-rose-600';
  return 'border-slate-200 hover:border-slate-300 dark:border-[#353C55] dark:hover:border-slate-500';
};

export function RequestKindSelector({ value, error, onChange, className = '' }: RequestKindSelectorProps) {
  return (
    <fieldset className={`mt-5 ${className}`}>
      <legend className={labelClass}>Request type </legend>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {OPTIONS.map(({ value: optionValue, label, description, Icon }) => {
          const selected = value === optionValue;
          return (
            <label
              key={optionValue}
              className={`relative flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-left transition focus-within:ring-2 focus-within:ring-indigo-400 ${cardState(selected, Boolean(error))}`}
            >
              <input
                className="sr-only"
                type="radio"
                name="requestKind"
                value={optionValue}
                checked={selected}
                onChange={() => onChange(optionValue)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'request-kind-error' : undefined}
              />
              <Icon size={23} className="shrink-0 text-indigo-600 dark:text-indigo-300" />
              <span className="flex-1">
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">{label}</span>
                <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{description}</span>
              </span>
              <span
                aria-hidden="true"
                className={`h-4 w-4 rounded-full border-2 ${
                  selected
                    ? 'border-indigo-600 bg-indigo-600 ring-2 ring-indigo-200 dark:ring-indigo-900'
                    : 'border-slate-300 dark:border-slate-500'
                }`}
              />
            </label>
          );
        })}
      </div>
      {error && (
        <p id="request-kind-error" role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </fieldset>
  );
}
