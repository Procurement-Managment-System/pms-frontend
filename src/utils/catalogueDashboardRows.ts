import { CATALOGUE_QUEUE_PATH, type CatalogueQueueEntry } from '../api/requisitions/catalogueWorkflow.ts';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { listRecords } from '../hooks/useApiCollection.ts';
import { requisitionStatus } from '../lib/status/status.ts';
import { catalogueWorkItems } from './catalogueDecisions.ts';

/** A dashboard row: a catalogue request or an older routed request. */
export type DashboardRequest = RequisitionRecord & { catalogue?: boolean };

/** A catalogue queue entry in the row shape dashboards draw; can_review means it waits for you. */
export function catalogueDashboardRow(entry: CatalogueQueueEntry): DashboardRequest {
  const date = entry.submitted_at ?? '';
  return {
    id: entry.id, title: entry.title, status: entry.status, status_display: requisitionStatus(entry.status).label,
    can_review: entry.status === 'SUBMITTED' && catalogueWorkItems(entry).length > 0,
    requester_name: entry.requester_name ?? '', department_name: entry.destination ?? '', items: [],
    estimated_total: entry.total ?? null, created_at: date, updated_at: date, submitted_at: date, catalogue: true,
  } as unknown as DashboardRequest;
}

/**
 * Every request now goes through the catalogue workflow, so a dashboard's requests come from its
 * queue (the one the approval queues show). Older routed requests are added when they load.
 */
export async function withCatalogueRequests(
  legacy: Promise<RequisitionRecord[]>,
  signal?: AbortSignal,
): Promise<DashboardRequest[]> {
  const [catalogue, older] = await Promise.all([
    listRecords<CatalogueQueueEntry>(CATALOGUE_QUEUE_PATH, signal),
    legacy.catch((): RequisitionRecord[] => []),
  ]);
  const rows = catalogue.map(catalogueDashboardRow);
  const ids = new Set(rows.map((row) => row.id));
  return [...rows, ...older.filter((record) => !ids.has(record.id))];
}
