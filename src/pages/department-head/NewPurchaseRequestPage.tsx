import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LuArrowLeft, LuCheck, LuCircleCheck, LuCopy, LuEye, LuPlus, LuTrash2 } from 'react-icons/lu';
import { DepartmentHeadHeader } from '../../components/department-head/DepartmentHeadHeader.tsx';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import { getDepartmentDashboard, type DepartmentDashboardResponse } from '../../api/department/departmentDashboardApi.ts';
import { requisitionService } from '../../api/requisitions/RequisitionService.ts';
import type { RequisitionPayload } from '../../types';
import { requestCode } from '../../utils/recordCodes.ts';
import '../../styles/department-head/createPurchaseRequest.css';

interface RequestLine {
  id: number;
  description: string;
  quantity: string;
  unitPrice: string;
}

const newLine = (): RequestLine => ({
  id: Date.now() + Math.random(),
  description: '',
  quantity: '1',
  unitPrice: '',
});

const currency = new Intl.NumberFormat('en-UG', {
  style: 'currency', currency: 'UGX', maximumFractionDigits: 0,
});

export function NewPurchaseRequestPage({
  dark,
  toggleTheme,
  onCancel,
  onSubmitted,
  onViewRequest,
  onNavigate,
}: {
  dark: boolean;
  toggleTheme: () => void;
  onCancel: () => void;
  onSubmitted: (id: number) => void;
  onViewRequest: (id: number) => void;
  onNavigate: (page: DepartmentHeadNavPage) => void;
}) {
  const [department, setDepartment] = useState<DepartmentDashboardResponse['department'] | null>(null);
  const [departmentError, setDepartmentError] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [requiredDate, setRequiredDate] = useState('');
  const [priority, setPriority] = useState<'normal' | 'emergency'>('normal');
  const [justification, setJustification] = useState('');
  const [items, setItems] = useState<RequestLine[]>([newLine()]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [submittedRequest, setSubmittedRequest] = useState<{
    id: number;
    currentLevelName: string;
    submittedAt: Date;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void getDepartmentDashboard(1, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setDepartment(data.department);
          setDepartmentError('');
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setDepartmentError(reason instanceof Error ? reason.message : 'Could not load your assigned department.');
        }
      });
    return () => controller.abort();
  }, []);

  const updateItem = (id: number, values: Partial<RequestLine>) => {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...values } : item));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;
    setError('');
    if (!department) {
      setError(departmentError || 'Your assigned department is not available. Contact your administrator.');
      return;
    }
    if (!title.trim() || !requiredDate || !justification.trim()) {
      setError('Enter a request title, required date, and purpose before submitting.');
      return;
    }
    if (priority === 'emergency' && justification.trim().length < 20) {
      setError('Emergency requests need at least 20 characters explaining the urgency.');
      return;
    }
    if (items.some((item) => !item.description.trim() || Number(item.quantity) < 1 || Number(item.unitPrice) <= 0)) {
      setError('Add a description, quantity, and unit price for every item.');
      return;
    }

    const payload: RequisitionPayload = {
      title: title.trim(),
      campus: '',
      department: String(department.id),
      costCentre: '',
      category: 'Other',
      requestKind: 'goods',
      priority,
      emergencyJustification: priority === 'emergency' ? justification.trim() : '',
      justification: justification.trim(),
      requiredDate,
      supportingDocuments: [],
      items: items.map((item) => ({
        id: String(item.id), catalogueItemId: null, isCustom: true,
        name: item.description.trim(), specification: '',
        quantity: Number(item.quantity), duration: Number(item.quantity),
        unitPrice: Number(item.unitPrice), unit: 'each',
      })),
      clarificationRecipient: '', clarificationMessage: '', comments: '',
    };

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const draft = await requisitionService.saveDraft(payload);
      const saved = await requisitionService.submit(draft.id);
      setSubmittedRequest({
        id: saved.id,
        currentLevelName: saved.current_level_name?.trim() || 'Budget Holder',
        submittedAt: new Date(),
      });
      onSubmitted(saved.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The purchase request could not be submitted.');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const inputClass = 'mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-[#353C55] dark:bg-[#20263A] dark:text-white';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-200';

  const resetForAnotherRequest = () => {
    setTitle('');
    setRequiredDate('');
    setPriority('normal');
    setJustification('');
    setItems([newLine()]);
    setSubmittedRequest(null);
    setError('');
  };
  const reviewStage = submittedRequest?.currentLevelName.toLowerCase().includes('budget holder')
    ? 'Budget Holder Review'
    : submittedRequest?.currentLevelName || 'Budget Holder Review';
  const submittedAtLabel = submittedRequest?.submittedAt.toLocaleString('en-UG', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
  const totalAmount = items.reduce(
    (total, item) => total + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    0,
  );

  return <div className={`purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}>
    <DepartmentHeadSidebar activePage="requests" dark={dark} toggleTheme={toggleTheme} mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} approvalCount={0} onNavigate={onNavigate} />
    <div className="purchase-content">
      <DepartmentHeadHeader showCreateRequest={false} showSearchIcon onOpenMenu={() => setMobileNavOpen((open) => !open)} />
      <main className="purchase-main department-head-requests new-purchase-request-page">
        <button type="button" onClick={onCancel} className="inline-flex w-fit items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"><LuArrowLeft size={15}/> Purchase Requests</button>
        <header>
          <h1 className="m-0 text-xl font-bold text-slate-900 dark:text-white">New Purchase Request</h1>
          <p className="mb-0 mt-1 text-xs text-slate-500 dark:text-slate-400">Create a new request for goods or services.</p>
        </header>

        <form onSubmit={(event) => void submit(event)} className="grid gap-3" aria-busy={submitting}>
          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#353C55] dark:bg-[#20263A]">
            <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Request Details</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>Request Title <span className="text-red-500"></span><input className={inputClass} value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={255} placeholder="e.g. Office chairs" /></label>
              <label className={labelClass}>Department <span className="text-red-500"></span><select className={inputClass} value={department?.id ?? ''} disabled><option value={department?.id ?? ''}>{department ? department.name : departmentError ? 'Department unavailable' : 'Loading department…'}</option></select></label>
              <label className={labelClass}>Required By <span className="text-red-500"></span><input className={inputClass} type="date" value={requiredDate} onChange={(event) => setRequiredDate(event.target.value)} required /></label>
              <label className={labelClass}>Priority<select className={inputClass} value={priority} onChange={(event) => setPriority(event.target.value as 'normal' | 'emergency')}><option value="normal">Normal</option><option value="emergency">Emergency</option></select></label>
              <label className={`${labelClass} sm:col-span-2`}>Purpose / Justification <span className="text-red-500"></span><textarea className={`${inputClass} min-h-16 resize-y`} rows={2} value={justification} onChange={(event) => setJustification(event.target.value)} required maxLength={2000} placeholder="Explain why this request is needed." /></label>
              {priority === 'emergency' && <p className="sm:col-span-2 -mt-2 text-xs text-amber-700 dark:text-amber-300">For an emergency request, provide at least 20 characters of justification.</p>}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#353C55] dark:bg-[#20263A]">
            <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold text-slate-900 dark:text-white">Items</h2><button type="button" onClick={() => setItems((current) => [...current, newLine()])} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#454D68] dark:text-slate-200 dark:hover:bg-[#282E43]"><LuPlus size={14}/> Add Item</button></div>
            <div className="hidden grid-cols-[minmax(0,1fr)_90px_150px_150px_36px] gap-3 rounded-md bg-slate-100 px-3 py-2 text-[10px] font-medium text-slate-600 dark:bg-[#171B2B] dark:text-slate-300 sm:grid"><span>Item / Description</span><span>Quantity</span><span>Unit Price (UGX)</span><span>Total (UGX)</span><span /></div>
            <div className="grid gap-2">
              {items.map((item, index) => {
                const total = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
                return <div key={item.id} className="grid gap-2 rounded-md border border-slate-100 p-2 dark:border-[#353C55] sm:grid-cols-[minmax(0,1fr)_90px_150px_150px_36px] sm:items-center sm:border-0 sm:px-3">
                  <label className={`${labelClass} sm:hidden`}>Item / Description<input className={inputClass} value={item.description} onChange={(event) => updateItem(item.id, { description: event.target.value })} required maxLength={255} /></label>
                  <input aria-label={`Item ${index + 1} description`} className={`${inputClass} hidden sm:block`} value={item.description} onChange={(event) => updateItem(item.id, { description: event.target.value })} required maxLength={255} placeholder="Describe the item" />
                  <label className={`${labelClass} sm:hidden`}>Quantity<input aria-label={`Item ${index + 1} quantity`} className={inputClass} type="number" min="1" step="1" value={item.quantity} onChange={(event) => updateItem(item.id, { quantity: event.target.value })} required /></label>
                  <input aria-label={`Item ${index + 1} quantity`} className={`${inputClass} hidden sm:block`} type="number" min="1" step="1" value={item.quantity} onChange={(event) => updateItem(item.id, { quantity: event.target.value })} required />
                  <label className={`${labelClass} sm:hidden`}>Unit Price (UGX)<input aria-label={`Item ${index + 1} unit price in UGX`} className={inputClass} type="number" min="1" step="1" value={item.unitPrice} onChange={(event) => updateItem(item.id, { unitPrice: event.target.value })} required placeholder="0" /></label>
                  <input aria-label={`Item ${index + 1} unit price in UGX`} className={`${inputClass} hidden sm:block`} type="number" min="1" step="1" value={item.unitPrice} onChange={(event) => updateItem(item.id, { unitPrice: event.target.value })} required placeholder="0" />
                  <div className="text-sm text-slate-700 dark:text-slate-200"><span className="mr-2 text-[10px] text-slate-500 sm:hidden">Total</span><output>{currency.format(total)}</output></div>
                  <button type="button" aria-label={`Remove item ${index + 1}`} disabled={items.length === 1} onClick={() => setItems((current) => current.filter((line) => line.id !== item.id))} className="grid size-8 place-items-center rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-[#282E43]"><LuTrash2 size={15}/></button>
                </div>;
              })}
            </div>
          </section>

          {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
          <div className="flex justify-end gap-2"><button type="button" onClick={onCancel} disabled={submitting} className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-[#454D68] dark:bg-[#20263A] dark:text-slate-200">Cancel</button><button type="submit" aria-disabled={submitting} className="cursor-pointer rounded-md bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700">{submitting ? 'Submitting…' : 'Submit Request'}</button></div>
        </form>
      </main>
    </div>
    {submittedRequest && <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm" role="presentation">
      <section role="dialog" aria-modal="true" aria-labelledby="request-submitted-title" className="relative my-auto max-h-[92dvh] w-full max-w-[560px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl dark:border-[#353C55] dark:bg-[#171B2B] dark:text-white sm:p-5">
        <div className="mx-auto mb-2 grid size-14 place-items-center rounded-full bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300"><LuCheck size={30} strokeWidth={3}/></div>
        <h2 id="request-submitted-title" className="mb-0 text-center text-xl font-bold">Requisition Submitted!</h2>
        <p className="mb-3 mt-1 text-center text-xs text-slate-600 dark:text-slate-300">Your requisition has been sent for approval.</p>

        <div className="grid gap-2 rounded-xl border border-slate-200 p-3 text-[11px] dark:border-[#353C55] sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-center">
          <div className="flex min-w-0 items-center gap-2"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><LuCopy size={16}/></span><span className="min-w-0"><strong className="block text-xs">{requestCode(submittedRequest.id)}</strong><span className="block truncate text-slate-600 dark:text-slate-300">{title.trim()}</span></span></div>
          <div className="border-t border-slate-100 pt-2 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0 dark:border-[#353C55]"><small className="block text-slate-500 dark:text-slate-400">Total Amount</small><strong>{currency.format(totalAmount)}</strong></div>
          <div className="border-t border-slate-100 pt-2 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0 dark:border-[#353C55]"><small className="block text-slate-500 dark:text-slate-400">Budget Line</small><strong className="block max-w-32 truncate">{items[0]?.description.trim() || 'Not specified'}</strong></div>
          <span className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"><span aria-hidden="true">◷</span> Pending Approval</span>
        </div>

        <details open className="mt-2 rounded-xl border border-slate-200 px-3 py-2 text-[10px] dark:border-[#353C55]">
          <summary className="cursor-pointer font-bold">Submitted request details</summary>
          <dl className="mb-0 mt-2 grid grid-cols-2 gap-x-3 gap-y-2">
            <div><dt className="text-slate-500 dark:text-slate-400">Department</dt><dd className="m-0 font-semibold">{department?.name || '—'}</dd></div>
            <div><dt className="text-slate-500 dark:text-slate-400">Required By</dt><dd className="m-0 font-semibold">{requiredDate || '—'}</dd></div>
            <div><dt className="text-slate-500 dark:text-slate-400">Priority</dt><dd className="m-0 font-semibold capitalize">{priority}</dd></div>
            <div className="col-span-2"><dt className="text-slate-500 dark:text-slate-400">Purpose / Justification</dt><dd className="m-0 whitespace-pre-wrap font-medium">{justification || '—'}</dd></div>
            <div className="col-span-2 border-t border-slate-100 pt-2 dark:border-[#353C55]"><dt className="mb-1 text-slate-500 dark:text-slate-400">Items</dt><dd className="m-0 space-y-1">{items.map((item, index) => <div key={item.id} className="flex flex-wrap justify-between gap-x-3"><span>{index + 1}. {item.description || 'Unspecified item'} · Qty {item.quantity || 0}</span><strong>{currency.format((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0))}</strong></div>)}</dd></div>
          </dl>
        </details>

        <section className="mt-3 rounded-xl border border-slate-200 p-3 dark:border-[#353C55]">
          <h3 className="m-0 text-xs font-bold">Approval Progress</h3>
          <p className="mb-0 mt-0.5 text-[10px] text-slate-600 dark:text-slate-300">Track the approval status of your requisition.</p>
          <ol className="mt-4 grid grid-cols-4">
            {[{ label: 'Submitted', status: 'done' }, { label: reviewStage, status: 'current' }, { label: 'Procurement Review', status: 'pending' }, { label: 'Final Approval', status: 'pending' }].map((stage, index) => <li key={`${stage.label}-${index}`} className="relative flex min-w-0 flex-col items-center text-center">
              {index > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-[9px] h-0.5 w-full ${stage.status === 'pending' ? 'bg-slate-200 dark:bg-slate-700' : 'bg-emerald-700'}`}/>}
              <span className={`relative z-10 grid size-[18px] place-items-center rounded-full border-2 ${stage.status === 'done' ? 'border-emerald-700 bg-emerald-700 text-white' : stage.status === 'current' ? 'border-violet-700 bg-white text-violet-700 ring-2 ring-violet-100 dark:bg-[#171B2B] dark:ring-violet-950' : 'border-slate-300 bg-white text-slate-400 dark:border-slate-600 dark:bg-[#171B2B]'}`}>{stage.status === 'done' ? <LuCheck size={11}/> : stage.status === 'current' ? <span className="size-2 rounded-full bg-violet-700"/> : null}</span>
              <strong className={`mt-1.5 max-w-full px-0.5 text-[9px] leading-tight ${stage.status === 'current' ? 'rounded bg-violet-50 py-1 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200' : ''}`}>{stage.label}</strong>
              <small className="mt-0.5 text-[8px] text-slate-500 dark:text-slate-400">{stage.status === 'done' ? submittedAtLabel : stage.status === 'current' ? 'Pending' : 'Pending'}</small>
            </li>)}
          </ol>
        </section>

        <div className="mt-3 rounded-xl bg-violet-50 p-3 text-[10px] text-violet-950 dark:bg-violet-950/40 dark:text-violet-100">
          <h3 className="m-0 flex items-center gap-2 text-xs font-bold"><LuCircleCheck size={15}/>What Happens Next?</h3>
          <ul className="mb-0 mt-1 list-disc space-y-0.5 pl-5"><li>Your requisition is currently with the {reviewStage} stage for review and approval.</li><li>You will be notified of any updates or decisions.</li></ul>
        </div>

        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => onViewRequest(submittedRequest.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 text-[10px] font-semibold text-white hover:bg-emerald-700"><LuEye size={13}/>View Requisition</button>
          <button type="button" onClick={resetForAnotherRequest} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-semibold hover:bg-slate-50 dark:border-[#454D68] dark:hover:bg-[#282E43]"><LuCopy size={12}/>Create Another Requisition</button>
          <button type="button" onClick={onCancel} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-semibold hover:bg-slate-50 dark:border-[#454D68] dark:hover:bg-[#282E43]"><LuArrowLeft size={13}/>Back to Requisitions</button>
        </div>
      </section>
    </div>}
  </div>;
}
