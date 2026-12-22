import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NonCatalogueRequestForm } from './NonCatalogueRequestForm.tsx';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  submit: vi.fn(),
  upload: vi.fn(),
  delegate: vi.fn(),
  // A catalogue destination: the requester's school (no department).
  organisation: {
    routing_mode: 'catalogue',
    school: 6,
    campus: 'GreenHill Academy',
    department: '',
    department_name: '',
    section: 5,
    section_name: 'Lower Primary',
    message: '',
  },
}));
vi.mock('../../hooks/requisitions/useRequesterOrganisation.ts', () => ({
  useRequesterOrganisation: () => ({ organisation: mocks.organisation, error: '' }),
}));
vi.mock('../../hooks/useApiCollection.ts', () => ({
  useApiCollection: () => ({
    records: [{ id: 9, full_name: 'Technical colleague', username: 'colleague', is_active: true }],
    error: '',
    loading: false,
  }),
}));
vi.mock('../../api/requisitions/requisitions.ts', () => ({
  requisitionsApi: {
    createDraft: mocks.create,
    updateDraft: mocks.update,
    submitDraft: mocks.submit,
    uploadAttachment: mocks.upload,
    delegateDraft: mocks.delegate,
  },
}));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.create.mockResolvedValue({ id: 42, status: 'DRAFT' });
  mocks.submit.mockResolvedValue({ id: 42, status: 'SUBMITTED' });
  mocks.upload.mockResolvedValue({ id: 1 });
  mocks.delegate.mockResolvedValue({ id: 2 });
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

function setup(ownerScoped = false, delegated = false, businessNeed = 'Support the daily school clinic service.') {
  render(
    <NonCatalogueRequestForm
      open
      dark={false}
      ownerScoped={ownerScoped}
      onClose={vi.fn()}
      initialValues={{
        title: 'Custom clinic trolley',
        requiredBy: '2030-01-10',
        itemType: 'Goods',
        itemName: 'Clinic trolley',
        details: 'A trolley with lockable wheels',
        quantity: '2',
        unit: 'Each',
        use: 'non_academic',
        businessNeed,
        delegateTechnicalSpecifications: delegated,
        delegate: delegated ? '9' : '',
        delegateNote: 'Confirm the wheel dimensions.',
      }}
    />,
  );
}
async function review() {
  for (let index = 0; index < 3; index++)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByRole('heading', { name: 'Additional details' })).toBeVisible();
}

it('uses the latest edits when Escape asks whether to discard changes', async () => {
  const onClose = vi.fn();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(<NonCatalogueRequestForm open dark={false} onClose={onClose} />);
  await userEvent.type(screen.getByLabelText(/Requisition title/), 'New request');
  await userEvent.keyboard('{Escape}');
  expect(confirm).toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  await userEvent.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledOnce();
  confirm.mockRestore();
});

it('starts a fresh form with the current initial values when reopened', async () => {
  const onClose = vi.fn();
  const { rerender } = render(<NonCatalogueRequestForm open dark={false} onClose={onClose} initialValues={{ title: 'First' }} />);
  const title = screen.getByLabelText(/Requisition title/);
  await userEvent.clear(title);
  await userEvent.type(title, 'Unsaved edit');
  rerender(<NonCatalogueRequestForm open={false} dark={false} onClose={onClose} initialValues={{ title: 'Second' }} />);
  rerender(<NonCatalogueRequestForm open dark={false} onClose={onClose} initialValues={{ title: 'Second' }} />);
  expect(screen.getByLabelText(/Requisition title/)).toHaveValue('Second');
});

it.each([false, true])(
  'uses five steps and preserves submission and attachment ownership (ownerScoped=%s)',
  async (ownerScoped) => {
    setup(ownerScoped);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Create requisition');
    expect(screen.getByLabelText('Section')).toHaveValue('Lower Primary');
    await review();
    const file = new File(['evidence'], 'evidence.pdf', { type: 'application/pdf' });
    await userEvent.upload(screen.getByLabelText(/Supporting documents/), file);
    await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
    expect(screen.getByRole('heading', { name: 'Review & Submit' })).toBeVisible();
    expect(screen.getByText('Lower Primary')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledWith(42, false, ownerScoped));
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        is_non_catalogue: true, routing_mode: 'catalogue', school: 6, shop: null,
        title: 'Custom clinic trolley', section: 5,
        items: [expect.objectContaining({ custom_name: 'Clinic trolley', requested_classification: 'non_academic' })],
      }),
      false,
      ownerScoped,
    );
    expect(mocks.upload).toHaveBeenCalledWith(42, file);
    expect(screen.getByRole('button', { name: 'View request' })).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: 'Review & Submit' })).getByText('evidence.pdf'),
    ).toBeVisible();
  },
);

it('saves a draft from the first step without submitting', async () => {
  setup();
  await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  await screen.findByText('Draft REQ-42 saved to your requisitions.');
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.submit).not.toHaveBeenCalled();
});

it('retains technical delegation as a draft instead of sending the request to Finance early', async () => {
  setup(true, true);
  await review();
  await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save and delegate' }));
  await screen.findByText(/It will be sent for review after the delegate returns specifications/);
  expect(mocks.delegate).toHaveBeenCalledWith(42, 9, 'Confirm the wheel dimensions.');
  expect(mocks.submit).not.toHaveBeenCalled();
});

it('blocks incomplete steps and keeps values when navigating back from review', async () => {
  setup();
  await userEvent.clear(screen.getByLabelText(/Requisition title/));
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Complete the title');
  await userEvent.type(screen.getByLabelText(/Requisition title/), 'Updated trolley request');
  await review();
  await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
  await userEvent.click(screen.getByRole('button', { name: 'Edit basic information' }));
  expect(screen.getByLabelText(/Requisition title/)).toHaveValue('Updated trolley request');
  expect(mocks.submit).not.toHaveBeenCalled();
});

it('asks how the item is used before leaving the item step', async () => {
  render(
    <NonCatalogueRequestForm open dark={false} onClose={vi.fn()}
      initialValues={{ title: 'Custom clinic trolley', requiredBy: '2030-01-10', itemType: 'Goods', itemName: 'Clinic trolley',
        details: 'A trolley with lockable wheels', quantity: '2', unit: 'Each' }} />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Choose whether the item is for academic or non-academic use.');
  await userEvent.selectOptions(screen.getByLabelText(/How is it used/), 'academic');
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByLabelText(/Business need/)).toBeVisible();
});

it('submits a normal request without a business need, which is optional', async () => {
  setup(false, false, '');
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByLabelText(/Business need/)).not.toBeRequired();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByRole('heading', { name: 'Additional details' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
  await userEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
  await waitFor(() => expect(mocks.submit).toHaveBeenCalledWith(42, false, false));
  expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ justification: '' }), false, false);
});
