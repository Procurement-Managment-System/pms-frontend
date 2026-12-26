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
  preview: vi.fn(),
  upload: vi.fn(),
  ask: vi.fn(),
  clarifications: vi.fn(),
  basket: [],
  setBasket: vi.fn(),
  organisation: {
    routing_mode: undefined as 'catalogue' | undefined,
    school: undefined as number | undefined,
    campus: 'GreenHill Academy',
    department: '7',
    department_name: 'Health Department',
    section: 5,
    section_name: 'Lower Primary',
    message: '',
  },
}));
vi.mock('../procurement/useCatalogueCart.ts', () => ({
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
    categories: [{ id: 1, name: 'Medical' }, { id: 2, name: 'Stationery' }],
    catalogue:
      kind === 'mixed'
        ? [
            { id: 7, name: 'Medical tape', unit: 'Each', kind: 'goods' },
            { id: 8, name: 'Equipment maintenance', unit: 'Days', kind: 'services' },
          ]
        : kind === 'services'
          ? [{ id: 8, name: 'Equipment maintenance', unit: 'Days' }]
          : [{ id: 7, name: 'Medical tape', unit: 'Each' }],
    error: '',
    loading: false,
  }),
}));
vi.mock('../../api/requisitions/RequisitionService.ts', () => ({
  requisitionService: { saveDraft: mocks.save, getDraft: mocks.get, submit: mocks.submit, previewRouting: mocks.preview },
  myRequisitionService: { saveDraft: mocks.ownerSave, getDraft: mocks.get, submit: mocks.submit, previewRouting: mocks.preview },
}));
vi.mock('../../api/requisitions/requisitions.ts', () => ({
  requisitionsApi: { uploadAttachment: mocks.upload },
}));

vi.mock('../../api/requisitions/clarifications.ts', () => ({
  clarificationsApi: { list: mocks.clarifications, ask: mocks.ask },
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.clarifications.mockResolvedValue([]);
  mocks.organisation.routing_mode = undefined;
  mocks.organisation.school = undefined;
  mocks.organisation.department = '7';
  mocks.preview.mockResolvedValue([]);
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

function completeDraft() {
  return {
    id: 42,
    status: 'DRAFT',
    title: 'Saved clinic supplies',
    campus: 'GreenHill Academy',
    department: 7,
    category: 'Medical',
    request_type: 'goods',
    required_date: '2030-01-10',
    justification: 'Keep the school clinic stocked for the new term.',
    comments: 'Deliver to clinic.',
    items: [
      {
        id: 1,
        catalogue_item: 7,
        item_name: 'Medical tape',
        notes: 'Clinic supplies',
        quantity: 3,
        unit: 'Each',
      },
    ],
    attachments: [{ id: 5, original_name: 'evidence.pdf', file: '/evidence.pdf' }],
  };
}

it('enables the new catalogue form for a school-only requester without a department', async () => {
  mocks.organisation.routing_mode = 'catalogue';
  mocks.organisation.school = 8;
  mocks.organisation.department = '';
  render(<CreateRequisitionForm onCancel={vi.fn()} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
  expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();
});

it('previews a catalogue draft before submission without requiring a department', async () => {
  mocks.organisation.routing_mode = 'catalogue';
  mocks.organisation.school = 8;
  mocks.organisation.department = '';
  mocks.get.mockResolvedValue({ ...completeDraft(), routing_mode: 'catalogue', school: 8, department: null });
  render(<CreateRequisitionForm draftId={42} startAtReview onCancel={vi.fn()} />);
  await screen.findByText('Saved clinic supplies');
  await userEvent.click(screen.getByRole('button', { name: 'Submit requisition' }));
  await screen.findByRole('heading', { name: 'Requisition submitted' });
  expect(mocks.preview).toHaveBeenCalledWith(42);
  expect(mocks.submit).toHaveBeenCalledWith(42);
  expect(mocks.preview.mock.invocationCallOrder[0]).toBeLessThan(mocks.submit.mock.invocationCallOrder[0]);
});

it('shows non-blocking staffing warnings after confirmed catalogue submission', async () => {
  mocks.organisation.routing_mode = 'catalogue';
  mocks.organisation.school = 8;
  mocks.organisation.department = '';
  mocks.get.mockResolvedValue({ ...completeDraft(), routing_mode: 'catalogue', school: 8, department: null });
  const warning = 'No reviewer other than you can review ICT yet. The request waits until one is assigned.';
  mocks.preview.mockResolvedValue([warning]);
  render(<CreateRequisitionForm draftId={42} startAtReview onCancel={vi.fn()} />);
  await screen.findByText('Saved clinic supplies');
  await userEvent.click(screen.getByRole('button', { name: 'Submit requisition' }));
  await screen.findByRole('heading', { name: 'Requisition submitted' });
  expect(mocks.submit).toHaveBeenCalledWith(42);
  expect(screen.queryByText(warning)).not.toBeInTheDocument();
  expect(screen.getByText('Awaiting assignment')).toBeVisible();
  expect(screen.getByText('Your request was accepted. No action is needed from you at this time.')).toBeVisible();
  expect(screen.getByText('Pending approval')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Create another' }));
  expect(screen.queryByText(warning)).not.toBeInTheDocument();
});

it('keeps a blocked catalogue request as a draft despite staffing warnings', async () => {
  mocks.organisation.routing_mode = 'catalogue';
  mocks.organisation.school = 8;
  mocks.organisation.department = '';
  mocks.get.mockResolvedValue({ ...completeDraft(), routing_mode: 'catalogue', school: 8, department: null });
  mocks.preview.mockRejectedValue(new ApiError('Complete catalogue routing setup', 400, {
    routing_issues: [], setup_issues: [{budget: 'The school/shop budget cannot cover this request.'}],
  }));
  render(<CreateRequisitionForm draftId={42} startAtReview onCancel={vi.fn()} />);
  await screen.findByText('Saved clinic supplies');
  await userEvent.click(screen.getByRole('button', { name: 'Submit requisition' }));
  await waitFor(() => expect(screen.getAllByRole('alert').some(alert =>
    alert.textContent?.includes('The school/shop budget cannot cover this request.'),
  )).toBe(true));
  expect(mocks.submit).not.toHaveBeenCalled();
  expect(screen.queryByRole('heading', { name: 'Requisition submitted' })).not.toBeInTheDocument();
});

it.each([false, true])(
  'reviews a saved draft before submitting with owner scope %s',
  async (ownerScoped) => {
    mocks.get.mockResolvedValue(completeDraft());
    const submitted = vi.fn();
    render(
      <CreateRequisitionForm
        ownerScoped={ownerScoped}
        draftId={42}
        startAtReview
        onCancel={vi.fn()}
        onSubmitted={submitted}
      />,
    );
    await screen.findByText('Saved clinic supplies');
    expect(screen.getByRole('heading', { name: 'Review & Submit' })).toBeVisible();
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.submit).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Edit basic information' }));
    await userEvent.clear(screen.getByLabelText('Requisition title'));
    await userEvent.type(screen.getByLabelText('Requisition title'), 'Updated clinic supplies');
    await userEvent.click(screen.getByRole('button', { name: 'Review & Submit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Submit requisition' }));
    await screen.findByRole('heading', { name: 'Requisition submitted' });
    expect(ownerScoped ? mocks.ownerSave : mocks.save).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Updated clinic supplies' }),
      42,
    );
    expect(mocks.submit).toHaveBeenCalledWith(42);
    expect(submitted).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'View requisition' }));
    expect(submitted).toHaveBeenCalledWith(42);
  },
);

