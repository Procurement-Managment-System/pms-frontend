import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ContractPreparationForm } from './ContractPreparationForm.tsx';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';

const { generate, addMilestone } = vi.hoisted(() => ({ generate: vi.fn(), addMilestone: vi.fn() }));
vi.mock('../../api/procurement/requisitionContracts.ts', () => ({
  requisitionContractsApi: { generate, addMilestone },
}));

vi.mock('../../hooks/useApiCollection.ts', () => ({
  useApiCollection: () => ({ records: [{ id: 7, name: 'Grace Officer' }], loading: false, error: '' }),
}));

const chooseOfficer = () =>
  fireEvent.change(screen.getByRole('combobox', { name: 'Contract officer' }), { target: { value: '7' } });

const record = {
  id: 142,
  title: 'Science lab refurbishment',
  department_name: 'Science',
  request_type: 'mixed',
  status: 'APPROVED',
  procurement_method: 'single_source',
  procurement_method_display: 'Single source',
  single_source_purchase: { id: 1, supplier: 9, supplier_name: 'Kampala Facility Works Ltd', justification: '' },
  contract_award: { supplier_id: 9 },
  items: [
    { id: 1, catalogue_item: 4, catalogue_item_name: 'Fume hood', item_name: 'Fume hood', quantity: 4, item_type: 'goods', estimated_unit_cost: '2400000' },
    { id: 2, catalogue_item: null, catalogue_item_name: '', custom_name: 'Lab rewiring', custom_details: 'Rewire 2 labs', quantity: 3, unit: 'weeks', item_type: 'services', estimated_unit_cost: '1000000' },
  ],
} as unknown as RequisitionRecord;

const type = (label: RegExp | string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  generate.mockReset();
  addMilestone.mockReset();
  generate.mockResolvedValue({ id: 34, reference: 'CT-2026-00034' });
  addMilestone.mockResolvedValue({ id: 1 });
});

it('includes goods in a whole-award contract and offers a Word draft', () => {
  const whole = { ...record, contract_award: { supplier_id: 9, next_document: 'CONTRACT' as const } };
  render(<ContractPreparationForm record={whole} onCancel={vi.fn()} onSaved={vi.fn()} />);
  expect(screen.getByText('Fume hood')).toBeVisible();
  expect(screen.getByText('Lab rewiring')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Download contract draft' })).toBeEnabled();
  expect(generate).not.toHaveBeenCalled();
});

it('creates the draft contract from the service lines, then adds its milestones', async () => {
  const onSaved = vi.fn();
  render(<ContractPreparationForm record={record} onCancel={vi.fn()} onSaved={onSaved} />);
  expect(screen.getByText(/Its 1 goods line goes to a purchase order/)).toBeVisible();
  expect(screen.queryByText('Fume hood')).not.toBeInTheDocument();
  expect(screen.getAllByText('UGX 3,000,000')).toHaveLength(2);
  expect(screen.getByLabelText(/Contract title/)).toHaveValue('Science lab refurbishment');

  type(/Start date/, '2027-01-11');
  type(/End date/, '2027-02-26');
  type(/Delivery or service location/, 'Science block');
  type(/Contract terms/, 'Test certificate on completion.');
  type(/^Milestone 1/, 'Rewiring complete');
  type('Due date', '2027-02-05');
  type('Amount (UGX)', '3000000');
  const signed = new File(['signed'], 'contract.pdf', { type: 'application/pdf' });
  await userEvent.upload(screen.getByLabelText(/Signed contract document/), signed);
  chooseOfficer();
  await userEvent.click(screen.getByRole('button', { name: 'Review contract' }));
  expect(screen.getByText('Matches the estimated total')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Generate contract' }));

  expect(generate).toHaveBeenCalledWith(142, {
    title: 'Science lab refurbishment',
    description: 'Delivery or service location: Science block',
    start_date: '2027-01-11',
    end_date: '2027-02-26',
    obligations: 'Test certificate on completion.',
    contract_officer: 7,
    file: signed,
  });
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ id: 34, reference: 'CT-2026-00034' }, []));
  expect(addMilestone).toHaveBeenCalledWith(34, {
    title: 'Rewiring complete', due_date: '2027-02-05', amount: '3000000.00', obligation: 'Test certificate on completion.',
  });
});

it('reports a milestone the backend refuses after the contract is saved', async () => {
  addMilestone.mockRejectedValueOnce(new Error('Contract management access is required.'));
  const onSaved = vi.fn();
  render(<ContractPreparationForm record={record} onCancel={vi.fn()} onSaved={onSaved} />);
  type(/Start date/, '2027-01-11');
  type(/End date/, '2027-02-26');
  type(/Delivery or service location/, 'Science block');
  type(/Contract terms/, 'Terms');
  type(/^Milestone 1/, 'Rewiring');
  type('Due date', '2027-02-05');
  type('Amount (UGX)', '3000000');
  await userEvent.upload(screen.getByLabelText(/Signed contract document/), new File(['x'], 'c.pdf'));
  chooseOfficer();
  await userEvent.click(screen.getByRole('button', { name: 'Review contract' }));
  await userEvent.click(screen.getByRole('button', { name: 'Generate contract' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(
    { id: 34, reference: 'CT-2026-00034' },
    ['Milestone “Rewiring” was not added: Contract management access is required.'],
  ));
});

it('rejects milestones due outside the contract period', async () => {
  render(<ContractPreparationForm record={record} onCancel={vi.fn()} onSaved={vi.fn()} />);
  type(/Start date/, '2027-01-11');
  type(/End date/, '2027-02-26');
  type(/Delivery or service location/, 'Science block');
  type(/Contract terms/, 'Terms');
  type(/^Milestone 1/, 'Rewiring');
  type('Due date', '2027-03-30');
  type('Amount (UGX)', '3000000');
  chooseOfficer();
  await userEvent.click(screen.getByRole('button', { name: 'Review contract' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Each milestone must be due within the contract period.');
  expect(screen.queryByRole('button', { name: 'Generate contract' })).not.toBeInTheDocument();
});
