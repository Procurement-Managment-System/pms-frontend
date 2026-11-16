import { createContext, useContext } from 'react';

export const CreateRequestContext = createContext<(() => void) | null>(null);

/** One header action for every workspace, outside page dialogs. */
export function CreateRequestButton({ onClick, label = '+New Request' }: { onClick?: () => void; label?: string }) {
  const createRequest = useContext(CreateRequestContext);
  const action = onClick ?? createRequest;
  if (!action) return null;
  return (
    <button type="button" className="primary-button header-create-request" onClick={action}>
      {label}
    </button>
  );
}
