import { useEffect, useMemo, useRef, useState } from 'react';
import { LuCirclePlus, LuFileText, LuSearch } from 'react-icons/lu';
import { listRecords } from '../hooks/useApiCollection.ts';
import { organisationsApi } from '../api/organisations/organisations.ts';
import type { CostCenterApiRecord } from '../api/organisations/costCenters.ts';
import { systemSettingsApi, type FinancialPeriodRecord } from '../api/settings/systemSettings.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
const departments = ['Clinical services', 'Administration', 'Teaching & learning', 'Facilities'];
const linesByDepartment: Record<string, string[]> = {
  'Clinical services': ['Clinical supplies / UGX 41.2', 'Medical equipment / UGX 42.1', 'Laboratory supplies / UGX 41.5'],
  Administration: ['Office supplies / UGX 22.1', 'Professional services / UGX 22.4'],
  'Teaching & learning': ['Learning materials / UGX 31.1', 'Classroom equipment / UGX 31.4'],
  Facilities: ['Repairs & maintenance / UGX 51.2', 'Utilities / UGX 52.1'],
};

const approvedByLine: Record<string, number> = {
  'Clinical supplies / UGX 41.2': 200_000_000,
  'Medical equipment / UGX 42.1': 145_000_000,
  'Laboratory supplies / UGX 41.5': 95_000_000,
  'Office supplies / UGX 22.1': 70_000_000,
  'Professional services / UGX 22.4': 110_000_000,
  'Learning materials / UGX 31.1': 180_000_000,
  'Classroom equipment / UGX 31.4': 125_000_000,
  'Repairs & maintenance / UGX 51.2': 230_000_000,
  'Utilities / UGX 52.1': 165_000_000,
};

const periods = ['Current quarter', 'Q1 · Jul–Sep', 'Q2 · Oct–Dec', 'Q3 · Jan–Mar', 'Q4 · Apr–Jun'];
const relatedRecords = [
  { code: 'REQ-2418', title: 'Medical supplies · Ward A', status: 'Linked', tone: 'green' },
  { code: 'BUD-4102', title: 'Clinical supplies budget', status: 'Available', tone: 'green' },
  { code: 'SUP-028', title: 'Crestline Distributors', status: 'Verified', tone: 'green' },
  { code: 'POL-04', title: 'Competitive quote policy', status: 'Compliant', tone: 'green' },
];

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

function requestAmount(record: RequisitionRecord): number | null {
  if (!record.items.length || record.items.some((item) => item.unit_price == null || item.unit_price === '')) return null;
  const amounts = record.items.map((item) => Number(item.unit_price) * Number(item.quantity));
  return amounts.every(Number.isFinite) ? amounts.reduce((total, value) => total + value, 0) : null;
}

function toFinanceRequest(record: RequisitionRecord): FinanceRequestOption {
  const budget = record.department_budget;
  return {
    id: `REQ-${String(record.id).padStart(4, '0')}`,
    backendId: record.id,
    title: record.title || 'Purchase request',
    requester: record.requester_name || `Requester ${record.requester}`,
    amount: requestAmount(record),
    department: record.department_name || 'Department not set',
    line: record.cost_centre || 'Budget line not linked',
    hasBudget: budget?.has_budget ?? false,
    currentLevelName: record.current_level_name || 'No current approval level',
    approvedBudget: budget?.allocated == null ? null : Number(budget.allocated),
    committedBudget: budget?.committed == null ? null : Number(budget.committed),
    availableAfterRequest: budget?.available_after_request == null ? null : Number(budget.available_after_request),
  };
}

