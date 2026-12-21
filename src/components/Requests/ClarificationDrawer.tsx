import { useEffect, useState } from 'react';
import { clarificationsApi, type Clarification } from '../../api/requisitions/clarifications.ts';
import { Button, Drawer } from '../../design-system/index.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import { ClarificationThread } from './ClarificationThread.tsx';

/** Opens from a notification, for the people asked and for the requester. */
export function ClarificationDrawer({ id, onClose }: { id: number; onClose: () => void }) {
  const [thread, setThread] = useState<Clarification | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    clarificationsApi
      .get(id, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        setThread(next);
        setError('');
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Could not load this question.');
      });
    return () => controller.abort();
  }, [id, revision]);

  return (
    <Drawer
      open
      onClose={onClose}
      title="Clarification"
      description={thread ? `${requestCode(thread.requisition)} · ${thread.requisition_title}` : undefined}
    >
      <div className="grid gap-4 p-5">
        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-danger-text">
            {error}
            <Button size="sm" variant="outline" onClick={() => setRevision((value) => value + 1)}>
              Try again
            </Button>
          </div>
        )}
        {!thread && !error && (
          <p role="status" className="m-0 text-sm text-muted">
            Loading question…
          </p>
        )}
        {thread && (
          <>
            {thread.items.length > 0 && (
              <section>
                <h3 className="m-0 text-sm font-semibold">Requested items</h3>
                <ul className="mb-0 mt-2 list-disc pl-5 text-sm">
                  {thread.items.map((item) => (
                    <li key={item.id}>
                      {item.name} · {item.quantity} {item.unit}
                      {item.specification && (
                        <span className="block whitespace-pre-wrap text-muted">{item.specification}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <ClarificationThread thread={thread} onChanged={setThread} />
          </>
        )}
      </div>
    </Drawer>
  );
}
