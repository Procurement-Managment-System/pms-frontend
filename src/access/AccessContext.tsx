import type { ReactNode } from 'react';
import { AccessContext, type AccessContextValue } from './context.ts';

export function AccessProvider({
  value,
  children,
}: {
  value: AccessContextValue;
  children: ReactNode;
}) {
  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

