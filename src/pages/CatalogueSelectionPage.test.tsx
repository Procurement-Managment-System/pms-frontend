import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CatalogueSelectionPage } from './CatalogueSelectionPage.tsx';
import {
  CatalogueCartButton,
  CatalogueCartProvider,
} from '../components/procurement/CatalogueCart.tsx';

vi.mock('../hooks/useApiCollection.ts', () => ({
  useApiCollection: (path: string) => ({
    records: path.startsWith('/api/catalogue/items/')
      ? [
          {
            id: 1,
            name: 'Adhesive tape',
            description: 'Clinic supplies',
            category: 'Medical',
            type: 'goods',
            unit: 'Roll',
            is_active: true,
          },
          {
            id: 2,
            name: 'Cleaning service',
            description: 'School cleaning',
            category: 'Services',
            type: 'services',
            unit: 'Day',
            is_active: true,
          },
        ]
      : [],
    loading: false,
    error: '',
    busy: false,
    reload: vi.fn(),
  }),
}));

beforeEach(() => sessionStorage.clear());
function setup() {
  const other = vi.fn(),
    checkout = vi.fn();
  render(
    <CatalogueCartProvider owner="catalogue-test">
      <CatalogueCartButton onCheckout={checkout} />
      <CatalogueSelectionPage onOtherRequest={other} onEditDraft={vi.fn()} />
    </CatalogueCartProvider>,
  );
  return { other, checkout };
}

it('keeps catalogue search and categories without the removed scope filters or dashboard panels', async () => {
  setup();
  for (const name of [
    'Most requested',
    'Goods & services demand',
    'Request trend',
    'Current requisition',
    'Saved requisition drafts',
  ]) {
    expect(screen.queryByRole('heading', { name })).not.toBeInTheDocument();
  }
  for (const name of ['School / campus', 'Department', 'Date from', 'Date to']) {
    expect(screen.queryByLabelText(name)).not.toBeInTheDocument();
  }
  await userEvent.type(
    screen.getByRole('searchbox', { name: 'Search catalogue items' }),
    'Adhesive',
  );
  expect(screen.getByRole('heading', { name: 'Adhesive tape' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Cleaning service' })).not.toBeInTheDocument();
});

it('keeps cart quantities, checkout and the Other flow usable after removing the inline draft card', async () => {
  const actions = setup();
  await userEvent.click(screen.getByRole('button', { name: 'Request Adhesive tape' }));
  expect(screen.getByRole('button', { name: 'Requisition (1)' })).toBeEnabled();
  await userEvent.click(screen.getByRole('button', { name: 'Add another Adhesive tape' }));
  await userEvent.click(screen.getByRole('button', { name: 'Request Cleaning service' }));
  expect(screen.getByRole('status')).toHaveTextContent(
    'Goods and services need separate requisitions.',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Requisition (2)' }));
  expect(screen.getByRole('dialog', { name: 'Requisition cart' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Continue to purchase request' }));
  expect(actions.checkout).toHaveBeenCalledOnce();
  await userEvent.click(screen.getByRole('button', { name: 'Other', exact: true }));
  expect(actions.other).toHaveBeenCalledOnce();
});
