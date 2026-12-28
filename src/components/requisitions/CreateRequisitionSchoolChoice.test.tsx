import { expect, it, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateRequisitionForm } from './CreateRequisitionModal.tsx';

// The requester belongs to two schools (one of them in two sections) and a shop.
let assignments: Array<Record<string, unknown> & { routing_mode: 'catalogue'; campus: string; department: string; department_name: string }> = [
  { routing_mode: 'catalogue' as const, school: 4, campus: 'Greenhill Nursery Buwaate', department: '', department_name: '' },
  { routing_mode: 'catalogue' as const, school: 6, campus: 'Greenhill Primary Kampala', department: '', department_name: '', section: 2, section_name: 'Lower Primary' },
  { routing_mode: 'catalogue' as const, school: 6, campus: 'Greenhill Primary Kampala', department: '', department_name: '', section: 3, section_name: 'Upper Primary' },
  { routing_mode: 'catalogue' as const, shop: 9, shop_name: 'Uniform Shop', campus: '', department: '', department_name: '' },
];
vi.mock('../procurement/useCatalogueCart.ts', () => ({
  useCatalogueCart: () => ({ basket: [], setBasket: vi.fn(), checkoutVersion: 0 }),
}));
vi.mock('../../hooks/requisitions/useRequesterOrganisation.ts', () => ({
  useRequesterOrganisation: () => {
    const [selectedIndex, selectAssignment] = useState(0);
    return {
      organisation: { ...assignments[selectedIndex], message: '', routing_mode: 'catalogue', assignments },
      error: '', assignments, selectedIndex, selectAssignment,
    };
  },
}));
vi.mock('../../hooks/requisitions/useLookups.ts', () => ({
  useLookups: () => ({ campuses: [], departments: [], categories: [], catalogue: [], error: '', loading: false }),
}));
vi.mock('../../api/requisitions/RequisitionService.ts', () => ({
  requisitionService: { saveDraft: vi.fn(), getDraft: vi.fn(), submit: vi.fn(), previewRouting: vi.fn() },
  myRequisitionService: { saveDraft: vi.fn(), getDraft: vi.fn(), submit: vi.fn(), previewRouting: vi.fn() },
}));
vi.mock('../../api/requisitions/requisitions.ts', () => ({ requisitionsApi: { uploadAttachment: vi.fn() } }));
vi.mock('../../api/requisitions/clarifications.ts', () => ({
  clarificationsApi: { list: vi.fn().mockResolvedValue([]), ask: vi.fn() },
}));

it('lets the requester choose among only their own schools, then a section of that school', async () => {
  render(<CreateRequisitionForm onCancel={vi.fn()} />);
  const school = await screen.findByLabelText('School or shop');
  expect(within(school).getAllByRole('option').map((option) => option.textContent)).toEqual([
    'Greenhill Nursery Buwaate', 'Greenhill Primary Kampala', 'Uniform Shop (shop)',
  ]);
  // One assignment in the first school: no section choice.
  expect(screen.queryByLabelText('Organisation assignment')).not.toBeInTheDocument();

  await userEvent.selectOptions(school, 'school:6');
  expect(school).toHaveValue('school:6');
  const sections = screen.getByLabelText('Organisation assignment');
  expect(within(sections).getAllByRole('option').map((option) => option.textContent)).toEqual([
    'Greenhill Primary Kampala / Lower Primary', 'Greenhill Primary Kampala / Upper Primary',
  ]);
});

it('shows the dropdown with the single school a requester belongs to', async () => {
  assignments = [{ routing_mode: 'catalogue' as const, school: 4, campus: 'Greenhill Nursery Buwaate', department: '', department_name: '' }];
  render(<CreateRequisitionForm onCancel={vi.fn()} />);
  const school = await screen.findByLabelText('School or shop');
  expect(school.tagName).toBe('SELECT');
  expect(within(school).getAllByRole('option').map((option) => option.textContent)).toEqual(['Greenhill Nursery Buwaate']);
  expect(school).toHaveValue('school:4');
});

it('asks Academic or Non-academic for a school, but not for a shop', async () => {
  assignments = [
    { routing_mode: 'catalogue' as const, school: 4, campus: 'Greenhill Nursery Buwaate', department: '', department_name: '' },
    { routing_mode: 'catalogue' as const, shop: 9, shop_name: 'Uniform Shop', campus: '', department: '', department_name: '' },
  ];
  render(<CreateRequisitionForm onCancel={vi.fn()} />);
  const destination = await screen.findByLabelText('School or shop');
  expect(screen.getByRole('radio', { name: /^Academic/ })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /^Non-academic/ })).toBeInTheDocument();
  expect(screen.queryByRole('radio', { name: /^Goods/ })).not.toBeInTheDocument();

  await userEvent.selectOptions(destination, 'shop:9');
  expect(screen.queryByRole('radio', { name: /^Academic/ })).not.toBeInTheDocument();
});

it('asks for one of the requester’s departments only on a non-academic school request', async () => {
  const departments = [{ id: 11, name: 'Accounts' }, { id: 12, name: 'Estates' }];
  assignments = [
    { routing_mode: 'catalogue' as const, school: 4, campus: 'Greenhill Nursery Buwaate', department: '', department_name: '', departments },
    { routing_mode: 'catalogue' as const, shop: 9, shop_name: 'Uniform Shop', campus: '', department: '', department_name: '', departments: [] },
  ];
  render(<CreateRequisitionForm onCancel={vi.fn()} />);
  const destination = await screen.findByLabelText('School or shop');
  expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('radio', { name: /^Academic/ }));
  expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('radio', { name: /^Non-academic/ }));
  const department = screen.getByLabelText('Department');
  expect(within(department).getAllByRole('option').map((option) => option.textContent)).toEqual([
    'Choose your department', 'Accounts', 'Estates',
  ]);
  await userEvent.selectOptions(department, '12');
  expect(department).toHaveValue('12');

  await userEvent.click(screen.getByRole('radio', { name: /^Academic/ }));
  expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('radio', { name: /^Non-academic/ }));
  expect(screen.getByLabelText('Department')).toHaveValue('');
  await userEvent.selectOptions(destination, 'shop:9');
  expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();
});
