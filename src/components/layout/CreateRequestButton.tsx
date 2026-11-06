import { createContext, useContext } from 'react';
import { LuSquarePen } from 'react-icons/lu';

export const CreateRequestContext = createContext<(() => void) | null>(null);

/** One header action for every workspace, outside page dialogs. */
export function CreateRequestButton({ onClick }: { onClick?: () => void }) {
  const createRequest = useContext(CreateRequestContext);
  const action = onClick ?? createRequest;
  if (!action) return null;
  return (
    <button type="button" className="primary-button header-create-request" onClick={action}>
      <LuSquarePen size={24} aria-hidden="true" />
      Create request
    </button>
  );
}
