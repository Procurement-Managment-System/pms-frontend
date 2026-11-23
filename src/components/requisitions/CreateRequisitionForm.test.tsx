import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateRequisitionForm } from './CreateRequisitionModal.tsx';
import { requisitionToday } from '../../utils/requisitionUrgency.ts';
import { ApiError } from '../../api/requisitions/ApiClient.ts';

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  ownerSave: vi.fn(),
  get: vi.fn(),
  submit: vi.fn(),
  upload: vi.fn(),
  basket: [],
  setBasket: vi.fn(),
  organisation: {
    campus: 'GreenHill Academy',
    department: '7',
    department_name: 'Health Department',
    message: '',
  },
}));
vi.mock('../procurement/CatalogueCart.tsx', () => ({
  useCatalogueCart: () => ({
    basket: mocks.basket,
    setBasket: mocks.setBasket,
    checkoutVersion: 0,
  }),
}));
vi.mock('../../hooks/requisitions/useRequesterOrganisation.ts', () => ({
  useRequesterOrganisation: () => ({ organisation: mocks.organisation, error: '' }),
}));
vi.mock('../../hooks/requisitions/useLookups.ts', () => ({
  useLookups: (kind: string) => ({
    campuses: [{ id: 1, name: 'GreenHill Academy' }],
    departments: [{ id: 7, name: 'Health Department' }],
    categories: [{ id: 1, name: 'Medical' }],
    catalogue:
      kind === 'services'
        ? [{ id: 8, name: 'Equipment maintenance', unit: 'Days' }]
        : [{ id: 7, name: 'Medical tape', unit: 'Each' }],
    error: '',
    loading: false,
  }),
}));
vi.mock('../../api/requisitions/RequisitionService.ts', () => ({
  requisitionService: { saveDraft: mocks.save, getDraft: mocks.get, submit: mocks.submit },
  myRequisitionService: { saveDraft: mocks.ownerSave, getDraft: mocks.get, submit: mocks.submit },
}));
vi.mock('../../api/requisitions/requisitions.ts', () => ({
  requisitionsApi: { uploadAttachment: mocks.upload },
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.save.mockResolvedValue({ id: 42, status: 'DRAFT' });
  mocks.ownerSave.mockResolvedValue({ id: 42, status: 'DRAFT' });
  mocks.submit.mockResolvedValue({ id: 42, status: 'SUBMITTED' });
  mocks.get.mockImplementation(async (id) => {
    const form = mocks.ownerSave.mock.calls.at(-1)?.[0] || mocks.save.mock.calls.at(-1)?.[0];
    return {
      id,
      status: 'DRAFT',
      title: form?.title || '',
      campus: form?.campus || '',
      department: Number(form?.department) || null,
      category: form?.category || '',
      request_type: form?.requestKind || '',
      justification: form?.justification || '',
      comments: form?.comments || '',
      required_date: form?.requiredDate || null,
      is_emergency: form?.priority === 'emergency',
      emergency_justification: form?.emergencyJustification || '',
      items: (form?.items || []).map(
        (
          item: {
            catalogueItemId: number;
            name: string;
            specification: string;
            quantity: number;
            duration: number;
            unit: string;
          },
          index: number,
        ) => ({
          id: index + 1,
          catalogue_item: item.catalogueItemId,
          item_name: item.name,
          notes: item.specification,
          quantity: form.requestKind === 'services' ? item.duration : item.quantity,
          unit: item.unit,
        }),
      ),
      attachments: [],
    };
  });
  mocks.upload.mockResolvedValue({ id: 5, original_name: 'evidence.pdf' });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL() {
        return 'blob:test';
      }
      static revokeObjectURL() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

async function basic(kind = 'goods') {
  fireEvent.change(screen.getByLabelText('When do you need this?'), {
    target: { value: '2030-01-10' },
  });
  await userEvent.type(screen.getByLabelText('Requisition title'), 'Term medical supplies');
  await userEvent.selectOptions(screen.getByLabelText('Category'), 'Medical');
  await userEvent.click(
    screen.getByRole('radio', { name: kind === 'goods' ? /Goods/ : /Services/ }),
  );
}

it.each(['goods', 'services'])(
  'keeps all five %s steps editable, uploads files and submits the entered request',
  async (kind) => {
    render(<CreateRequisitionForm onCancel={vi.fn()} />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.queryByLabelText(/Emergency justification/)).not.toBeInTheDocument();
    await basic(kind);
    expect(screen.getByLabelText('School')).toHaveValue('GreenHill Academy');
    expect(screen.getByLabelText('Department')).toHaveAttribute('readonly');
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.selectOptions(
      screen.getByLabelText(kind === 'goods' ? /^Item\s*$/ : /^Service\s*$/),
      kind === 'goods' ? '7' : '8',
    );
    await userEvent.type(screen.getByLabelText(/Specification/), 'Suitable for the school clinic.');
    if (kind === 'services') {
      await userEvent.clear(screen.getByLabelText(/Duration\s*$/));
      await userEvent.type(screen.getByLabelText(/Duration\s*$/), '3');
    }
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.type(
      screen.getByLabelText(/Business need/),
      'Keep the clinic available throughout the new term.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.type(screen.getByLabelText('Comments (optional)'), 'Deliver to the clinic.');
    const evidence = new File(['evidence'], 'evidence.pdf', { type: 'application/pdf' });
    await userEvent.upload(screen.getByLabelText('Supporting documents'), evidence);
    await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
    expect(screen.getByText('Deliver to the clinic.')).toBeVisible();
    expect(screen.getByText('2030-01-10')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Edit basic information' }));
    expect(screen.getByLabelText('Requisition title')).toHaveValue('Term medical supplies');
    await userEvent.click(screen.getByRole('button', { name: 'Review & Submit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Submit requisition' }));
    await screen.findByRole('heading', { name: 'Requisition submitted' });
    expect(mocks.save).toHaveBeenCalledWith(
      expect.objectContaining({
        requestKind: kind,
        title: 'Term medical supplies',
        comments: 'Deliver to the clinic.',
      }),
      undefined,
    );
    expect(mocks.upload).toHaveBeenCalledWith(42, evidence);
    expect(mocks.submit).toHaveBeenCalledWith(42);
  },
);

it('validates each step and requires an emergency explanation before continuing', async () => {
  render(<CreateRequisitionForm onCancel={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Review & Submit' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByText('Enter a requisition title.')).toBeVisible();
  await basic();
  fireEvent.change(screen.getByLabelText('When do you need this?'), {
    target: { value: requisitionToday() },
  });
  expect(screen.getByRole('status')).toHaveTextContent('Emergency request');
  expect(screen.queryByLabelText('Priority')).not.toBeInTheDocument();
  expect(screen.queryByRole('checkbox', { name: /Emergency request/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByLabelText(/Emergency justification/)).toHaveAttribute('aria-invalid', 'true');
  await userEvent.type(
    screen.getByLabelText(/Emergency justification/),
    'We urgently need supplies for the school clinic.',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByRole('heading', { name: 'Items & services' })).toBeVisible();
  expect(mocks.submit).not.toHaveBeenCalled();
});

it('saves an incomplete draft without submitting and keeps cancel working', async () => {
  const onCancel = vi.fn(),
    onDraftSaved = vi.fn();
  render(<CreateRequisitionForm onCancel={onCancel} onDraftSaved={onDraftSaved} />);
  await userEvent.type(screen.getByLabelText('Requisition title'), 'Partial request');
  await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  await waitFor(() => expect(onDraftSaved).toHaveBeenCalledWith(42, 'DRAFT'));
  expect(mocks.submit).not.toHaveBeenCalled();
  expect(onCancel).toHaveBeenCalled();
});

it('preserves owner-scoped returned drafts and provides retry when a draft cannot load', async () => {
  mocks.get.mockRejectedValueOnce(new Error('Draft unavailable')).mockResolvedValue({
    id: 9,
    status: 'RETURNED_FOR_REVISION',
    title: 'Returned clinic request',
    campus: 'GreenHill Academy',
    department: 7,
    category: 'Medical',
    request_type: 'goods',
    items: [],
    attachments: [],
  });
  mocks.ownerSave.mockResolvedValue({ id: 9, status: 'RETURNED_FOR_REVISION' });
  render(<CreateRequisitionForm ownerScoped dark draftId={9} onCancel={vi.fn()} />);
  await screen.findByText('Draft unavailable');
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Retry loading draft' }));
  await waitFor(() =>
    expect(screen.getByLabelText('Requisition title')).toHaveValue('Returned clinic request'),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(mocks.ownerSave).toHaveBeenCalled());
  expect(mocks.save).not.toHaveBeenCalled();
});

it('shows backend field errors from saving instead of silently losing the request', async () => {
  mocks.save.mockRejectedValueOnce(
    new ApiError('Validation failed', 400, { title: ['Use a different requisition title.'] }),
  );
  render(<CreateRequisitionForm onCancel={vi.fn()} />);
  await userEvent.type(screen.getByLabelText('Requisition title'), 'Rejected title');
  await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  await waitFor(() =>
    expect(screen.getByLabelText('Requisition title')).toHaveAttribute('aria-invalid', 'true'),
  );
  expect(screen.getByLabelText('Requisition title')).toHaveValue('Rejected title');
  expect(
    screen
      .getAllByRole('alert')
      .some((alert) => alert.textContent?.includes('Use a different requisition title.')),
  ).toBe(true);
  expect(mocks.submit).not.toHaveBeenCalled();
});
