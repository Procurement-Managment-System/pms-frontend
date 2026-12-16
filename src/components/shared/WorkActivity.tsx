import { useCallback, useId, useMemo, useState } from 'react';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';
import type { WorkActivityEvent } from '../../api/requisitions/requisitions.ts';
import { Select } from '../../design-system/index.ts';
import { formatDateTime } from '../../lib/format/index.ts';

export type WithWorkActivity = { work_activity?: WorkActivityEvent[] };
export function activityPerson(event: WorkActivityEvent, viewer?: string) {
  const name = event.actor_name?.trim() || 'Person not recorded';
  return viewer && event.actor_id != null && String(event.actor_id) === viewer ? `You (${name})` : name;
}
export function matchesActivity(events: WorkActivityEvent[] | undefined, selection: string, viewer?: string) {
  if (selection === 'all') return true;
  const actor = selection === 'mine' ? viewer : selection;
  return Boolean(actor && events?.some(event => event.actor_id != null && String(event.actor_id) === actor));
}
export function useWorkActivityFilter(records: WithWorkActivity[]) {
  const viewer = useCurrentSessionUser()?.id;
  const [selection, setSelection] = useState('all');
  const people = useMemo(() => [...new Map(records.flatMap(record => record.work_activity ?? [])
    .filter(event => event.actor_id != null)
    .map(event => [String(event.actor_id), event.actor_name || 'Person not recorded'])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1])), [records]);
  const matches = useCallback((record: WithWorkActivity) => matchesActivity(record.work_activity, selection, viewer), [selection, viewer]);
  return { selection, setSelection, people, viewer, matches };
}
export function WorkActivityFilter({ filter }: { filter: ReturnType<typeof useWorkActivityFilter> }) {
  const id = useId();
  return <label htmlFor={id} className="flex flex-wrap items-center gap-2 text-xs text-content">Activity
    <Select id={id} value={filter.selection} onChange={event => filter.setSelection(event.target.value)}>
      <option value="all">All team activity</option><option value="mine" disabled={!filter.viewer}>My activity</option>
      {filter.people.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </Select>
  </label>;
}
export function WorkActivitySummary({ record }: { record: WithWorkActivity }) {
  const viewer = useCurrentSessionUser()?.id;
  const event = record.work_activity?.[0];
  if (!event) return <span className="block text-xs text-muted">{record.work_activity ? 'No recorded activity' : 'Activity unavailable'}</span>;
  const mine = matchesActivity(record.work_activity, 'mine', viewer);
  return <span className="block text-xs text-content"><span className="block">{event.subject}: {event.action.toLowerCase()} by {activityPerson(event, viewer)}</span>
    <span className="block text-muted">{formatDateTime(event.timestamp)}</span>
    {mine && String(event.actor_id) !== viewer && <span className="block text-accent">You also worked on this request</span>}
  </span>;
}
export function WorkActivityPanel({ record }: { record: WithWorkActivity }) {
  const records = useMemo(() => [record], [record]);
  const filter = useWorkActivityFilter(records);
  const events = record.work_activity?.filter(event => matchesActivity([event], filter.selection, filter.viewer));
  return <section aria-label="Request activity" className="my-4 rounded-xl border border-line bg-panel p-4 text-content">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="m-0 text-base font-semibold">Request activity</h2><WorkActivityFilter filter={filter}/></div>
    {events?.length ? <ol className="m-0 grid list-none gap-3 p-0">{events.map(event => <li key={event.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-line pb-2 text-sm last:border-0">
      <span><strong>{event.subject}: {event.action.toLowerCase()}</strong><span className="block">{activityPerson(event, filter.viewer)}</span></span>
      <time className="text-xs text-muted" dateTime={event.timestamp}>{formatDateTime(event.timestamp)}</time>
    </li>)}</ol> : <p className="m-0 text-sm text-muted">{events ? 'No recorded activity matches this view.' : 'Activity is unavailable for this record.'}</p>}
  </section>;
}
