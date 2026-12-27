import { useEffect, useState } from 'react';
import {
  CATALOGUE_QUEUE_PATH,
  type CatalogueQueueEntry,
} from '../../api/requisitions/catalogueWorkflow.ts';
import { requisitionsApi, type RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { Badge, Button, Card, Drawer } from '../../design-system/index.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { catalogueWorkItems } from '../../utils/catalogueDecisions.ts';
import { lineAmountText, requisitionLinesTotal } from '../../utils/requisitionAmounts.ts';
import { AttachmentPreviewList } from '../Requests/AttachmentPreview.tsx';
import { useRequisitionAttachmentPreviews } from '../Requests/useRequisitionAttachmentPreviews.ts';
import { CatalogueDecisions } from './CatalogueDecisions.tsx';
import { CurrentHolder } from '../Requests/CurrentHolder.tsx';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';

const reference = (id: number) => `REQ-${String(id).padStart(4, '0')}`;

/** Where the request's groups are, in words, for someone only following it. */
function stageText(workflow: RequisitionRecord['catalogue_workflow']) {
  const statuses = new Set((workflow?.groups ?? []).map((group) => group.status));
  if (statuses.has('REVIEW')) return 'Some items are in review.';
  if (statuses.has('PENDING')) return 'Waiting for the school or shop approver.';
  if (statuses.has('RETURNED')) return 'Returned to the requester for correction.';
  if (statuses.size && [...statuses].every((status) => status === 'APPROVED' || status === 'REJECTED'))
    return statuses.has('APPROVED') ? 'Approved.' : 'Rejected.';
  return '';
}

export function RequestDrawer({
  id,
  onClose,
  onChanged,
}: {
  id: number;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [record, setRecord] = useState<RequisitionRecord | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const { previews, downloadAttachment } = useRequisitionAttachmentPreviews(
    record?.attachments,
    false,
  );

  useEffect(() => {
    const controller = new AbortController();
    requisitionsApi
      .getVisible(id, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        setRecord(next);
        setError('');
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Could not load this request.');
      });
    return () => controller.abort();
  }, [id, revision]);

  const place = record
    ? [record.campus, record.section_name, record.shop_name].filter(Boolean).join(' · ')
    : '';
  return (
    <Drawer open size="lg" onClose={onClose} title={record?.title || reference(id)} description={reference(id)}>
      <div className="grid gap-4">
        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-danger-text">
            {error}
            <Button size="sm" variant="outline" onClick={() => setRevision((value) => value + 1)}>
              Try again
            </Button>
          </div>
        )}
        {!record && !error && (
          <p role="status" className="text-sm text-muted">
            Loading request…
          </p>
        )}
        {record && (
          <>
            <dl className="m-0 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted">Requested by</dt>
                <dd className="m-0">{record.requester_name || 'Requester'}</dd>
              </div>
              {place && (
                <div>
                  <dt className="text-muted">For</dt>
                  <dd className="m-0">{place}</dd>
                </div>
              )}
              <div>
                <dt className="text-muted">Needed by</dt>
                <dd className="m-0">{formatDate(record.required_date)}</dd>
              </div>
              {record.justification && (
                <div className="sm:col-span-2">
                  <dt className="text-muted">Justification</dt>
                  <dd className="m-0 whitespace-pre-wrap">{record.justification}</dd>
                </div>
              )}
              {record.is_emergency && (
                <div className="sm:col-span-2">
                  <dt className="text-muted">Emergency reason</dt>
                  <dd className="m-0 whitespace-pre-wrap">{record.emergency_justification}</dd>
                </div>
              )}
            </dl>
            {Boolean(record.attachments?.length) && (
              <section>
                <h3 className="text-sm font-semibold">Supporting documents</h3>
                <AttachmentPreviewList files={previews} onDownload={downloadAttachment} />
              </section>
            )}
            <CurrentHolder record={record} />
            <CatalogueDecisions
              record={record}
              onChanged={() => {
                setRevision((value) => value + 1);
                onChanged();
              }}
            />
            {!catalogueWorkItems(record.catalogue_workflow).length && (
              <>
                {/* With nothing to decide, the decision cards (which list their lines) are absent. */}
                {record.items.length > 0 && (
                  <section aria-label="Items">
                    <h3 className="m-0 text-sm font-semibold">Items</h3>
                    <ul className="m-0 mt-2 grid list-none gap-2 p-0 text-sm">
                      {record.items.map((line, index) => (
                        <li key={line.id ?? index} className="rounded-lg border border-line p-3">
                          <strong>{line.item_name || line.catalogue_item_name || 'Item'}</strong>
                          {' · '}{line.quantity} {line.unit}{record.prices_hidden ? '' : ` · ${lineAmountText(line)}`}
                          {line.notes && <span className="block whitespace-pre-wrap text-muted">{line.notes}</span>}
                        </li>
                      ))}
                    </ul>
                    {!record.prices_hidden && <p className="m-0 mt-2 text-sm font-semibold">
                      Total: {requisitionLinesTotal(record.items) == null ? 'Value not set' : formatMoney(requisitionLinesTotal(record.items) ?? 0)}
                    </p>}
                  </section>
                )}
                <p role="status" className="m-0 text-sm text-muted">
                  {stageText(record.catalogue_workflow)} You have nothing to decide on this request.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </Drawer>
  );
}

/**
 * Catalogue requests waiting for the signed-in person. Hidden when there are none.
 * With `showFollowing`, also lists other people's requests they can only follow
 * (for a reviewer: requests in their scope that need no review from them).
 */
export function CatalogueDecisionQueue({ showFollowing = false }: { showFollowing?: boolean } = {}) {
  const { records, loading, error, reload } =
    useApiCollection<CatalogueQueueEntry>(CATALOGUE_QUEUE_PATH);
  const session = useCurrentSessionUser();
  const [openId, setOpenId] = useState<number | null>(null);
  const entries = records.map((entry) => ({ entry, work: catalogueWorkItems(entry) }));
  const waiting = entries.filter(({ work }) => work.length);
  const following = showFollowing
    ? entries.filter(({ entry, work }) => !work.length && String(entry.requester) !== session?.id)
    : [];
  if (!error && !waiting.length && !following.length && openId === null) return null;

  return (
    <>
      {(error || waiting.length > 0) && (
        <Card as="section" padding="sm" className="mb-5" aria-label="Pending requisition approvals">
          <h2 className="m-0 flex items-center gap-2 text-lg font-semibold">
            Pending requisition approvals
            {waiting.length > 0 && <Badge>{waiting.length}</Badge>}
          </h2>
          <p className="m-0 mt-1 text-sm text-muted">Requisitions waiting for your review or approval.</p>
          {error && (
            <div role="alert" className="mt-2 flex flex-wrap items-center gap-3 text-sm text-danger-text">
              {error}
              <Button size="sm" variant="outline" disabled={loading} onClick={reload}>
                Try again
              </Button>
            </div>
          )}
          <ul className="m-0 mt-3 grid list-none gap-2 p-0">
            {waiting.map(({ entry, work }) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-3"
              >
                <div className="min-w-0">
                  <strong>
                    {reference(entry.id)} · {entry.title || 'Untitled request'}
                  </strong>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {work.map((item) => (
                      <Badge key={item.key}>{item.title}</Badge>
                    ))}
                  </div>
                </div>
                <Button
                  size="sm"
                  aria-label={`Open ${reference(entry.id)}`}
                  onClick={() => setOpenId(entry.id)}
                >
                  Open
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {following.length > 0 && (
        <Card as="section" padding="sm" className="mb-5" aria-label="Catalogue requests you can follow">
          <h2 className="m-0 text-lg font-semibold">Catalogue requests you can follow</h2>
          <p className="m-0 mt-1 text-sm text-muted">
            In your school or shop, with nothing for you to decide right now.
          </p>
          <ul className="m-0 mt-3 grid list-none gap-2 p-0">
            {following.map(({ entry }) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-3"
              >
                <div className="min-w-0">
                  <strong>
                    {reference(entry.id)} · {entry.title || 'Untitled request'}
                  </strong>
                  <div className="mt-1">
                    <Badge>{entry.status.replaceAll('_', ' ').toLowerCase()}</Badge>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={`View ${reference(entry.id)}`}
                  onClick={() => setOpenId(entry.id)}
                >
                  View
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {openId !== null && (
        <RequestDrawer
          key={openId}
          id={openId}
          onClose={() => setOpenId(null)}
          onChanged={reload}
        />
      )}
    </>
  );
}
