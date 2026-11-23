import { FinanceDecisionDialog } from '../components/finance/FinanceDecisionDialog.tsx';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { useEffect, useState } from 'react';
import type { CostCenterApiRecord } from '../api/organisations/costCenters.ts';
import { request } from '../api/client.ts';
import { systemSettingsApi, type FinancialPeriodRecord } from '../api/settings/systemSettings.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../components/finance/FinanceStatusBadge.tsx';
import { BudgetExceptionsQueue } from '../components/finance/BudgetExceptionsQueue.tsx';
import { saveFinanceBudgetDraft } from '../utils/financeBudgetDrafts.ts';
import { formatMoney } from '../lib/format/index.ts';
import { requisitionLinesTotal } from '../lib/requisitions/index.ts';
import { Select } from '../design-system/ui/index.ts';

interface FinanceRequestOption {
  id: string;
  backendId: number;
  title: string;
  requester: string;
  amount: number | null;
  department: string;
  line: string;
  hasBudget: boolean;
  currentLevelName?: string | null;
  approvedBudget?: number | null;
  committedBudget?: number | null;
  availableAfterRequest?: number | null;
}


function toFinanceRequest(record: RequisitionRecord): FinanceRequestOption {
  const budget = record.department_budget;
  return {
    id: `REQ-${String(record.id).padStart(4, '0')}`,
    backendId: record.id,
    title: record.title || 'Purchase request',
    requester: record.requester_name || `Requester ${record.requester}`,
    amount: requisitionLinesTotal(record),
    department: record.department_name || 'Department not set',
    line: record.cost_centre || 'Budget line not linked',
    hasBudget: budget?.has_budget ?? false,
    currentLevelName: record.current_level_name || 'No current approval level',
    approvedBudget: budget?.allocated == null ? null : Number(budget.allocated),
    committedBudget: budget?.committed == null ? null : Number(budget.committed),
    availableAfterRequest: budget?.available_after_request == null ? null : Number(budget.available_after_request),
  };
}

