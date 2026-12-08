import type { ComponentPropsWithRef } from 'react';

export function Radio(props: Omit<ComponentPropsWithRef<'input'>, 'type' | 'size' | 'className'>) {
  return (
    <input
      type="radio"
      data-ds=""
      className="size-4 cursor-pointer accent-brand-500 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
      {...props}
    />
  );
}