export function FinanceBudgetAvailabilityPage({ queueRole = 'finance' }: { queueRole?: 'finance' | 'budget-holder' }) {
  const [financialYear, setFinancialYear] = useState('FY 2026');
  const [period, setPeriod] = useState(periods[0]!);
  const [requestId, setRequestId] = useState('');
  const [requestOptions, setRequestOptions] = useState<FinanceRequestOption[]>([]);
  const [liveFinanceRequests, setLiveFinanceRequests] = useState<FinanceRequestOption[]>([]);
  const [usingSampleRequests, setUsingSampleRequests] = useState(false);
  const [requestLoading, setRequestLoading] = useState(true);
  const [dataNotice, setDataNotice] = useState('');
  const [requestLoadError, setRequestLoadError] = useState('');
  const [financialYears, setFinancialYears] = useState<FinancialPeriodRecord[]>([]);
  const [budgetPeriods, setBudgetPeriods] = useState<FinancialPeriodRecord[]>([]);
  const [departmentOptions, setDepartmentOptions] = useState<string[]>(departments);
  const [costCenters, setCostCenters] = useState<CostCenterApiRecord[]>([]);
  const [costCentersLoaded, setCostCentersLoaded] = useState(false);
  const [department, setDepartment] = useState('');
  const [budgetLine, setBudgetLine] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const [reservations, setReservations] = useState<Record<string, { line: string; amount: number }>>({});
  const [status, setStatus] = useState<'In progress' | 'Saved' | 'Validated' | 'Exception' | 'Reserved'>('In progress');
  const [serverValidation, setServerValidation] = useState<{ requestId: number; requested: number; available: number | null; sufficient: boolean } | null>(null);
  const [savingValidation, setSavingValidation] = useState(false);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const selectedRequest = requestOptions.find((request) => request.id === requestId) ?? null;
  const displayRequest: FinanceRequestOption = selectedRequest ?? { id: '', backendId: 0, title: '', requester: '', amount: null, department: '', line: 'Budget line not linked', hasBudget: false };

  const approved = !displayRequest.hasBudget
    ? null
    : usingSampleRequests ? approvedByLine[budgetLine] ?? 0 : displayRequest.approvedBudget ?? null;
  const committed = approved == null
    ? null
    : displayRequest.committedBudget ?? (usingSampleRequests ? Math.round(approved * 0.78) : null);
  const uncommitted = approved == null || committed == null ? null : approved - committed;
  const selectedReservation = displayRequest.id ? reservations[displayRequest.id] : undefined;
  const isReserved = Boolean(selectedReservation);
  const reservedOnLine = Object.values(reservations).filter((reservation) => reservation.line === budgetLine).reduce((total, reservation) => total + reservation.amount, 0);
  const selectedReservedOnLine = selectedReservation?.line === budgetLine ? selectedReservation.amount : 0;
  const reservedByOthers = reservedOnLine - selectedReservedOnLine;
  const available = uncommitted == null ? null : uncommitted - reservedOnLine;
  const requested = displayRequest.amount;
  const availableBeforeRequest = uncommitted == null ? null : uncommitted - reservedByOthers;
  const liveValidation = queueRole === 'finance' && serverValidation?.requestId === displayRequest.backendId ? serverValidation : null;
  const balanceAfter = liveValidation ? liveValidation.available == null ? null : liveValidation.available - liveValidation.requested : displayRequest.availableAfterRequest != null && Number.isFinite(displayRequest.availableAfterRequest)
    ? displayRequest.availableAfterRequest
    : availableBeforeRequest == null || requested == null ? null : availableBeforeRequest - requested;
  const hasRequest = requested != null && requested > 0;
  const sufficient = hasRequest && balanceAfter != null && balanceAfter >= 0;
  const selectedYear = financialYears.find((year) => year.name === financialYear);
  const yearPeriods = selectedYear ? budgetPeriods.filter((item) => item.parentId === selectedYear.id) : [];
  const costCentersForDepartment = costCenters.filter((item) => item.department_name === department);
  const departmentChoices = departmentOptions.includes(department) ? departmentOptions : [department, ...departmentOptions];
  const matchesRelated = useMemo(() => relatedRecords.map((item, index) => index === 0 && displayRequest.id ? { ...item, code: displayRequest.id, title: displayRequest.title } : item).filter((item) => `${item.code} ${item.title} ${item.status}`.toLowerCase().includes(search.trim().toLowerCase())), [search, displayRequest]);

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
      organisationsApi.loadDepartments(signal),
      listRecords<CostCenterApiRecord>('/api/cost-centers/', signal),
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
        setUsingSampleRequests(false);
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
        const names = departmentResult.value.filter((item) => item.status === 'Active').map((item) => item.name);
        if (names.length) setDepartmentOptions(names);
      }
      if (costCenterResult.status === 'fulfilled') {
        setCostCenters(costCenterResult.value.filter((item) => item.is_active));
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
    setBudgetLine(usingSampleRequests ? linesByDepartment[value]?.[0] ?? '' : 'Budget line not linked');
    setStatus('In progress');
    setMessage('');
    setServerValidation(null);
  }

  function selectRequest(value: string) {
    const next = requestOptions.find((request) => request.id === value);
    if (!next) return;
    setRequestId(next.id);
    setDepartment(next.department);
    setBudgetLine(next.line);
    setStatus(reservations[next.id] ? 'Reserved' : 'In progress');
    setServerValidation(null);
    setMessage('');
  }

  function returnToLiveRequests() {
    setRequestOptions(liveFinanceRequests);
    setRequestId(liveFinanceRequests[0]?.id ?? '');
    setUsingSampleRequests(false);
    setDataNotice(liveFinanceRequests.length
      ? `Showing ${liveFinanceRequests.length} live request(s) currently at Finance.`
      : 'No submitted requests are currently at the Finance approval level.');
    setMessage('');
    setStatus('In progress');
  }

  async function validate() {
    if (!selectedRequest) {
      setStatus('Exception');
      setMessage('There is no live request at the Finance approval step to validate.');
      return;
    }
    if (queueRole === 'finance') {
      setSavingValidation(true);
      setMessage('');
      try {
        const result = await requisitionsApi.validateFinanceBudget(selectedRequest.backendId);
        const validation = { requestId: selectedRequest.backendId, requested: Number(result.requested_amount), available: result.available_amount == null ? null : Number(result.available_amount), sufficient: result.is_sufficient };
        setServerValidation(validation);
        setStatus(result.is_sufficient ? 'Reserved' : 'Exception');
        setMessage(result.is_sufficient
          ? `${result.message} ${validation.available == null ? '' : `${money.format(Math.max(0, validation.available - validation.requested))} will remain available.`}`
          : result.message);
        window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/' } }));
      } catch (reason) {
        setStatus('Exception');
        setMessage(reason instanceof Error ? reason.message : 'The backend could not validate this budget.');
      } finally {
        setSavingValidation(false);
      }
      return;
    }
    if (requested == null) {
      setStatus('Exception');
      setMessage('Request item pricing is incomplete. Finance cannot compare this request until all item costs are available.');
      return;
    }
    if (isReserved) {
      setStatus('Reserved');
      setMessage(`${displayRequest.id} already has ${money.format(requested)} reserved. Duplicate reservation is prevented.`);
      return;
    }
    if (balanceAfter == null) {
      setStatus('Exception');
      setMessage('Budget data is unavailable for this request. Finance approval cannot continue until a budget allocation is assigned.');
      return;
    }
    if (!sufficient) {
      setStatus('Exception');
      setMessage(`Budget exception: this request exceeds the available balance by ${money.format(Math.abs(balanceAfter))}.`);
      return;
    }
    setStatus('Validated');
    setMessage(`Budget check passed. ${money.format(balanceAfter)} will remain available.`);
  }

  function approveAndReserve() {
    if (status !== 'Validated' || !sufficient || isReserved || requested == null || !usingSampleRequests || !selectedRequest) return;
    setReservations((current) => ({ ...current, [displayRequest.id]: { line: budgetLine, amount: requested } }));
    setStatus('Reserved');
    setMessage(`${money.format(requested)} reserved for ${displayRequest.id}. Available balance updated.`);
  }

  async function approveValidatedRequest() {
    if (!selectedRequest || !liveValidation?.sufficient || status !== 'Reserved') return;
    setSavingValidation(true);
    setMessage('');
    try {
      await requisitionsApi.approve(selectedRequest.backendId);
      setStatus('Reserved');
      setMessage(`${displayRequest.id} approved successfully.`);
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/' } }));
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'The request could not be approved.');
    } finally {
      setSavingValidation(false);
    }
  }

  return <DashboardPageLayout
    eyebrow={`Home / ${queueRole === 'budget-holder' ? 'Budget Holder' : 'Finance'} / Budget availability`}
    title="Budget availability"
    description={queueRole === 'budget-holder' ? 'Review requests assigned to your budget line and check available funds before approval.' : 'Review the approved budget data and current available balance.'}
    className="finance-budget-availability"
    controls={<label className="flex h-10 w-full items-center gap-2 rounded-lg border border-line bg-panel px-3 text-muted sm:w-64"><LuSearch size={14} aria-hidden="true"/><span className="sr-only">Search related records</span><input className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search anything"/></label>}
  >
    {message && <div role={status === 'Exception' ? 'alert' : 'status'} className={`rounded-lg border px-4 py-3 text-xs ${status === 'Exception' ? 'border-amber-200 bg-amber-50 text-amber-950' : 'border-emerald-200 bg-emerald-50 text-emerald-950'}`}>{message}</div>}
    {requestLoadError && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">Live requests could not be loaded: {requestLoadError}</div>}
    {requestLoading && <div role="status" className="rounded-lg border border-line bg-panel px-4 py-3 text-xs text-muted">Loading submitted requests and finance reference data…</div>}
    {dataNotice && <div role="status" className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950">{dataNotice}</div>}
    {!requestLoading && usingSampleRequests && <button type="button" className="text-xs font-semibold text-sky-800 underline" onClick={returnToLiveRequests}>Return to live request queue</button>}

    {usingSampleRequests ? <section className="finance-budget-availability__summary" aria-label="Sample budget overview">
      <article className="finance-budget-availability__card rounded-2xl border border-line bg-panel p-5">
        <h2 className="m-0 text-sm font-bold">Available status</h2>
        <div className="finance-budget-availability__status-row mt-3">
          <div className="grid size-[86px] shrink-0 place-items-center rounded-full" style={{ background: 'conic-gradient(#f29a7b 0 34%, #9875d1 34% 48%, #f29a7b 48% 62%, #9875d1 62% 75%, #f29a7b 75% 89%, #e9edf0 89% 100%)' }} role="img" aria-label="61 percent available"><span className="grid size-[58px] place-items-center rounded-full bg-panel text-sm font-bold">61%</span></div>
          <dl className="finance-budget-availability__legend m-0 text-xs"><div><dt className="text-muted"><i className="mr-2 inline-block size-2 rounded-full bg-slate-500"/>Available</dt><dd className="m-0 font-semibold">3</dd></div><div><dt className="text-muted"><i className="mr-2 inline-block size-2 rounded-full bg-violet-400"/>Exception</dt><dd className="m-0 font-semibold">{status === 'Exception' ? 3 : 2}</dd></div><div><dt className="text-muted"><i className="mr-2 inline-block size-2 rounded-full bg-orange-300"/>Reviewed</dt><dd className="m-0 font-semibold">5</dd></div></dl>
        </div>
      </article>

      <article className="finance-budget-availability__card rounded-2xl border border-line bg-panel p-5">
        <h2 className="m-0 text-sm font-bold">Available budget</h2>
        <div className="finance-budget-availability__budget-top mt-2"><div><p className="m-0 text-2xl font-bold tracking-tight">{available == null ? 'Unavailable' : money.format(available)}</p><p className="mb-0 mt-3 text-xs text-muted">Approved balance • {financialYear}</p></div><div className="finance-budget-availability__bars" aria-hidden="true">{[44, 58, 48, 72, 62].map((height, index) => <span key={index} className={index === 4 ? 'is-current' : ''} style={{ height: `${height}px` }}/>)}</div></div>
      </article>

      <article className="finance-budget-availability__card rounded-2xl border border-line bg-panel p-5">
        <div className="flex items-start justify-between gap-2"><div><h2 className="m-0 text-sm font-bold">Budget checks</h2><p className="mb-0 mt-3 text-xs text-muted">6 requests in review</p></div><span className={`mt-8 rounded-full px-3 py-1.5 text-[10px] font-bold uppercase ${status === 'Exception' ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>{status === 'Exception' ? 'Review' : 'Active'}</span></div>
        <div className="finance-budget-availability__gauge-wrap" aria-label="60 percent of budget checks complete" role="img"><svg viewBox="0 0 180 100" aria-hidden="true">{Array.from({ length: 13 }, (_, index) => { const angle = (-150 + index * 12.5) * Math.PI / 180; const x1 = 90 + 61 * Math.cos(angle); const y1 = 79 + 61 * Math.sin(angle); const x2 = 90 + 77 * Math.cos(angle); const y2 = 79 + 77 * Math.sin(angle); return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} stroke={index < 8 ? '#526454' : '#e9edeb'} strokeWidth="8" strokeLinecap="round"/>; })}<text x="90" y="67" textAnchor="middle" fill="currentColor" fontSize="18" fontWeight="700">60%</text><text x="90" y="82" textAnchor="middle" fill="#82909a" fontSize="8">complete</text></svg></div>
      </article>
    </section> : selectedRequest ? <section className="finance-budget-availability__summary" aria-label={`${queueRole === 'budget-holder' ? 'Budget Holder' : 'Finance'} budget status`}>
      <article className="finance-budget-availability__card rounded-2xl border border-line bg-panel p-5"><h2 className="m-0 text-sm font-bold">Requests in review</h2><p className="mb-0 mt-3 text-2xl font-bold">{liveFinanceRequests.length}</p><p className="mb-0 mt-2 text-xs text-muted">Live submitted requests at this approval level</p></article>
      <article className="finance-budget-availability__card rounded-2xl border border-line bg-panel p-5"><h2 className="m-0 text-sm font-bold">Available after request</h2><p className="mb-0 mt-3 text-base font-semibold">{queueRole === 'budget-holder' && balanceAfter != null ? money.format(balanceAfter) : 'Unavailable'}</p><p className="mb-0 mt-2 text-xs text-muted">{queueRole === 'budget-holder' ? 'Based on the selected request’s budget validation data' : 'Finance budget endpoint access is not configured'}</p></article>
      <article className="finance-budget-availability__card rounded-2xl border border-line bg-panel p-5"><h2 className="m-0 text-sm font-bold">Validation status</h2><p className="mb-0 mt-3 text-base font-semibold">{queueRole === 'budget-holder' ? balanceAfter == null ? 'Budget data unavailable' : balanceAfter < 0 ? 'Insufficient funds' : 'Funds available' : 'Waiting for budget data'}</p><p className="mb-0 mt-2 text-xs text-muted">{queueRole === 'budget-holder' && balanceAfter != null ? 'Check each assigned request before approval' : 'Live approval remains disabled'}</p></article>
    </section> : null}

    <section className="finance-budget-availability__workspace">
      <article className="flex min-h-[560px] flex-col rounded-2xl border border-line bg-panel p-5 sm:p-6">
        <div><h2 className="m-0 text-xl font-bold">Check budget availability</h2><p className="mb-0 mt-2 text-sm text-muted">Review the approved budget data and current available balance.</p></div>
        <div className="finance-budget-availability__fields mt-5">
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Submitted request<select disabled={requestLoading} className="h-11 rounded-lg border border-line bg-panel px-3 text-sm font-normal text-content disabled:opacity-70" value={requestId} onChange={(event) => selectRequest(event.target.value)}>{requestOptions.map((request) => <option key={request.id} value={request.id}>{request.id} · {request.title}</option>)}</select></label>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Financial year<select disabled={isReserved} className="h-11 rounded-lg border border-line bg-panel px-3 text-sm font-normal text-content disabled:opacity-70" value={financialYear} onChange={(event) => { const next = event.target.value; setFinancialYear(next); const nextYear = financialYears.find((year) => year.name === next); const nextPeriod = nextYear ? budgetPeriods.find((item) => item.parentId === nextYear.id && item.status === 'active') ?? budgetPeriods.find((item) => item.parentId === nextYear.id) : null; if (nextPeriod) setPeriod(nextPeriod.name); setStatus('In progress'); setMessage(''); }}>{financialYears.length ? financialYears.map((year) => <option key={year.id} value={year.name}>{year.name}</option>) : <><option>FY 2026</option><option>FY 2025</option><option>FY 2027</option></>}</select></label>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Budget period<select disabled={isReserved} className="h-11 rounded-lg border border-line bg-panel px-3 text-sm font-normal text-content disabled:opacity-70" value={period} onChange={(event) => { setPeriod(event.target.value); setStatus('In progress'); setMessage(''); }}>{yearPeriods.length ? yearPeriods.map((item) => <option key={item.id} value={item.name}>{item.name}</option>) : periods.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Department<select disabled={isReserved} className="h-11 rounded-lg border border-line bg-panel px-3 text-sm font-normal text-content disabled:opacity-70" value={department} onChange={(event) => updateDepartment(event.target.value)}>{departmentChoices.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Budget line<select disabled={isReserved || !usingSampleRequests} className="h-11 rounded-lg border border-line bg-panel px-3 text-sm font-normal text-content disabled:opacity-70" value={budgetLine} onChange={(event) => { setBudgetLine(event.target.value); setStatus('In progress'); setMessage(''); }}>{usingSampleRequests ? (linesByDepartment[department] ?? []).map((item) => <option key={item}>{item}</option>) : <option value={budgetLine}>{displayRequest.line}</option>}</select></label>
          <div className="grid gap-1.5 text-xs font-semibold text-muted">Configured cost centres<div className="flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-xs font-normal text-content">{costCentersForDepartment.length ? costCentersForDepartment.map((item) => `${item.code} · ${item.name}`).join(', ') : costCentersLoaded ? 'No cost centres returned for this department' : 'Cost centre records unavailable'}</div></div>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Approved budget<div className="flex h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-normal text-content">{approved == null ? usingSampleRequests ? 'No approved allocation' : queueRole === 'budget-holder' ? 'Budget data unavailable for this request' : 'Budget endpoint unavailable to Finance' : money.format(approved)}</div></label>
          <label className="grid gap-1.5 text-xs font-semibold text-muted">Committed / spent<div className="flex h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-normal text-content">{committed == null ? 'Unavailable' : money.format(committed)}</div></label>
          <div className="grid gap-1.5 text-xs font-semibold text-muted">Reserved on this line<div className="flex h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-normal text-content">{money.format(reservedOnLine)}</div></div>
          <div className="grid gap-1.5 text-xs font-semibold text-muted">Request amount<div className="flex h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-content">{requested == null ? 'Pricing incomplete' : money.format(requested)}</div><span className="font-normal text-muted">{displayRequest.id || 'No Finance request selected'}{displayRequest.requester ? ` · ${displayRequest.requester}` : ''}</span></div>
          <div className="grid gap-1.5 text-xs font-semibold text-muted">Available after request<div className={`flex h-11 items-center rounded-lg border px-3 text-sm font-semibold ${balanceAfter == null ? 'border-amber-200 bg-amber-50 text-amber-900' : sufficient ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>{balanceAfter == null ? 'Budget unavailable' : money.format(balanceAfter)}</div></div>
          <div className="grid gap-1.5 text-xs font-semibold text-muted">Commitment status<div className={`flex h-11 items-center rounded-lg border px-3 text-sm font-semibold ${isReserved ? 'border-sky-200 bg-sky-50 text-sky-800' : 'border-line bg-surface text-muted'}`}>{isReserved ? `Reserved · ${money.format(selectedReservation?.amount ?? requested ?? 0)}` : 'Not reserved'}</div></div>
        </div>

        <div className="mt-auto pt-10">
          <div className="mb-2 flex items-center justify-between text-xs"><span className="font-semibold text-muted">Supporting documents</span><span className="font-normal text-muted">{files.length ? `${files.length} attached` : 'Optional'}</span></div>
          <div className="border-t border-line pt-3"><button type="button" className="inline-flex items-center gap-2 text-xs font-medium text-sky-800 hover:underline" onClick={() => fileInput.current?.click()}><LuCirclePlus size={14} aria-hidden="true"/>Add attachment or link a related procurement record</button><input ref={fileInput} type="file" multiple className="hidden" onChange={(event) => { const names = Array.from(event.target.files ?? []).map((file) => file.name); setFiles((current) => [...current, ...names]); event.target.value = ''; }}/>{files.length > 0 && <ul className="mt-2 grid gap-1 text-xs text-muted">{files.map((file, index) => <li key={`${file}-${index}`} className="flex items-center gap-2"><LuFileText size={13}/>{file}</li>)}</ul>}</div>
        </div>
      </article>

      <aside className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
        <h2 className="m-0 text-xl font-bold">Workflow & related items</h2>
        <span className={`mt-5 inline-flex rounded-full px-3 py-1.5 text-[10px] font-bold uppercase ${status === 'Validated' || status === 'Reserved' ? 'bg-emerald-50 text-emerald-800' : status === 'Exception' ? 'bg-amber-50 text-amber-900' : 'bg-sky-50 text-sky-800'}`}>{status}</span>
        <dl className="mt-8 grid gap-5 text-xs"><div><dt className="text-[10px] font-semibold uppercase text-muted">Owner</dt><dd className="mb-0 mt-1 text-sm">Finance</dd></div><div><dt className="text-[10px] font-semibold uppercase text-muted">Current step</dt><dd className="mb-0 mt-1 text-sm">{displayRequest.currentLevelName || 'Finance'}</dd></div><div><dt className="text-[10px] font-semibold uppercase text-muted">Reference</dt><dd className="mb-0 mt-1 text-sm">{displayRequest.id || '—'} • {financialYear}</dd></div><div><dt className="text-[10px] font-semibold uppercase text-muted">Budget status</dt><dd className="mb-0 mt-1 text-sm">{balanceAfter == null ? 'Budget unavailable' : sufficient ? 'Sufficient funds available' : 'Insufficient funds'}</dd></div><div><dt className="text-[10px] font-semibold uppercase text-muted">Commitment status</dt><dd className="mb-0 mt-1 text-sm">{isReserved ? `Reserved · ${money.format(selectedReservation?.amount ?? requested ?? 0)}` : 'Not reserved'}</dd></div><div><dt className="text-[10px] font-semibold uppercase text-muted">Next action</dt><dd className="mb-0 mt-1 text-sm">{isReserved ? 'Reservation recorded' : status === 'Validated' ? 'Complete approval to reserve funds' : status === 'Exception' ? 'Resolve budget exception' : 'Finance decision'}</dd></div></dl>
        <div className="mt-8 border-t border-line pt-5"><h3 className="m-0 text-[10px] font-semibold uppercase text-muted">Audit trail</h3><ul className="mb-0 mt-3 grid list-none gap-2 p-0 text-xs text-muted"><li>{displayRequest.id ? `Request submitted by ${displayRequest.requester}` : 'No Finance request selected'}</li><li>{isReserved ? `${money.format(selectedReservation?.amount ?? requested ?? 0)} reserved against ${budgetLine}` : status === 'Validated' ? 'Budget check passed by Finance' : status === 'Exception' ? 'Budget exception identified' : 'Budget check pending finance review'}</li></ul></div>
      </aside>
    </section>

    <section className="rounded-2xl border border-line bg-panel p-5 sm:p-6"><h2 className="m-0 text-base font-bold">Related records</h2><div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{matchesRelated.map((item) => <article key={item.code}><a href="#related-record" onClick={(event) => event.preventDefault()} className="text-sm font-bold text-sky-800 hover:underline">{item.code}</a><p className="mb-2 mt-1 text-xs text-muted">{item.title}</p><span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-semibold text-emerald-800">{item.status}</span></article>)}{!matchesRelated.length && <p className="text-sm text-muted">No related records match “{search}”.</p>}</div></section>

    <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap justify-end gap-3 border-t border-line bg-panel/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6"><button type="button" className="secondary-button min-w-32 justify-center" onClick={() => { setStatus('Saved'); setMessage('Budget availability draft saved locally.'); }}>Save draft</button><button type="button" className="secondary-button min-w-40 justify-center" disabled={requestLoading || savingValidation || !selectedRequest} onClick={() => void validate()}>{savingValidation ? 'Checking…' : 'Check availability'}</button>{queueRole === 'finance' ? <button type="button" className="primary-button min-w-40 justify-center" disabled={requestLoading || savingValidation || !liveValidation?.sufficient || status !== 'Reserved'} onClick={() => void approveValidatedRequest()}>{savingValidation ? 'Saving…' : 'Approve request'}</button> : <button type="button" className="primary-button min-w-40 justify-center" disabled={requestLoading || !usingSampleRequests || !sufficient || status !== 'Validated' || isReserved} onClick={approveAndReserve} title={!usingSampleRequests ? 'Live approval and reservation are handled by the approval workflow.' : isReserved ? 'Funds are already reserved for this request.' : status !== 'Validated' ? 'Check availability before continuing.' : !sufficient ? 'Available funds are insufficient.' : undefined}>{isReserved ? 'Funds reserved' : 'Continue'}</button>}</div>
  </DashboardPageLayout>;
}
