/**
 * Field checks for forms. Each rule returns an error message, or undefined when the value is
 * fine. Rules other than `required` pass an empty value, so optional fields stay optional.
 */
export type Rule<Values> = (value: unknown, values: Values) => string | undefined;

export const isBlank = (value: unknown) =>
  value == null ||
  (typeof value === 'string' && value.trim() === '') ||
  (Array.isArray(value) && value.length === 0);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+\d][\d\s()-]{6,}$/;

export const required =
  <Values>(message = 'This field is required.'): Rule<Values> =>
  (value) =>
    isBlank(value) ? message : undefined;

export const email =
  <Values>(message = 'Enter a valid email address.'): Rule<Values> =>
  (value) =>
    !isBlank(value) && !EMAIL.test(String(value).trim()) ? message : undefined;

export const phone =
  <Values>(message = 'Enter a valid phone number.'): Rule<Values> =>
  (value) =>
    !isBlank(value) && !PHONE.test(String(value).trim()) ? message : undefined;

export const maxLength =
  <Values>(limit: number, message = `Use ${limit} characters or fewer.`): Rule<Values> =>
  (value) =>
    !isBlank(value) && String(value).trim().length > limit ? message : undefined;

export const positiveNumber =
  <Values>(message = 'Enter a number greater than zero.'): Rule<Values> =>
  (value) => {
    if (isBlank(value)) return undefined;
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? undefined : message;
  };

/** For an end date: not earlier than the date in another field (YYYY-MM-DD strings). */
export const notBefore =
  <Values>(field: keyof Values, message = 'Choose a later date.'): Rule<Values> =>
  (value, values) => {
    const start = values[field];
    if (isBlank(value) || isBlank(start)) return undefined;
    return String(value) < String(start) ? message : undefined;
  };

export type Schema<Values> = Partial<Record<keyof Values, Rule<Values>[]>>;
export type FormErrors<Values> = Partial<Record<keyof Values, string>>;

/** Runs every field's rules and keeps the first message per field. */
export function validate<Values>(values: Values, schema: Schema<Values>): FormErrors<Values> {
  const errors: FormErrors<Values> = {};
  for (const name of Object.keys(schema) as (keyof Values)[]) {
    for (const rule of schema[name] ?? []) {
      const message = rule(values[name], values);
      if (message) {
        errors[name] = message;
        break;
      }
    }
  }
  return errors;
}

export const hasErrors = (errors: object) => Object.values(errors).some(Boolean);
