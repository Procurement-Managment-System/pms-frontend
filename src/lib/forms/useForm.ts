import { useCallback, useState, type ChangeEvent, type FormEvent } from 'react';
import { hasErrors, validate, type FormErrors, type Schema } from './rules.ts';

type FieldElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * Form values, field errors and submit handling in one place.
 *
 * - Errors appear after the first submit attempt, then update as the person types.
 * - On a failed submit, focus moves to the first field with an error (found by its `name`).
 * - `field(name)` gives `name`, `value` and `onChange` for an Input, Select or Textarea;
 *   pair it with `errors[name]` on the FormField.
 */
export function useForm<Values extends Record<string, unknown>>(
  initial: Values,
  schema: Schema<Values> = {},
) {
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const errors: FormErrors<Values> = submitted ? validate(values, schema) : {};

  const setValue = useCallback(<K extends keyof Values>(name: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const field = <K extends keyof Values & string>(name: K) => ({
    name,
    value: (values[name] ?? '') as string,
    onChange: (event: ChangeEvent<FieldElement>) => setValue(name, event.target.value as Values[K]),
  });

  const handleSubmit =
    (onValid: (values: Values) => void | Promise<void>) => (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setSubmitted(true);
      const found = validate(values, schema);
      if (hasErrors(found)) {
        const first = Object.keys(schema).find((name) => found[name as keyof Values]);
        const element = first ? event.currentTarget.elements.namedItem(first) : null;
        if (element instanceof HTMLElement) element.focus();
        return;
      }
      return onValid(values);
    };

  const reset = (next: Values = initial) => {
    setValues(next);
    setSubmitted(false);
  };

  return { values, errors, setValue, field, handleSubmit, reset };
}
