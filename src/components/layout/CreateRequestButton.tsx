import { createContext, useContext } from 'react';

export const CreateRequestContext = createContext<(() => void) | null>(null);

/** One header action for every workspace, outside page dialogs. */
export function CreateRequestButton({ onClick }: { onClick?: () => void }) {
  const createRequest = useContext(CreateRequestContext);
  const action = onClick ?? createRequest;
  if (!action) return null;
  return (
    <button type="button" className="primary-button header-create-request" onClick={action}>
      +New Request
    </button>
  );
}
