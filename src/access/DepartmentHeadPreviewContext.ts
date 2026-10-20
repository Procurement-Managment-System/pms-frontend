import { createContext, useContext, type ReactNode } from 'react';

export const DepartmentHeadPreviewContext = createContext<ReactNode>(null);

export function useDepartmentHeadPreviewControl() {
  return useContext(DepartmentHeadPreviewContext);
}
