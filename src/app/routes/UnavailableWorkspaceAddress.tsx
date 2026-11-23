import { useEffect } from 'react';

import { unavailableWorkspaceMessage } from './workspaceAddress.ts';

export function UnavailableWorkspaceAddress() {
  useEffect(() => {
    window.location.replace('/?pageUnavailable=1');
  }, []);

  return (
    <p className="p-4 text-sm text-[#203468]" role="status">
      {unavailableWorkspaceMessage} Opening your home page.
      {' '}<a className="underline" href="/?pageUnavailable=1">Go to your home page</a>
    </p>
  );
}