export function FinanceBudgetAvailabilityPage({ queueRole = 'finance', onDraftSaved }: { queueRole?: 'finance' | 'budget-holder'; onDraftSaved?: () => void }) {
  const owner = useCurrentSessionUser()?.id;
  const [financialYear, setFinancialYear] = useState('');
  const [period, setPeriod] = useState('');
  const [requestId, setRequestId] = useState('');
  const [requestOptions, setRequestOptions] = useState<FinanceRequestOption[]>([]);
  const [liveFinanceRequests, setLiveFinanceRequests] = useState<FinanceRequestOption[]>([]);
  const [requestLoading, setRequestLoading] = useState(true);
  const [dataNotice, setDataNotice] = useState('');
  const [requestLoadError, setRequestLoadError] = useState('');
  const [financialYears, setFinancialYears] = useState<FinancialPeriodRecord[]>([]);
  const [budgetPeriods, setBudgetPeriods] = useState<FinancialPeriodRecord[]>([]);
  const [departmentOptions, setDepartmentOptions] = useState<string[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenterApiRecord[]>([]);
  const [costCentersLoaded, setCostCentersLoaded] = useState(false);
  const [department, setDepartment] = useState('');
  const [budgetLine, setBudgetLine] = useState('');
  const [status, setStatus] = useState<'In progress' | 'Saved' | 'Validated' | 'Exception'>('In progress');
  const [confirmApproval, setConfirmApproval] = useState(false);
  const [savingValidation, setSavingValidation] = useState(false);
  const [message, setMessage] = useState('');
  const selectedRequest = requestOptions.find((request) => request.id === requestId) ?? null;
  const displayRequest: FinanceRequestOption = selectedRequest ?? { id: '', backendId: 0, title: '', requester: '', amount: null, department: '', line: 'Budget line not linked', hasBudget: false };

  const approved = displayRequest.hasBudget ? displayRequest.approvedBudget ?? null : null;
  const committed = displayRequest.committedBudget ?? null;
  const requested = displayRequest.amount;
  const balanceAfter = displayRequest.availableAfterRequest ?? null;
  const hasRequest = requested != null && requested > 0;
  const sufficient = hasRequest && balanceAfter != null && balanceAfter >= 0;
  const selectedYear = financialYears.find((year) => year.name === financialYear);
  const yearPeriods = selectedYear ? budgetPeriods.filter((item) => item.parentId === selectedYear.id) : [];
  const costCentersForDepartment = costCenters.filter((item) => item.department_name === department);
  const departmentChoices = departmentOptions.includes(department) ? departmentOptions : [department, ...departmentOptions];

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    setRequestLoading(true);
    const loadBudgetPeriods = async () => {
      const all: FinancialPeriodRecord[] = [];
      for (let page = 1; ; page += 1) {
        const result = await systemSettingsApi.listFinancialPeriods({ page, kind: 'budget_period', signal });
        all.push(...result.results);
        if (!result.next) return all;
      }
    };
    void Promise.allSettled([
      queueRole === 'budget-holder' ? requisitionsApi.listReview('', 100, signal) : requisitionsApi.listAll(signal),
      request<Array<{ id: number; name: string; is_active: boolean }>>(
        '/api/requisition-lookups/departments/',
        { signal },
      ),
      request<Array<{ id: number; name: string; code: string; campus: string; department_id: number; is_active: boolean }>>(
        '/api/requisition-lookups/cost-centers/',
        { signal },
      ),
      systemSettingsApi.loadFinancialYears(signal),
      loadBudgetPeriods(),
    ]).then(async ([requestResult, departmentResult, costCenterResult, yearsResult, periodsResult]) => {
      if (signal.aborted) return;
      if (requestResult.status === 'fulfilled') {
        const reviewRecords = queueRole === 'budget-holder'
          ? await Promise.all(requestResult.value.filter((record) => record.status === 'SUBMITTED' && record.can_review !== false).map(async (record) => {
            try {
              return await requisitionsApi.getReview(record.id, signal);
            } catch {
              return record;
            }
          }))
          : requestResult.value;
        if (signal.aborted) return;
        const queueRecords = reviewRecords.filter((record) =>
          record.status === 'SUBMITTED' && (queueRole === 'budget-holder' ? record.can_review !== false : true),
        );
        const submitted = queueRecords.map(toFinanceRequest);
        const queueRequests = queueRole === 'budget-holder'
          ? submitted
          : submitted.filter((record) => /finance/i.test(record.currentLevelName || ''));
        setLiveFinanceRequests(queueRequests);
        if (queueRequests.length) {
          setRequestOptions(queueRequests);
          setRequestId(queueRequests[0]!.id);
          setDepartment(queueRequests[0]!.department);
          setBudgetLine(queueRequests[0]!.line);
          setDataNotice(queueRole === 'budget-holder'
            ? `Loaded ${queueRequests.length} request(s) assigned to your Budget Holder review queue.`
            : `Loaded ${submitted.length} submitted request(s); ${queueRequests.length} are currently at the Finance approval level. Live budget balances are not available to Finance yet.`);
        } else {
          setRequestOptions([]);
          setRequestId('');
          setDataNotice('');
        }
      } else {
        setRequestOptions([]);
        setRequestId('');
        setLiveFinanceRequests([]);
        setRequestLoadError(requestResult.reason instanceof Error ? requestResult.reason.message : 'Submitted requests could not be loaded.');
      }
      if (departmentResult.status === 'fulfilled') {
        const names = departmentResult.value.filter((item) => item.is_active).map((item) => item.name);
        setDepartmentOptions(names);
      }
      if (costCenterResult.status === 'fulfilled') {
        const namesById = new Map(
          departmentResult.status === 'fulfilled'
            ? departmentResult.value.map((item) => [item.id, item.name])
            : [],
        );
        setCostCenters(costCenterResult.value.filter((item) => item.is_active).map((item) => ({
          id: item.id,
          name: item.name,
          code: item.code,
          department_id: item.department_id,
          department_name: namesById.get(item.department_id) ?? '',
          campus: item.campus,
          owner_id: null,
          owner_name: '',
          is_active: item.is_active,
        })));
        setCostCentersLoaded(true);
      }
      if (yearsResult.status === 'fulfilled') {
        setFinancialYears(yearsResult.value);
        const currentYear = yearsResult.value.find((year) => year.status === 'active') ?? yearsResult.value[0];
        if (currentYear) {
          setFinancialYear(currentYear.name);
          if (periodsResult.status === 'fulfilled') {
            const currentPeriod = periodsResult.value.find((item) => item.parentId === currentYear.id && item.status === 'active')
              ?? periodsResult.value.find((item) => item.parentId === currentYear.id);
            if (currentPeriod) setPeriod(currentPeriod.name);
          }
        }
      }
      if (periodsResult.status === 'fulfilled') setBudgetPeriods(periodsResult.value);
      const unavailableReferences = [
        departmentResult.status === 'rejected' ? 'departments' : '',
        costCenterResult.status === 'rejected' ? 'cost centres' : '',
        yearsResult.status === 'rejected' ? 'financial years' : '',
        periodsResult.status === 'rejected' ? 'budget periods' : '',
      ].filter(Boolean);
      if (unavailableReferences.length) {
        setDataNotice((current) => `${current} Reference data unavailable: ${unavailableReferences.join(', ')}.`);
      }
    }).finally(() => { if (!signal.aborted) setRequestLoading(false); });
    return () => controller.abort();
  }, [queueRole]);

  function updateDepartment(value: string) {
    setDepartment(value);
    setBudgetLine('Budget line not linked');
    setStatus('In progress');
    setMessage('');
  }

  function selectRequest(value: string) {
    const next = requestOptions.find((request) => request.id === value);
    if (!next) return;
    setRequestId(next.id);
    setDepartment(next.department);
    setBudgetLine(next.line);
    setStatus('In progress');
    setMessage('');
  }

  function saveDraft() {
    if (!selectedRequest) {
      setStatus('Exception');
      setMessage('Select a Finance request before saving a budget review draft.');
      return;
    }
    try {
      saveFinanceBudgetDraft(owner, {
        requestId: selectedRequest.id,
        title: selectedRequest.title,
        requester: selectedRequest.requester,
        amount: selectedRequest.amount,
        department: department || selectedRequest.department,
        budgetLine,
        financialYear,
        period,
      });
      setStatus('Saved');
      setMessage('Budget review saved to Drafts.');
      onDraftSaved?.();
    } catch {
      setMessage('The budget review draft could not be saved in this browser.');
    }
  }

  async function validate() {
    if (!selectedRequest) {
      setStatus('Exception');
      setMessage('There is no live request at the Finance approval step to validate.');
      return;
    }
    if (requested == null) {
      setStatus('Exception');
      setMessage('Request item pricing is incomplete. Finance cannot compare this request until all item costs are available.');
      return;
    }
    if (balanceAfter == null) {
      setStatus('Exception');
      setMessage('Budget data is unavailable for this request. Finance approval cannot continue until a budget allocation is assigned.');
      return;
    }
    if (!sufficient) {
      setStatus('Exception');
      setMessage(`Budget exception: this request exceeds the available balance by ${formatMoney(Math.abs(balanceAfter))}.`);
      return;
    }
    setStatus('Validated');
    setMessage(`Budget check passed. ${formatMoney(balanceAfter)} will remain available.`);
  }

  async function approveValidatedRequest() {
    if (!selectedRequest || !sufficient || status !== 'Validated') throw new Error('Check the budget before approving this purchase request.');
    setSavingValidation(true);
    setMessage('');
    try {
      await requisitionsApi.approve(selectedRequest.backendId);
      setStatus('In progress');
      setMessage(`${displayRequest.id} approved successfully.`);
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/' } }));
    } finally {
      setSavingValidation(false);
    }
  }

  return <DashboardPageLayout
    eyebrow={`Home / ${queueRole === 'budget-holder' ? 'Budget Holder' : 'Finance'} / Budget availability`}
    title="Budget availability"
    description={queueRole === 'budget-holder' ? 'Review requests assigned to your budget line and check available funds before approval.' : 'Review the approved budget data and current available balance.'}
    className="finance-budget-availability"
  >
    {message && <FinanceAlert tone={status === 'Exception' ? 'warning' : status === 'Validated' ? 'success' : 'info'}>{message}</FinanceAlert>}
    {requestLoadError && <FinanceAlert tone="error">Live requests could not be loaded: {requestLoadError}</FinanceAlert>}
    {requestLoading && <FinanceAlert tone="info">Loading submitted requests and finance reference data…</FinanceAlert>}
    {dataNotice && <FinanceAlert tone="info">{dataNotice}</FinanceAlert>}

    {selectedRequest ? <section className="finance-budget-availability__summary" aria-label={`${queueRole === 'budget-holder' ? 'Budget Holder' : 'Finance'} budget status`}>
      <article className="finance-budget-availability__card rounded-2xl border border-line bg-panel p-5"><h2 className="m-0 text-sm font-bold">Requests in review</h2><p className="mb-0 mt-3 text-2xl font-bold">{liveFinanceRequests.length}</p><p className="mb-0 mt-2 text-xs text-muted">Live submitted requests at this approval level</p></article>
      <article className="finance-budget-availability__card rounded-2xl border border-line bg-panel p-5"><h2 className="m-0 text-sm font-bold">Available after request</h2><p className="mb-0 mt-3 text-base font-semibold">{queueRole === 'budget-holder' && balanceAfter != null ? formatMoney(balanceAfter) : 'Unavailable'}</p><p className="mb-0 mt-2 text-xs text-muted">{queueRole === 'budget-holder' ? 'Based on the selected request’s budget validation data' : 'Budget information is not available to Finance here yet'}</p></article>
      <article className="finance-budget-availability__card rounded-2xl border border-line bg-panel p-5"><h2 className="m-0 text-sm font-bold">Validation status</h2><p className="mb-0 mt-3 text-base font-semibold">{queueRole === 'budget-holder' ? balanceAfter == null ? 'Budget data unavailable' : balanceAfter < 0 ? 'Insufficient funds' : 'Funds available' : 'Waiting for budget data'}</p><p className="mb-0 mt-2 text-xs text-muted">{queueRole === 'budget-holder' && balanceAfter != null ? 'Check each assigned request before approval' : 'Live approval remains disabled'}</p></article>
    </section> : null}

    <section className="finance-budget-availability__workspace">
      <article className="flex min-h-[560px] flex-col rounded-2xl border border-line bg-panel p-5 sm:p-6">
        <div><h2 className="m-0 text-xl font-bold">Check budget availability</h2><p className="mb-0 mt-2 text-sm text-muted">Review the approved budget data and current available balance.</p></div>
        <div className="finance-budget-availability__fields mt-5">
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Submitted request<Select disabled={requestLoading} value={requestId} onChange={(event) => selectRequest(event.target.value)}>{requestOptions.map((request) => <option key={request.id} value={request.id}>{request.id} · {request.title}</option>)}</Select></label>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Financial year<Select value={financialYear} onChange={(event) => { const next = event.target.value; setFinancialYear(next); const nextYear = financialYears.find((year) => year.name === next); const nextPeriod = nextYear ? budgetPeriods.find((item) => item.parentId === nextYear.id && item.status === 'active') ?? budgetPeriods.find((item) => item.parentId === nextYear.id) : null; if (nextPeriod) setPeriod(nextPeriod.name); setStatus('In progress'); setMessage(''); }}>{financialYears.length ? financialYears.map((year) => <option key={year.id} value={year.name}>{year.name}</option>) : <option value="">No financial year available</option>}</Select></label>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Budget period<Select value={period} onChange={(event) => { setPeriod(event.target.value); setStatus('In progress'); setMessage(''); }}>{yearPeriods.length ? yearPeriods.map((item) => <option key={item.id} value={item.name}>{item.name}</option>) : <option value="">No budget period available</option>}</Select></label>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Department<Select value={department} onChange={(event) => updateDepartment(event.target.value)}>{departmentChoices.map((item) => <option key={item}>{item}</option>)}</Select></label>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Budget line<Select disabled value={budgetLine}><option value={budgetLine}>{displayRequest.line}</option></Select></label>
          <div className="grid gap-1.5 text-xs font-semibold text-muted">Configured cost centres<div className="flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-xs font-normal text-content">{costCentersForDepartment.length ? costCentersForDepartment.map((item) => `${item.code} · ${item.name}`).join(', ') : costCentersLoaded ? 'No cost centres returned for this department' : 'Cost centre records unavailable'}</div></div>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Approved budget<div className="flex h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-normal text-content">{approved == null ? queueRole === 'budget-holder' ? 'Budget data unavailable for this request' : 'Budget information is not available here yet' : formatMoney(approved)}</div></label>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Committed / spent<div className="flex h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-normal text-content">{committed == null ? 'Unavailable' : formatMoney(committed)}</div></label>
          <div className="grid gap-1.5 text-xs font-semibold text-muted">Request amount<div className="flex h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-content">{requested == null ? 'Pricing incomplete' : formatMoney(requested)}</div><span className="font-normal text-muted">{displayRequest.id || ''}{displayRequest.requester ? ` · ${displayRequest.requester}` : ''}</span></div>
          <div className="grid gap-1.5 text-xs font-semibold text-muted">Available after request<div className={`flex h-11 items-center rounded-lg border px-3 text-sm font-semibold ${balanceAfter == null ? 'border-amber-200 bg-amber-50 text-amber-900' : sufficient ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>{balanceAfter == null ? 'Budget unavailable' : formatMoney(balanceAfter)}</div></div>
        </div>

      </article>

      <aside className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
        <h2 className="m-0 text-xl font-bold">Workflow & related items</h2>
        <span className="mt-5 inline-flex"><FinanceStatusBadge status={status === 'Exception' ? 'Near Limit' : status === 'Validated' ? 'Verified' : status}>{status}</FinanceStatusBadge></span>
        <dl className="mt-8 grid gap-5 text-xs"><div><dt className="text-[10px] font-semibold uppercase text-muted">Owner</dt><dd className="mb-0 mt-1 text-sm">Finance</dd></div><div><dt className="text-[10px] font-semibold uppercase text-muted">Current step</dt><dd className="mb-0 mt-1 text-sm">{displayRequest.currentLevelName || 'Finance'}</dd></div><div><dt className="text-[10px] font-semibold uppercase text-muted">Reference</dt><dd className="mb-0 mt-1 text-sm">{displayRequest.id || '—'} • {financialYear}</dd></div><div><dt className="text-[10px] font-semibold uppercase text-muted">Budget status</dt><dd className="mb-0 mt-1 text-sm">{balanceAfter == null ? 'Budget unavailable' : sufficient ? 'Sufficient funds available' : 'Insufficient funds'}</dd></div><div><dt className="text-[10px] font-semibold uppercase text-muted">Next action</dt><dd className="mb-0 mt-1 text-sm">{status === 'Validated' ? 'Complete approval to reserve funds' : status === 'Exception' ? 'Resolve budget exception' : 'Finance decision'}</dd></div></dl>
        <div className="mt-8 border-t border-line pt-5"><h3 className="m-0 text-[10px] font-semibold uppercase text-muted">Audit trail</h3><ul className="mb-0 mt-3 grid list-none gap-2 p-0 text-xs text-muted"><li>{displayRequest.id ? `Request submitted by ${displayRequest.requester}` : 'No Finance request selected'}</li><li>{status === 'Validated' ? 'Budget check passed by Finance' : status === 'Exception' ? 'Budget exception identified' : 'Budget check pending finance review'}</li></ul></div>
      </aside>
    </section>


    <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap justify-end gap-3 border-t border-line bg-panel/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6"><button type="button" className="min-w-32 justify-center rounded-lg border border-line bg-transparent px-4 py-2 text-xs font-semibold text-content transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line" onClick={saveDraft}>Save as draft</button><button type="button" className="min-w-40 justify-center rounded-lg border border-line bg-transparent px-4 py-2 text-xs font-semibold text-content transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line" onClick={() => void validate()}>{savingValidation ? 'Checking…' : 'Check availability'}</button>{queueRole === 'finance' ? <button type="button" className="primary-button finance-budget-availability__approve-button min-w-40 justify-center" disabled={requestLoading || savingValidation || !sufficient || status !== 'Validated'} onClick={() => setConfirmApproval(true)}>{savingValidation ? 'Saving…' : 'Approve request'}</button> : null}</div>
    {queueRole === 'finance' && <BudgetExceptionsQueue />}
    {confirmApproval && <FinanceDecisionDialog decision="approve" onClose={() => setConfirmApproval(false)}
      onConfirm={approveValidatedRequest} />}
  </DashboardPageLayout>;
}
