import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  CatalogueAdminWorkspace,
  type CatalogueAdminWorkspaceProps,
} from './CatalogueAdminWorkspace.tsx';
import type { CatalogueItem, CatalogueRow, CatalogueSubmission } from './types.ts';

const items: CatalogueItem[] = [
  {
    id: 1,
    code: 'STA-014',
    name: 'A4 printing paper',
    category: 'Stationery',
    type: 'goods',
    unit: 'Ream',
    description: '80gsm',
    procurement_class: 'academic',
    reviewer_category: 1,
  },
  {
    id: 2,
    code: 'MED-001',
    name: 'Adhesive tape',
    category: 'Medical',
    type: 'goods',
    unit: 'Roll',
    description: '',
  },
  {
    id: 3,
    code: 'SRV-001',
    name: 'Cleaning service',
    category: 'Services',
    type: 'services',
    unit: 'Day',
    description: '',
  },
];
const submissions: CatalogueSubmission[] = [
  {
    id: 14,
    status: 'Pending',
    rows: [{ ...items[0], item_id: 1 }],
    source_name: 'edit.xlsx',
    submitted_by: 'Admin',
    reviewed_by: null,
    review_note: '',
    can_review: false,
    has_file: true,
  },
  {
    id: 13,
    status: 'Returned',
    rows: [items[1]],
    source_name: 'Manual entry',
    submitted_by: 'Admin',
    reviewed_by: 'Finance Officer',
    review_note: 'Fix the unit.',
    can_review: false,
    has_file: false,
  },
];

function setup(patch: Partial<CatalogueAdminWorkspaceProps> = {}) {
  const props: CatalogueAdminWorkspaceProps = {
    items,
    categories: [
      { id: '1', name: 'Medical', type: 'goods', status: 'Active' },
      { id: '2', name: 'Services', type: 'services', status: 'Active' },
      { id: '3', name: 'Stationery', type: 'goods', status: 'Active' },
    ],
    submissions,
    loading: false,
    busy: false,
    rows: [],
    importReport: [],
    updateExisting: false,
    error: '',
    notice: '',
    canDelete: true,
    onDismissError: vi.fn(),
    onDismissNotice: vi.fn(),
    onRefresh: vi.fn(),
    onUpdateExisting: vi.fn(),
    onFile: vi.fn(),
    onAddItem: vi.fn(),
    onEditItem: vi.fn(),
    onDeleteItem: vi.fn(),
    onAddCategory: vi.fn(),
    onEditCategory: vi.fn(),
    onDeleteCategory: vi.fn(),
    onCorrect: vi.fn(),
    onDownload: vi.fn(),
    onRowsChange: vi.fn(),
    onNewRow: (): CatalogueRow => ({
      category: '',
      name: '',
      type: 'goods',
      description: '',
      code: '',
    }),
    onCancelRows: vi.fn(),
    onSend: vi.fn(),
    ...patch,
  };
  render(<CatalogueAdminWorkspace {...props} />);
  return props;
}

describe('CatalogueAdminWorkspace', () => {
  it('lists items without summary cards and marks items with a pending change', async () => {
    const props = setup();
    expect(screen.queryByText('Published items')).not.toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      expect.stringContaining('Approved catalogue'),
      expect.stringContaining('Approved categories'),
      'Reviewer categories',
      expect.stringContaining('Submissions'),
    ]);
    expect(screen.getByText('Change pending')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Edit A4 printing paper' }));
    expect(props.onEditItem).toHaveBeenCalledWith(items[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Adhesive tape' }));
    expect(props.onDeleteItem).toHaveBeenCalledWith(items[1]);
  });

  it('shows categories with item counts and opens their items', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('tab', { name: /Approved categories/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Edit category Medical' }));
    expect(props.onEditCategory).toHaveBeenCalledWith('Medical');
    await userEvent.click(screen.getByRole('button', { name: 'Show 1 items in Stationery' }));
    expect(screen.getByRole('tab', { name: /Approved catalogue/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('A4 printing paper')).toBeVisible();
    expect(screen.queryByText('Adhesive tape')).not.toBeInTheDocument();
  });

  it('offers Correct and resend for a returned submission', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('tab', { name: /Submissions/ }));
    expect(screen.getByText('Fix the unit.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Correct and resend' }));
    expect(props.onCorrect).toHaveBeenCalledWith(submissions[1]);
  });

  it('opens an edit in the side panel and sends it to Finance', async () => {
    const props = setup({ rows: [{ ...items[0], item_id: 1 }] });
    const panel = screen.getByRole('dialog');
    expect(within(panel).getByText('Edit item')).toBeVisible();
    await userEvent.click(within(panel).getByRole('button', { name: 'Send change to Finance' }));
    expect(props.onSend).toHaveBeenCalledOnce();
  });

  it('blocks missing catalogue categories while allowing an unconfigured reviewer category', () => {
    setup({
      fileName: 'term3.xlsx',
      rows: [
        {
          category: 'Stationery',
          name: 'Manila paper',
          type: 'goods',
          unit: 'Sheet',
          description: '',
          code: '',
          procurement_class: 'academic',
          reviewer_category: 1,
        },
        {
          category: '',
          name: 'Bunsen burner',
          type: 'goods',
          unit: 'Piece',
          description: '',
          code: '',
          procurement_class: 'academic',
          reviewer_category: 1,
        },
      ],
    });
    expect(screen.getByRole('heading', { name: 'Review upload' })).toBeVisible();
    const [first] = screen.getAllByRole('row').slice(1);
    expect(first).toHaveTextContent('Category is missing');
    expect(screen.getByRole('button', { name: 'Send 2 rows to Finance' })).toBeDisabled();
  });

  it('allows sending a catalogue row with an unconfigured reviewer label', () => {
    setup({
      fileName: 'term3.xlsx',
      rows: [{
        category: 'Stationery',
        name: 'Manila paper',
        type: 'goods',
        unit: 'Sheet',
        description: '',
        code: '',
        procurement_class: 'academic',
        reviewer_category: null,
        reviewer_category_label: 'Art and craft',
      }],
    });
    expect(screen.getByText('Reviewer category to map: Art and craft')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Send 1 row to Finance' })).toBeEnabled();
  });
});
