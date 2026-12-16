import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CurrentSessionContext } from '../../access/CurrentSessionContext.ts';
import type { WorkActivityEvent } from '../../api/requisitions/requisitions.ts';
import { WorkActivityPanel, WorkActivitySummary, matchesActivity } from './WorkActivity.tsx';

const events: WorkActivityEvent[] = [
  { id: '2', actor_id: 2, actor_name: 'Jane', action: 'Published', subject: 'RFQ', timestamp: '2026-12-15T10:00:00Z' },
  { id: '1', actor_id: 1, actor_name: 'David', action: 'Created', subject: 'RFQ', timestamp: '2026-12-14T10:00:00Z' },
];
const viewer = { id: '1', email: 'david@example.com', name: 'David', roles: ['Procurement Officer'] };

describe('shared request attribution', () => {
  it('retains my earlier work when a colleague performs the latest action', () => {
    render(<CurrentSessionContext.Provider value={viewer}><WorkActivitySummary record={{ work_activity: events }}/></CurrentSessionContext.Provider>);
    expect(screen.getByText(/published by Jane/)).toBeVisible();
    expect(screen.getByText('You also worked on this request')).toBeVisible();
    expect(matchesActivity(events, 'mine', '1')).toBe(true);
    expect(matchesActivity(events, 'mine', '3')).toBe(false);
  });
  it('filters actual actions by me or a colleague without hiding the shared view', async () => {
    const user = userEvent.setup();
    render(<CurrentSessionContext.Provider value={viewer}><WorkActivityPanel record={{ work_activity: events }}/></CurrentSessionContext.Provider>);
    expect(screen.getByText('You (David)')).toBeVisible();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Activity' }), 'mine');
    expect(screen.getByText('RFQ: created')).toBeVisible();
    expect(screen.queryByText('RFQ: published')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Activity' }), '2');
    expect(screen.getByText('RFQ: published')).toBeVisible();
    expect(screen.queryByText('You (David)')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Activity' }), 'all');
    expect(screen.getByText('You (David)')).toBeVisible();
  });
  it('does not guess missing identities or identify anonymous activity as mine', () => {
    const missing = [{ ...events[0], actor_id: null, actor_name: '' }];
    render(<WorkActivityPanel record={{ work_activity: missing }}/>);
    expect(screen.getByText('Person not recorded')).toBeVisible();
    expect(matchesActivity(missing, 'mine')).toBe(false);
  });
  it('relabels the same recorded action when the signed-in user changes', () => {
    const { rerender } = render(<CurrentSessionContext.Provider value={viewer}><WorkActivitySummary record={{ work_activity: events }}/></CurrentSessionContext.Provider>);
    rerender(<CurrentSessionContext.Provider value={{...viewer, id: '2', name: 'Jane'}}><WorkActivitySummary record={{ work_activity: events }}/></CurrentSessionContext.Provider>);
    expect(screen.getByText(/published by You \(Jane\)/)).toBeVisible();
    expect(screen.queryByText('You also worked on this request')).not.toBeInTheDocument();
  });
});
