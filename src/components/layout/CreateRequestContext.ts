import { createContext } from 'react';

export const CreateRequestContext = createContext<(() => void) | null>(null);
