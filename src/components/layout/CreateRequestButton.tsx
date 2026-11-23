import { createContext, useContext } from 'react';
import { LuFilePlus2 } from 'react-icons/lu';
import { Tooltip } from '../../design-system/index.ts';

export const CreateRequestContext = createContext<(() => void) | null>(null);

/** One header action for every workspace, outside page dialogs. */
export function CreateRequestButton({ onClick }: { onClick?: () => void }) {
  const createRequest = useContext(CreateRequestContext);
  const action = onClick ?? createRequest;
  if (!action) return null;
  return (
    <Tooltip content="Create new request" side="bottom" className="header-create-request-tooltip">
      <button
        type="button"
        className="icon-button header-create-request"
        onClick={action}
        aria-label="Create new request"
      >
        <LuFilePlus2 size={22} aria-hidden="true" />
      </button>
    </Tooltip>
  );
}