it('takes an incomplete reviewed draft to its missing date before any API write', async () => {
  mocks.get.mockResolvedValue({ ...completeDraft(), required_date: null });
  render(<CreateRequisitionForm draftId={42} startAtReview onCancel={vi.fn()} />);
  await screen.findByText('Saved clinic supplies');
  await userEvent.click(screen.getByRole('button', { name: 'Submit requisition' }));
  expect(screen.getByLabelText('When do you need this?')).toHaveAttribute('aria-invalid', 'true');
  expect(mocks.save).not.toHaveBeenCalled();
  expect(mocks.submit).not.toHaveBeenCalled();
});

it('uses the normal confirmation and requests-list callback after submitting a saved draft', async () => {
  mocks.get.mockResolvedValue(completeDraft());
  const cancel = vi.fn(),
    backToRequests = vi.fn();
  render(
    <CreateRequisitionForm
      draftId={42}
      startAtReview
      onCancel={cancel}
      onBackToRequests={backToRequests}
    />,
  );
  await screen.findByText('Saved clinic supplies');
  await userEvent.click(screen.getByRole('button', { name: 'Submit requisition' }));
  await screen.findByRole('heading', { name: 'Requisition submitted' });
  expect(screen.queryByRole('button', { name: 'Back to drafts' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Back to requests' }));
  expect(backToRequests).toHaveBeenCalledOnce();
  expect(cancel).not.toHaveBeenCalled();
});

it('keeps reviewed details and retry available after the server rejects submission', async () => {
  mocks.get.mockResolvedValue(completeDraft());
  mocks.submit.mockRejectedValueOnce(new Error('Approval route unavailable'));
  render(<CreateRequisitionForm draftId={42} startAtReview onCancel={vi.fn()} />);
  await screen.findByText('Saved clinic supplies');
  await userEvent.click(screen.getByRole('button', { name: 'Submit requisition' }));
  await waitFor(() =>
    expect(
      screen
        .getAllByRole('alert')
        .some((alert) => alert.textContent?.includes('Approval route unavailable')),
    ).toBe(true),
  );
  expect(screen.queryByRole('heading', { name: 'Requisition submitted' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Edit basic information' })).toBeEnabled();
  await userEvent.click(screen.getByRole('button', { name: 'Submit requisition' }));
  await screen.findByRole('heading', { name: 'Requisition submitted' });
});

async function basic(kind = 'goods') {
  fireEvent.change(screen.getByLabelText('When do you need this?'), {
    target: { value: '2030-01-10' },
  });
  await userEvent.type(screen.getByLabelText('Requisition title'), 'Term medical supplies');
  await userEvent.selectOptions(screen.getByLabelText('Category'), 'Medical');
  await userEvent.click(
    screen.getByRole('radio', { name: kind === 'goods' ? /^Goods(?! &)/ : /^Services/ }),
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
    expect(screen.getByLabelText('Section')).toHaveValue('Lower Primary');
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
    expect(screen.getByText('Lower Primary')).toBeVisible();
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
        section: 5,
      }),
      undefined,
    );
    expect(mocks.upload).toHaveBeenCalledWith(42, evidence);
    expect(mocks.submit).toHaveBeenCalledWith(42);
  },
  // Types every field of all five steps key by key, which can pass 5s on a busy machine.
  15_000,
);

it('lets a Goods & services request add goods and service lines, each with its own fields', async () => {
  render(<CreateRequisitionForm onCancel={vi.fn()} />);
  await basic();
  await userEvent.click(screen.getByRole('radio', { name: /^Goods & services/ }));
  expect(screen.queryByText(/One approval covers the whole request/)).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await userEvent.click(screen.getByRole('button', { name: 'Add service' }));
  expect(screen.queryByRole('button', { name: 'Add Medical tape' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Add Equipment maintenance' }));
  expect(screen.getByLabelText(/^Service\s*$/)).toHaveValue('8');
  expect(screen.getByLabelText(/Duration\s*$/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Add item' }));
  await userEvent.click(screen.getByRole('button', { name: 'Add Medical tape' }));
  expect(screen.getByLabelText(/^Item\s*$/)).toHaveValue('7');
  expect(screen.getByLabelText(/Quantity\s*$/)).toBeInTheDocument();
  expect(screen.getByText(/1 goods line, 1 service line/)).toBeVisible();
});

it('keeps selected catalogue lines and their specifications when the category filter changes', async () => {
  render(<CreateRequisitionForm onCancel={vi.fn()} />);
  await basic();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await userEvent.selectOptions(screen.getByLabelText(/^Item\s*$/), '7');
  await userEvent.type(screen.getByLabelText('Specification / Description'), 'For the school clinic');
  await userEvent.click(screen.getByRole('button', { name: 'Basic information' }));
  await userEvent.selectOptions(screen.getByLabelText('Category'), 'Stationery');
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByLabelText(/^Item\s*$/)).toHaveValue('7');
  expect(screen.getByLabelText('Specification / Description')).toHaveValue('For the school clinic');
});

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

it('edits and submits a saved draft whose optional justification is blank', async () => {
  mocks.get.mockResolvedValue({ ...completeDraft(), justification: '' });
  render(<CreateRequisitionForm draftId={42} startAtReview onCancel={vi.fn()} />);
  await screen.findByText('Saved clinic supplies');
  expect(screen.getByText('No justification provided.')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Edit justification' }));
  expect(screen.getByLabelText('Business need (optional)')).toHaveValue('');
  await userEvent.click(screen.getByRole('button', { name: 'Review & Submit' }));
  await userEvent.click(screen.getByRole('button', { name: 'Submit requisition' }));
  await screen.findByRole('heading', { name: 'Requisition submitted' });
  expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ justification: '' }), 42);
  expect(mocks.submit).toHaveBeenCalledWith(42);
});

it('saves the draft and sends a clarification from the items step', async () => {
  mocks.get.mockResolvedValue(completeDraft());
  mocks.ask.mockResolvedValue({
    id: 3, author: 1, author_name: 'General Tester', body: 'Which tape?', created_at: '2030-01-01T08:00:00Z',
    team: 'technical', team_name: 'Technical Team', requisition: 42, requisition_title: 'Saved clinic supplies',
    items: [], replies: [],
  });
  render(<CreateRequisitionForm draftId={42} startAtReview onCancel={vi.fn()} />);
  await screen.findByText('Saved clinic supplies');
  await userEvent.click(screen.getByRole('button', { name: 'Edit items & services' }));
  await userEvent.click(screen.getByRole('button', { name: 'Request clarification' }));
  fireEvent.change(screen.getByLabelText('Send to *'), { target: { value: 'technical' } });
  await userEvent.type(screen.getByLabelText('Message *'), 'Which tape?');
  await userEvent.click(screen.getByRole('button', { name: 'Send clarification' }));

  expect(await screen.findByText(/Sent to the Technical Team/)).toBeVisible();
  expect(mocks.save).toHaveBeenCalledTimes(1);
  expect(mocks.ask).toHaveBeenCalledWith(42, 'technical', 'Which tape?');
  expect(screen.getByRole('region', { name: 'Clarification requests' })).toHaveTextContent('Which tape?');
  expect(screen.getByLabelText('Message *')).toHaveValue('');
});
