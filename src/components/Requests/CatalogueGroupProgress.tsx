import { useState, type FormEvent } from 'react';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import {
  correctCatalogueGroup,
  type CatalogueApprovalGroup,
} from '../../api/requisitions/catalogueWorkflow.ts';
import { Button, Card, Drawer, Input, Textarea } from '../../design-system/index.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import { classificationLabel } from '../../utils/catalogueRouting.ts';

export function CatalogueGroupProgress({
  record,
  onChanged,
  onOpenRequest,
}: {
  record: RequisitionRecord;
  onChanged?: () => void;
  /** Opens the follow-on request, where its order and delivery are tracked. */
  onOpenRequest?: (id: number) => void;
}) {
  const [editing, setEditing] = useState<CatalogueApprovalGroup | null>(null);
  const [lines, setLines] = useState<RequisitionRecord['items']>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const workflow = record.catalogue_workflow;
  if (!workflow?.groups.length) return null;
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing || busy) return;
    setBusy(true);
    setError('');
    try {
      await correctCatalogueGroup(
        editing.id,
        editing.revision,
        lines.map((line) => ({
          id: line.id,
          catalogue_item: line.catalogue_item,
          item_type: line.item_type,
          quantity: line.quantity,
          unit: line.unit,
          notes: line.notes ?? '',
          purpose: line.purpose ?? '',
          requested_classification: line.requested_classification ?? '',
          estimated_unit_cost: line.estimated_unit_cost ?? line.unit_price ?? null,
        })),
      );
      setEditing(null);
      onChanged?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not resubmit this group.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Card as="section" padding="sm" aria-label="Catalogue request progress">
        <h2 className="text-lg font-semibold">Review and approval groups</h2>
        <div className="mt-3 grid gap-3">
          {workflow.groups.map((group) => (
            <article key={group.id} className="rounded-lg border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">
                  {classificationLabel({ procurement_class: group.procurement_class })}
                </h3>
                <span className="text-sm">{group.status.replaceAll('_', ' ')}</span>
              </div>
              <ul className="mt-2 list-disc pl-5 text-sm">
                {record.items
                  .filter((line) => group.line_ids.includes(line.id))
                  .map((line) => (
                    <li key={line.id}>{line.item_name || line.catalogue_item_name}</li>
                  ))}
              </ul>
              {workflow.review_tasks
                .filter((task) => task.group === group.id && task.status !== 'CANCELLED')
                .map((task) => (
                  <p key={task.id} className="mt-2 text-sm text-muted">
                    {task.status === 'CLAIMED' && task.claimed_by_name
                      ? `Review claimed by ${task.claimed_by_name}`
                      : task.status === 'OPEN' || (task.status === 'CLAIMED' && !task.claimed_by_name)
                        ? 'Awaiting reviewer claim'
                        : `Review: ${task.status.toLowerCase()}${task.claimed_by_name ? ` · ${task.claimed_by_name}` : ''}`}
                  </p>
                ))}
              {group.status === 'PENDING' && (
                <p className="mt-2 text-sm text-muted">
                  {group.claimed_by_name ? `Approval claimed by ${group.claimed_by_name}` : 'Awaiting approver claim'}
                </p>
              )}
              {group.reason && <p className="mt-2 whitespace-pre-wrap text-sm">{group.reason}</p>}
              {group.fulfilment_request && (
                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                  <span>Ready for procurement · {requestCode(group.fulfilment_request)}</span>
                  {onOpenRequest && (
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Track ${requestCode(group.fulfilment_request)}`}
                      onClick={() => onOpenRequest(group.fulfilment_request!)}
                    >
                      Track order
                    </Button>
                  )}
                </div>
              )}
              {group.can_correct && (
                <Button
                  className="mt-3"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditing(group);
                    setLines(
                      record.items
                        .filter((line) => group.line_ids.includes(line.id))
                        .map((line) => ({ ...line })),
                    );
                    setError('');
                  }}
                >
                  Correct returned items
                </Button>
              )}
            </article>
          ))}
        </div>
        {workflow.higher_approvals.map((stage) => (
          <p key={stage.id} className="mt-3 text-sm">
            {stage.name}: {stage.status.toLowerCase()}
          </p>
        ))}
      </Card>
      {editing && (
        <Drawer
          open
          onClose={() => {
            if (!busy) setEditing(null);
          }}
          title="Correct returned items"
          footer={
            <>
              <Button variant="outline" disabled={busy} onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" form="catalogue-group-correction" disabled={busy}>
                {busy ? 'Resubmitting…' : 'Resubmit this group'}
              </Button>
            </>
          }
        >
          <form id="catalogue-group-correction" className="grid gap-4 p-5" onSubmit={save}>
            <p className="text-sm">
              {editing.reason || 'Correct these items. The approved groups keep their decisions.'}
            </p>
            {error && (
              <p role="alert" className="text-sm">
                {error}
              </p>
            )}
            {lines.map((line, index) => (
              <fieldset
                key={line.id}
                disabled={busy}
                className="grid gap-2 rounded-lg border border-line p-3"
              >
                <legend className="font-semibold">
                  {line.item_name || line.catalogue_item_name}
                </legend>
                <label className="grid gap-1 text-sm">
                  {line.item_type === 'services' ? 'Duration' : 'Quantity'}
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={line.quantity}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry, i) =>
                          i === index ? { ...entry, quantity: Number(event.target.value) } : entry,
                        ),
                      )
                    }
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Specifications / scope
                  <Textarea
                    rows={3}
                    maxLength={10000}
                    required
                    value={line.notes ?? ''}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry, i) =>
                          i === index ? { ...entry, notes: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                </label>
                {line.requested_classification && (
                  <label className="grid gap-1 text-sm">
                    Intended use
                    <Textarea
                      rows={2}
                      maxLength={10000}
                      required
                      value={line.purpose ?? ''}
                      onChange={(event) =>
                        setLines((current) =>
                          current.map((entry, i) =>
                            i === index ? { ...entry, purpose: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                  </label>
                )}
              </fieldset>
            ))}
          </form>
        </Drawer>
      )}
    </>
  );
}
