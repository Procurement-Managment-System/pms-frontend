import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FinanceApprovalQueuePage } from './FinanceApprovalQueuePage.tsx';
import { requisitionsApi } from '../api/requisitions/requisitions.ts';

vi.mock('../components/budget-holder/BudgetSubmissions.tsx', () => ({
  BudgetSubmissions: () => <section aria-label="Budget submissions">Budgets for review</section>,
}));

describe('FinanceApprovalQueuePage', () => {
  it('lets Finance review submitted budgets as well as requests', async () => {
    vi.spyOn(requisitionsApi, 'listForReview').mockResolvedValue([]);
    render(<FinanceApprovalQueuePage />);
    // Budgets reach Finance before the CFO, so Finance needs them on its queue.
    expect(await screen.findByRole('region', { name: 'Budget submissions' })).toBeVisible();
  });
});
