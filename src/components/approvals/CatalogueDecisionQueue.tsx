import { useEffect, useState } from 'react';
import {
  CATALOGUE_QUEUE_PATH,
  type CatalogueQueueEntry,
} from '../../api/requisitions/catalogueWorkflow.ts';
import { requisitionsApi, type RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { Badge, Button, Card, Drawer } from '../../design-system/index.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { formatDate } from '../../lib/format/index.ts';
import { catalogueWorkItems } from '../../utils/catalogueDecisions.ts';
import { AttachmentPreviewList } from '../Requests/AttachmentPreview.tsx';
import { useRequisitionAttachmentPreviews } from '../Requests/useRequisitionAttachmentPreviews.ts';
import { CatalogueDecisions } from './CatalogueDecisions.tsx';

const reference = (id: number) => `REQ-${String(id).padStart(4, '0')}`;

function RequestDrawer({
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
            <CatalogueDecisions
              record={record}
              onChanged={() => {
                setRevision((value) => value + 1);
                onChanged();
              }}
            />
            {!catalogueWorkItems(record.catalogue_workflow).length && (
              <p role="status" className="text-sm text-muted">
                You have nothing left to decide on this request.
              </p>
            )}
          </>
        )}
      </div>
    </Drawer>
  );
}

/** Catalogue requests waiting for the signed-in person. Hidden when there are none. */
export function CatalogueDecisionQueue() {
  const { records, loading, error, reload } =
    useApiCollection<CatalogueQueueEntry>(CATALOGUE_QUEUE_PATH);
  const [openId, setOpenId] = useState<number | null>(null);
  const waiting = records
    .map((entry) => ({ entry, work: catalogueWorkItems(entry) }))
    .filter(({ work }) => work.length);
  if (!error && !waiting.length && openId === null) return null;

  return (
    <>
      {(error || waiting.length > 0) && (
        <Card as="section" padding="sm" className="mb-5" aria-label="Catalogue requests for you">
          <h2 className="m-0 text-lg font-semibold">Catalogue requests waiting for you</h2>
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
