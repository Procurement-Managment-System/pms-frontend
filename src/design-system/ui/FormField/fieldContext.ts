import { createContext, useContext } from 'react';

/** What a FormField tells the control inside it, so labels, hints and errors are wired automatically. */
export interface FieldContextValue {
  id: string;
  describedBy?: string;
  invalid: boolean;
  required: boolean;
  disabled: boolean;
}

export const FieldContext = createContext<FieldContextValue | null>(null);

/** Merges the surrounding FormField's wiring with the control's own props. Own props win. */
export function useFieldProps<
  T extends {
    id?: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling';
    required?: boolean;
    disabled?: boolean;
  },
>(props: T & { invalid?: boolean }) {
  const field = useContext(FieldContext);
  const { invalid, ...rest } = props;
  const isInvalid = invalid ?? field?.invalid ?? false;
  const describedBy =
    [field?.describedBy, props['aria-describedby']].filter(Boolean).join(' ') || undefined;
  return {
    ...rest,
    id: props.id ?? field?.id,
    required: props.required ?? field?.required,
    disabled: props.disabled ?? field?.disabled,
    'aria-describedby': describedBy,
    'aria-invalid': isInvalid || undefined,
    invalid: isInvalid,
  };
}
