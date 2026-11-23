import {
  CatalogueBrowser,
  type CatalogueBrowserItem,
} from '../components/procurement/CatalogueBrowser.tsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LuShoppingCart, LuTrash2 } from 'react-icons/lu';
import {
  requisitionsApi,
  type RequisitionDraft,
  type RequisitionRecord,
} from '../api/requisitions/requisitions.ts';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import { request } from '../api/client.ts';
import { catalogueCategories } from '../utils/catalogueCategories.ts';
import { useCatalogueCart } from '../components/procurement/CatalogueCart.tsx';
import '../styles/procurement/catalogueSelection.css';
import { SearchableSelect } from '../design-system/ui/index.ts';

interface CatalogueApiItem {
  categories?: string[];
  id: number;
  name: string;
  description: string;
  category: string;
  type: 'goods' | 'services';
  is_active: boolean;
  code?: string;
  unit?: string;
  usage?: 'Low' | 'High';
  request_count?: number;
  requested_quantity?: number;
}

interface Campus {
  id: number;
  name: string;
  is_active: boolean;
}

interface Department {
  id: number;
  name: string;
  campus: string;
  is_active: boolean;
}

interface CostCentre {
  id: number;
  name: string;
  code: string;
  department_id: number;
  is_active: boolean;
}

interface DemandResponse {
  total_requests: number;
  goods_requests: number;
  service_requests: number;
  monthly_trend: { month: string; requests: number }[];
  item_demand: { catalogue_item_id: number; request_count: number }[];
}

type CatalogueItem = CatalogueBrowserItem;

interface SelectedItem extends Omit<CatalogueItem, 'id'> {
  id: string;
  catalogueItemId: number | null;
  draftItemId: number;
  quantity: number;
  requisitionId: number;
  departmentId: number;
  departmentName: string;
}

type SortOption = 'Most requested first' | 'Name A-Z' | 'Name Z-A';

interface CatalogueSelectionPageProps {
  canDelete?: boolean;
  onOtherRequest: () => void;
  onEditDraft: (draftId: number) => void;
}

const PAGE_SIZE = 24;
const PIE_COLORS = ['#817dff', '#d5a526'];

function initialDateRange() {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth() - 4, 1);
  const toInputValue = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return { from: toInputValue(start), to: toInputValue(today) };
}

function monthLabel(month: string) {
  const date = new Date(`${month}-01T00:00:00`);
  return Number.isNaN(date.getTime())
    ? month
    : date.toLocaleDateString(undefined, { month: 'short' });
}

export function CatalogueSelectionPage({
  canDelete = false,
  onOtherRequest,
  onEditDraft,
}: CatalogueSelectionPageProps) {
  const catalogue = useApiCollection<CatalogueApiItem>('/api/catalogue/items/?for_request=true', true, false, { pageSize: 500, progressive: true });
  const campuses = useApiCollection<Campus>('/api/requisition-lookups/schools/');
  const departments = useApiCollection<Department>('/api/requisition-lookups/departments/');
  const costCentres = useApiCollection<CostCentre>('/api/requisition-lookups/cost-centers/');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All categories');
  const categoryApi = useApiCollection<{ id: string; name: string; status: string }>('/api/frontend/categories/?for_request=true', canDelete, false, { pageSize: 500, progressive: true });
  const [type, setType] = useState('Goods & services');
  const [campus, setCampus] = useState('');
  const [department, setDepartment] = useState('');
  const [dateRange, setDateRange] = useState(initialDateRange);
  const [maxDate] = useState(() => initialDateRange().to);
  const [sort, setSort] = useState<SortOption>('Most requested first');
  const [page, setPage] = useState(1);
  const [drafts, setDrafts] = useState<RequisitionDraft[]>([]);
  const [draftsLoading, setDraftsLoading] = useState(true);
  const [draftsError, setDraftsError] = useState('');
  const [draftRevision, setDraftRevision] = useState(0);
  const [savingItemKey, setSavingItemKey] = useState('');
  const {basket, setBasket, setOpen: openCart} = useCatalogueCart();
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [pendingDepartment, setPendingDepartment] = useState('');
  const [pendingCampus, setPendingCampus] = useState('');
  const [pendingCostCentre, setPendingCostCentre] = useState('');
  const [pendingTitle, setPendingTitle] = useState('');
  const [pendingCategory, setPendingCategory] = useState('');
  const [pendingJustification, setPendingJustification] = useState('');
  const [quantityInputs, setQuantityInputs] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [demandState, setDemandState] = useState<{
    data?: RequisitionRecord[];
    error?: string;
  } | null>(null);
  const [demandRevision, setDemandRevision] = useState(0);
  const requestPanelRef = useRef<HTMLElement>(null);
  const demandLoading = demandState === null;
  const demandError = demandState?.error ?? '';

  const approvedItems = useMemo<CatalogueItem[]>(
    () =>
      catalogue.records
        .filter((item) => item.is_active)
        .map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          category: item.category,
          categories: catalogueCategories(item),
          type: item.type === 'services' ? 'Service' : 'Goods',
          code: item.code ?? '',
          unit: item.unit ?? '',
          usage: item.usage,
          requestCount: item.request_count,
          requestedQuantity: item.requested_quantity,
        })),
    [catalogue.records],
  );
  const categories = useMemo(
    () => [...new Set(approvedItems.flatMap(catalogueCategories))].sort(),
    [approvedItems],
  );
  const activeCampuses = campuses.records.filter((entry) => entry.is_active);
  const activeDepartments = departments.records.filter(
    (entry) => entry.is_active && (!campus || entry.campus === campus),
  );
  const requestDepartments = departments.records.filter((entry) => entry.is_active);
  const draftDepartments = requestDepartments.filter(
    (entry) => !pendingCampus || entry.campus === pendingCampus,
  );
  const draftCostCentres = costCentres.records.filter(
    (entry) => entry.is_active && entry.department_id === Number(pendingDepartment),
  );
  const demand = useMemo<DemandResponse | null>(() => {
    if (!demandState?.data) return null;
    const campusByDepartment = new Map(
      departments.records.map((entry) => [entry.id, entry.campus]),
    );
    const filteredRequests = demandState.data.filter((entry) => {
      if (entry.status === 'DRAFT' || !entry.submitted_at || entry.department === null)
        return false;
      const submitted = new Date(entry.submitted_at);
      if (Number.isNaN(submitted.getTime())) return false;
      const submittedDate = `${submitted.getFullYear()}-${String(submitted.getMonth() + 1).padStart(2, '0')}-${String(submitted.getDate()).padStart(2, '0')}`;
      return (
        submittedDate >= dateRange.from &&
        submittedDate <= dateRange.to &&
        (!campus ||
          (entry.department != null &&
            campusByDepartment.get(entry.department) === campus &&
            (!department || entry.department === Number(department))))
      );
    });
    const itemCounts = new Map<number, number>();
    const monthlyCounts = new Map<string, number>();
    filteredRequests.forEach((entry) => {
      const submitted = new Date(entry.submitted_at as string);
      const month = `${submitted.getFullYear()}-${String(submitted.getMonth() + 1).padStart(2, '0')}`;
      monthlyCounts.set(month, (monthlyCounts.get(month) ?? 0) + 1);
      const itemIds = new Set(
        entry.items
          .map((item) => item.catalogue_item)
          .filter((itemId): itemId is number => itemId !== null),
      );
      itemIds.forEach((itemId) => itemCounts.set(itemId, (itemCounts.get(itemId) ?? 0) + 1));
    });
    return {
      total_requests: filteredRequests.length,
      goods_requests: filteredRequests.filter((entry) => entry.request_type === 'goods').length,
      service_requests: filteredRequests.filter((entry) => entry.request_type === 'services')
        .length,
      monthly_trend: [...monthlyCounts.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([month, requests]) => ({ month, requests })),
      item_demand: [...itemCounts.entries()].map(([catalogue_item_id, request_count]) => ({
        catalogue_item_id,
        request_count,
      })),
    };
  }, [campus, dateRange.from, dateRange.to, department, departments.records, demandState]);
  const selected: SelectedItem[] = drafts.flatMap((draft) => {
    const departmentId = draft.department;
    if (departmentId == null || !draft.request_type) return [];
    return draft.items
      .filter((draftItem) => draftItem.catalogue_item !== null)
      .map((draftItem) => {
        const catalogueItem = approvedItems.find((item) => item.id === draftItem.catalogue_item);
        return {
          id: String(draftItem.catalogue_item),
          catalogueItemId: draftItem.catalogue_item,
          draftItemId: draftItem.id,
          name: catalogueItem?.name ?? draftItem.catalogue_item_name,
          description: catalogueItem?.description ?? draftItem.notes ?? '',
          category: catalogueItem?.category ?? '',
          type: draft.request_type === 'services' ? 'Service' : 'Goods',
          code: catalogueItem?.code ?? '',
          unit: catalogueItem?.unit ?? '',
          quantity: draftItem.quantity,
          requisitionId: draft.id,
          departmentId,
          departmentName: draft.department_name ?? '',
        };
      });
  });
  const totalSelectedQuantity = selected.reduce((total, item) => total + item.quantity, 0);
  const demandCounts = useMemo(
    () =>
      new Map(demand?.item_demand.map((entry) => [entry.catalogue_item_id, entry.request_count])),
    [demand],
  );
  const filteredItems = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return approvedItems
      .filter((item) => {
        const matchesSearch =
          !term ||
          `${item.name} ${item.code} ${item.description} ${catalogueCategories(item).join(' ')}`
            .toLocaleLowerCase()
            .includes(term);
        const matchesCategory =
          category === 'All categories' || catalogueCategories(item).includes(category);
        const matchesType = type === 'Goods & services' || item.type === type;
        return matchesSearch && matchesCategory && matchesType;
      })
      .sort((left, right) => {
        if (sort === 'Name A-Z') return left.name.localeCompare(right.name);
        if (sort === 'Name Z-A') return right.name.localeCompare(left.name);
        return (
          (demandCounts.get(right.id) ?? 0) - (demandCounts.get(left.id) ?? 0) ||
          left.name.localeCompare(right.name)
        );
      });
  }, [approvedItems, category, demandCounts, query, sort, type]);
  const pageItems = filteredItems.slice(0, page * PAGE_SIZE);
  const mostRequested = useMemo(
    () =>
      approvedItems
        .map((item) => ({ name: item.name, requests: demandCounts.get(item.id) ?? 0 }))
        .filter((item) => item.requests > 0)
        .sort(
          (left, right) => right.requests - left.requests || left.name.localeCompare(right.name),
        )
        .slice(0, 4),
    [approvedItems, demandCounts],
  );
  const maximumDemand = Math.max(1, ...mostRequested.map((item) => item.requests));
  const demandByType = [
    { name: 'Goods', value: demand?.goods_requests ?? 0 },
    { name: 'Services', value: demand?.service_requests ?? 0 },
  ];
  const totalByType = demandByType.reduce((total, entry) => total + entry.value, 0);
  const donutCircumference = 2 * Math.PI * 40;
  const goodsArc = totalByType ? (demandByType[0].value / totalByType) * donutCircumference : 0;
  const monthlyTrend = demand?.monthly_trend ?? [];
  const maximumMonthlyRequests = Math.max(1, ...monthlyTrend.map((entry) => entry.requests));
  const trendPoints = monthlyTrend.map((entry, index) => ({
    ...entry,
    x: monthlyTrend.length > 1 ? 32 + (index * 268) / (monthlyTrend.length - 1) : 166,
    y: 98 - (entry.requests / maximumMonthlyRequests) * 65,
  }));

  useEffect(() => {
    const controller = new AbortController();
    requisitionsApi
      .list(controller.signal)
      .then((data) => setDemandState({ data }))
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setDemandState({
            error: reason instanceof Error ? reason.message : 'Unable to load catalogue demand.',
          });
      });
    return () => controller.abort();
  }, [demandRevision]);

  useEffect(() => {
    const controller = new AbortController();
    requisitionsApi
      .listDrafts(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setDrafts(data.filter((entry) => entry.status === 'DRAFT'));
          setDraftsError('');
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setDraftsError(reason instanceof Error ? reason.message : 'Unable to load saved drafts.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setDraftsLoading(false);
      });
    return () => controller.abort();
  }, [draftRevision]);

  function selectItem(item: CatalogueItem) {
    const basketType = basket[0]?.item.type;
    if (basketType && basketType !== item.type) {
      setNotice(
        'Goods and services need separate requisitions. Save this requisition before adding an item of the other type.',
      );
      return;
    }
    setBasket((current) => {
      const existing = current.find((entry) => entry.item.id === item.id);
      return existing
        ? current.map((entry) =>
            entry.item.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry,
          )
        : [...current, { item, quantity: 1 }];
    });
    setNotice(`${item.name} added to the requisition. Save it as a draft when you're ready.`);
  }

  async function saveRequisitionDraft() {
    const departmentId = Number(pendingDepartment);
    if (
      !basket.length ||
      !Number.isInteger(departmentId) ||
      !requestDepartments.some((entry) => entry.id === departmentId) ||
      !pendingCampus ||
      !pendingCostCentre ||
      !pendingTitle.trim() ||
      !pendingCategory ||
      !pendingJustification.trim()
    ) {
      setSaveError(
        'Complete the title, campus, department, cost centre, category, and business need before saving.',
      );
      return;
    }
    const requestType = basket[0].item.type === 'Service' ? 'services' : 'goods';
    setSavingItemKey('saving-requisition');
    setSaveError('');
    setNotice('Saving requisition draft…');
    try {
      const saved = await requisitionsApi.createDraft({
        title: pendingTitle.trim(),
        campus: pendingCampus,
        department: departmentId,
        cost_centre: pendingCostCentre,
        category: pendingCategory,
        justification: pendingJustification.trim(),
        request_type: requestType,
        is_non_catalogue: false,
        items: basket.map(({ item, quantity }) => ({
          catalogue_item: item.id,
          quantity,
          notes: '',
        })),
      });
      setDrafts((current) => [saved, ...current.filter((draft) => draft.id !== saved.id)]);
      setBasket([]);
      setShowSaveDialog(false);
      setPendingDepartment('');
      setPendingCampus('');
      setPendingCostCentre('');
      setPendingTitle('');
      setPendingCategory('');
      setPendingJustification('');
      setNotice(
        `Requisition saved as a draft for ${saved.department_name}. You can continue editing it from My Drafts when you're ready.`,
      );
      setDemandRevision((revision) => revision + 1);
    } catch (reason) {
      setSaveError(
        reason instanceof Error ? reason.message : 'Unable to save this requisition draft.',
      );
    } finally {
      setSavingItemKey('');
    }
  }

  async function updateQuantity(item: SelectedItem, quantity: number) {
    if (!Number.isInteger(quantity) || quantity < 1) return;
    const draft = drafts.find((entry) => entry.id === item.requisitionId);
    if (!draft || savingItemKey) return;
    setSavingItemKey(`${item.id}:${item.departmentId}`);
    setNotice('Saving draft quantity…');
    setDraftsError('');
    try {
      const updated = await requisitionsApi.updateItems(
        draft,
        draft.items.map((entry) => ({
          catalogue_item: entry.catalogue_item,
          custom_name: entry.custom_name ?? '',
          quantity: entry.id === item.draftItemId ? quantity : entry.quantity,
          notes: entry.notes ?? '',
        })),
      );
      setDrafts((current) => current.map((entry) => (entry.id === updated.id ? updated : entry)));
      setQuantityInputs((current) => {
        const next = { ...current };
        delete next[`${item.requisitionId}:${item.draftItemId}`];
        return next;
      });
      setNotice('Draft quantity saved.');
    } catch (reason) {
      setDraftsError(
        reason instanceof Error ? reason.message : 'Unable to update the draft quantity.',
      );
    } finally {
      setSavingItemKey('');
    }
  }

  async function removeItem(item: SelectedItem) {
    const draft = drafts.find((entry) => entry.id === item.requisitionId);
    if (!draft || savingItemKey) return;
    setSavingItemKey(`${item.id}:${item.departmentId}`);
    setNotice(`Removing ${item.name} from the draft…`);
    setDraftsError('');
    try {
      if (draft.items.length === 1) {
        await requisitionsApi.deleteDraft(draft.id);
        setDrafts((current) => current.filter((entry) => entry.id !== draft.id));
      } else {
        const updated = await requisitionsApi.updateItems(
          draft,
          draft.items
            .filter((entry) => entry.id !== item.draftItemId)
            .map((entry) => ({
              catalogue_item: entry.catalogue_item,
              custom_name: entry.custom_name ?? '',
              quantity: entry.quantity,
              notes: entry.notes ?? '',
            })),
        );
        setDrafts((current) => current.map((entry) => (entry.id === updated.id ? updated : entry)));
      }
      setNotice(`${item.name} removed from the saved draft.`);
    } catch (reason) {
      setDraftsError(
        reason instanceof Error ? reason.message : 'Unable to remove this item from the draft.',
      );
    } finally {
      setSavingItemKey('');
    }
  }

  function reviewRequest() { openCart(true); }

  return (
    <section className="catalogue-selection-page" aria-labelledby="catalogue-heading">
      <header className="catalogue-selection-heading">
        <div>
          <h1 id="catalogue-heading">Item Categorization</h1>
          <p>Explore catalogue demand and discover what your school requests most.</p>
        </div>
        <div className="catalogue-selection-actions">
          <button type="button" className="catalogue-other-button" onClick={onOtherRequest}>
            Other
          </button>
          <button
            type="button"
            className="catalogue-create-request"
            disabled={totalSelectedQuantity === 0}
            onClick={reviewRequest}
          >
            <LuShoppingCart size={16} aria-hidden="true" />
            Requisition ({totalSelectedQuantity})
          </button>
        </div>
      </header>

      <div className="catalogue-dashboard-filters">
        <label>
          <span>School / campus</span>
          <SearchableSelect
            value={campus}
            onChange={(event) => {
              setCampus(event.target.value);
              setDepartment('');
            }}
          >
            <option value="">All campuses</option>
            {activeCampuses.map((entry) => (
              <option key={entry.id} value={entry.name}>
                {entry.name}
              </option>
            ))}
          </SearchableSelect>
        </label>
        <label>
          <span>Department</span>
          <SearchableSelect value={department} onChange={(event) => setDepartment(event.target.value)}>
            <option value="">All departments</option>
            {activeDepartments.map((entry) => (
              <option key={entry.id} value={String(entry.id)}>
                {entry.name}
              </option>
            ))}
          </SearchableSelect>
        </label>
        <label>
          <span>Date from</span>
          <input
            type="date"
            value={dateRange.from}
            max={dateRange.to}
            onChange={(event) =>
              setDateRange((current) => ({ ...current, from: event.target.value }))
            }
          />
        </label>
        <label>
          <span>Date to</span>
          <input
            type="date"
            value={dateRange.to}
            min={dateRange.from}
            max={maxDate}
            onChange={(event) =>
              setDateRange((current) => ({ ...current, to: event.target.value }))
            }
          />
        </label>
      </div>

      {(campuses.error || departments.error) && (
        <div className="catalogue-feedback catalogue-feedback-error" role="alert">
          Campus or department filters could not be loaded. {campuses.error || departments.error}
          <button
            type="button"
            className="text-button"
            onClick={() => {
              campuses.reload();
              departments.reload();
            }}
          >
            Try again
          </button>
        </div>
      )}

      <section className="catalogue-analytics" aria-label="Catalogue demand analytics">
        <article className="catalogue-analytics-card catalogue-most-requested">
          <div className="catalogue-analytics-heading">
            <div>
              <h2>Most requested</h2>
              <p>Requests containing each item</p>
            </div>
          </div>
          {demandLoading ? (
            <p role="status">Loading demand insights…</p>
          ) : demandError ? (
            <p className="catalogue-inline-error" role="alert">
              Demand insights unavailable. {demandError}
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setDemandState(null);
                  setDemandRevision((revision) => revision + 1);
                }}
              >
                Try again
              </button>
            </p>
          ) : mostRequested.length ? (
            <ul className="catalogue-demand-bars">
              {mostRequested.map((item) => (
                <li key={item.name}>
                  <span title={item.name}>{item.name}</span>
                  <span className="catalogue-demand-track">
                    <i style={{ width: `${(item.requests / maximumDemand) * 100}%` }} />
                  </span>
                  <strong>{item.requests}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="catalogue-analytics-empty">No item demand in this date range.</p>
          )}
        </article>

        <article className="catalogue-analytics-card catalogue-type-demand">
          <div className="catalogue-analytics-heading">
            <div>
              <h2>Goods &amp; services demand</h2>
              <p>Share of {demand?.total_requests ?? 0} {demand?.total_requests === 1 ? 'request' : 'requests'}</p>
            </div>
          </div>
          {demandLoading ? (
            <p role="status">Loading demand insights…</p>
          ) : demandError ? (
            <p className="catalogue-inline-error" role="alert">
              Demand insights unavailable.
            </p>
          ) : (
            <div className="catalogue-donut-layout">
              <div className="catalogue-donut">
                <svg
                  viewBox="0 0 100 100"
                  role="img"
                  aria-label={`Goods: ${demandByType[0].value}; services: ${demandByType[1].value}`}
                >
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="var(--table)"
                    strokeWidth="11"
                  />
                  {totalByType > 0 && (
                    <>
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        fill="none"
                        stroke={PIE_COLORS[0]}
                        strokeWidth="11"
                        strokeDasharray={`${goodsArc} ${donutCircumference - goodsArc}`}
                        transform="rotate(-90 50 50)"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        fill="none"
                        stroke={PIE_COLORS[1]}
                        strokeWidth="11"
                        strokeDasharray={`${donutCircumference - goodsArc} ${goodsArc}`}
                        strokeDashoffset={-goodsArc}
                        transform="rotate(-90 50 50)"
                      />
                    </>
                  )}
                </svg>
                <div className="catalogue-donut-total">
                  <strong>{demand?.total_requests ?? 0}</strong>
                  <span>{demand?.total_requests === 1 ? 'request' : 'requests'}</span>
                </div>
              </div>
              <ul className="catalogue-type-legend">
                {demandByType.map((entry, index) => (
                  <li key={entry.name}>
                    <i style={{ backgroundColor: PIE_COLORS[index] }} />
                    <span>{entry.name}</span>
                    <strong>
                      {totalByType ? Math.round((entry.value / totalByType) * 100) : 0}%
                    </strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>

        <article className="catalogue-analytics-card catalogue-request-trend">
          <div className="catalogue-analytics-heading">
            <div>
              <h2>Request trend</h2>
              <p>Catalogue demand by month</p>
            </div>
          </div>
          {demandLoading ? (
            <p role="status">Loading demand insights…</p>
          ) : demandError ? (
            <p className="catalogue-inline-error" role="alert">
              Demand insights unavailable.
            </p>
          ) : trendPoints.length ? (
            <svg
              className="catalogue-trend-chart"
              viewBox="0 0 320 130"
              role="img"
              aria-label="Monthly catalogue request trend"
            >
              <line x1="24" y1="99" x2="300" y2="99" className="catalogue-trend-axis" />
              <line x1="24" y1="60" x2="300" y2="60" className="catalogue-trend-grid" />
              <line x1="24" y1="22" x2="300" y2="22" className="catalogue-trend-grid" />
              <polyline
                points={trendPoints.map((point) => `${point.x},${point.y}`).join(' ')}
                className="catalogue-trend-line"
              />
              {trendPoints.map((point) => (
                <g key={point.month}>
                  <title>{`${monthLabel(point.month)}: ${point.requests} requests`}</title>
                  <circle cx={point.x} cy={point.y} r="3" className="catalogue-trend-dot" />
                  <text x={point.x} y="120" textAnchor="middle" className="catalogue-trend-label">
                    {monthLabel(point.month)}
                  </text>
                </g>
              ))}
            </svg>
          ) : (
            <p className="catalogue-analytics-empty">No request trend in this date range.</p>
          )}
        </article>
      </section>

      <CatalogueBrowser
        allItems={approvedItems}
        items={pageItems}
        total={filteredItems.length}
        category={category}
        query={query}
        type={type}
        sort={sort}
        quantities={new Map(basket.map((entry) => [entry.item.id, entry.quantity]))}
        demand={demandCounts}
        loading={catalogue.loading}
        error={catalogue.error || categoryApi.error}
        busy={Boolean(savingItemKey) || departments.loading || catalogue.busy || categoryApi.busy}
        selectedCount={totalSelectedQuantity}
        onCategory={(value) => {
          setCategory(value);
          setPage(1);
        }}
        onQuery={(value) => {
          setQuery(value);
          setPage(1);
        }}
        onType={(value) => {
          setType(value);
          setPage(1);
        }}
        onSort={(value) => {
          setSort(value as SortOption);
          setPage(1);
        }}
        onRequest={selectItem}
        onReview={() => openCart(true)}
        onRemove={(item) => setBasket((current) => current.filter((entry) => entry.item.id !== item.id))}
        onMore={() => setPage((current) => current + 1)}
        onRetry={catalogue.reload}
        onDeleteCategory={canDelete ? async (name) => {
          const entry = categoryApi.records.find((entry) => entry.name === name && entry.status === 'Active');
          if (!entry || categoryApi.busy) return;
          if (!window.confirm(`Delete "${name}"? Items only in this category will be removed. Shared items stay in their other categories. Past requests will be kept.`)) return;
          const deleted = await categoryApi.run(async () => {
            await request(`/api/frontend/categories/${encodeURIComponent(entry.id)}/`, { method: 'DELETE' });
            return true;
          });
          if (!deleted) return;
          const removedIds = new Set(approvedItems.filter((item) => catalogueCategories(item).includes(name) && catalogueCategories(item).length === 1).map((item) => item.id));
          setBasket((current) => current.filter((entry) => !removedIds.has(entry.item.id)));
          setCategory('All categories');
          setPage(1);
          setNotice(`Category "${name}" deleted. Shared items remain in their other categories.`);
          for (const path of ['/api/catalogue/items/', '/api/frontend/catalogue/', '/api/frontend/categories/']) {
            window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path } }));
          }
        } : undefined}
        onDelete={
          canDelete
            ? async (item) => {
                if (
                  !window.confirm(
                    `Delete "${item.name}" from the catalogue? Existing requests will be kept.`,
                  )
                )
                  return;
                if (await catalogue.remove(item.id)) {
                  setBasket((current) => current.filter((entry) => entry.item.id !== item.id));
                  setNotice(`${item.name} was deleted from the catalogue.`);
                }
              }
            : undefined
        }
      />

      <section
        className="catalogue-request-card"
        aria-labelledby="catalogue-request-heading"
        ref={requestPanelRef}
      >
        <div className="catalogue-results-heading">
          <div>
            <h2 id="catalogue-request-heading">Current requisition</h2>
            <p>Add items, then save your request as a draft.</p>
          </div>
          <div className="flex items-center gap-3">
            <strong>{totalSelectedQuantity}</strong>
            <button
              type="button"
              className="catalogue-dialog-primary"
              disabled={!basket.length || Boolean(savingItemKey)}
              onClick={() => {
                const selectedDepartment = requestDepartments.find(
                  (entry) => String(entry.id) === department,
                );
                const firstItem = basket[0]?.item;
                setPendingCampus(campus || selectedDepartment?.campus || '');
                setPendingDepartment(department || '');
                setPendingCostCentre('');
                setPendingTitle(
                  firstItem ? `${firstItem.name} requisition` : 'Catalogue requisition',
                );
                setPendingCategory(
                  category !== 'All categories' ? category : firstItem?.category || '',
                );
                setPendingJustification('');
                setSaveError('');
                setShowSaveDialog(true);
              }}
            >
              Save as draft
            </button>
          </div>
        </div>
        {draftsError && (
          <div className="catalogue-feedback catalogue-feedback-error" role="alert">
            <span>{draftsError}</span>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setDraftsLoading(true);
                setDraftRevision((value) => value + 1);
              }}
            >
              Retry
            </button>
          </div>
        )}
        {basket.length === 0 ? (
          <p className="catalogue-request-empty">
            Choose Request on catalogue items to add them to this requisition.
          </p>
        ) : (
          <ul className="catalogue-request-list">
            {basket.map(({ item, quantity }) => {
              return (
                <li key={item.id}>
                  <div className="catalogue-request-item-name">
                    <strong>{item.name}</strong>
                    <span>
                      {item.type} · {item.category || 'Uncategorised'} · {item.description}
                    </span>
                  </div>
                  <label className="catalogue-quantity-field">
                    <span>Qty</span>
                    <input
                      aria-label={`Quantity for ${item.name}`}
                      type="number"
                      min="1"
                      step="1"
                      value={quantity}
                      disabled={Boolean(savingItemKey)}
                      onChange={(event) =>
                        setBasket((current) =>
                          current.map((entry) =>
                            entry.item.id === item.id
                              ? { ...entry, quantity: Math.max(1, Number(event.target.value) || 1) }
                              : entry,
                          ),
                        )
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="catalogue-remove-button"
                    aria-label={`Remove ${item.name}`}
                    disabled={Boolean(savingItemKey)}
                    onClick={() =>
                      setBasket((current) => current.filter((entry) => entry.item.id !== item.id))
                    }
                  >
                    <LuTrash2 size={16} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {(draftsLoading || selected.length > 0) && (
        <section className="catalogue-request-card" aria-label="Saved requisition drafts">
          <div className="catalogue-results-heading">
            <div>
              <h2>Saved requisition drafts</h2>
              <p>
                Saved to your account and still unsubmitted. Open one to complete and submit it.
              </p>
            </div>
            <button
              type="button"
              className="catalogue-dialog-primary"
              disabled={!drafts.length}
              onClick={() => {
                const draftId = drafts[0]?.id;
                if (draftId) onEditDraft(draftId);
              }}
            >
              Edit latest saved draft
            </button>
          </div>
          {draftsLoading ? (
            <p className="catalogue-request-empty" role="status">
              Loading saved drafts…
            </p>
          ) : (
            <ul className="catalogue-request-list">
              {selected.map((item) => {
                const quantityKey = `${item.requisitionId}:${item.draftItemId}`;
                return (
                  <li key={quantityKey}>
                    <div className="catalogue-request-item-name">
                      <strong>{item.name}</strong>
                      <span>
                        {item.departmentName} · {item.type} · Requisition #{item.requisitionId}
                      </span>
                    </div>
                    <label className="catalogue-quantity-field">
                      <span>Qty</span>
                      <input
                        aria-label={`Saved quantity for ${item.name}`}
                        type="number"
                        min="1"
                        step="1"
                        value={quantityInputs[quantityKey] ?? String(item.quantity)}
                        disabled={Boolean(savingItemKey)}
                        onChange={(event) =>
                          setQuantityInputs((current) => ({
                            ...current,
                            [quantityKey]: event.target.value,
                          }))
                        }
                        onBlur={() => {
                          const input = quantityInputs[quantityKey];
                          if (input === undefined) return;
                          const quantity = Number(input);
                          if (Number.isInteger(quantity) && quantity >= 1) {
                            if (quantity !== item.quantity) void updateQuantity(item, quantity);
                            else
                              setQuantityInputs((current) => {
                                const next = { ...current };
                                delete next[quantityKey];
                                return next;
                              });
                          } else
                            setQuantityInputs((current) => {
                              const next = { ...current };
                              delete next[quantityKey];
                              return next;
                            });
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="catalogue-remove-button"
                      aria-label={`Remove ${item.name} from saved draft`}
                      disabled={Boolean(savingItemKey)}
                      onClick={() => void removeItem(item)}
                    >
                      <LuTrash2 size={16} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      {showSaveDialog && (
        <div
          className="catalogue-department-dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowSaveDialog(false);
          }}
        >
          <section
            className="catalogue-department-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="catalogue-department-dialog-title"
          >
            <h2 id="catalogue-department-dialog-title">Save requisition as draft</h2>
            <p>
              Enter the required request details for the {basket.length} selected item
              {basket.length === 1 ? '' : 's'}. You can finish the remaining details in the
              requisition form.
            </p>
            {!departments.loading && !requestDepartments.length && !departments.error && (
              <div className="catalogue-feedback catalogue-feedback-error" role="alert">
                No active departments are available. Ask an administrator to activate a department.
              </div>
            )}
            {saveError && (
              <div className="catalogue-feedback catalogue-feedback-error" role="alert">
                {saveError}
              </div>
            )}
            {departments.error ? (
              <div className="catalogue-feedback catalogue-feedback-error" role="alert">
                <span>Departments could not be loaded. {departments.error}</span>
                <button type="button" className="text-button" onClick={departments.reload}>
                  Retry
                </button>
              </div>
            ) : (
              <>
                <label>
                  Requisition title
                  <input
                    autoFocus
                    required
                    value={pendingTitle}
                    onChange={(event) => setPendingTitle(event.target.value)}
                    placeholder="e.g. ICT equipment for the new term"
                  />
                </label>
                <label>
                  Campus
                  <SearchableSelect
                    required
                    value={pendingCampus}
                    onChange={(event) => {
                      setPendingCampus(event.target.value);
                      setPendingDepartment('');
                      setPendingCostCentre('');
                    }}
                    disabled={campuses.loading}
                  >
                    <option value="">Select a campus</option>
                    {activeCampuses.map((entry) => (
                      <option key={entry.id} value={entry.name}>
                        {entry.name}
                      </option>
                    ))}
                  </SearchableSelect>
                  {campuses.error && (
                    <small role="alert">
                      Couldn't load campuses: {campuses.error}{' '}
                      <button type="button" className="text-button" onClick={campuses.reload}>
                        Retry
                      </button>
                    </small>
                  )}
                  {!campuses.loading && !campuses.error && !activeCampuses.length && (
                    <small role="alert">No active campuses are available.</small>
                  )}
                </label>
                <label>
                  Department
                  <SearchableSelect
                    required
                    value={pendingDepartment}
                    onChange={(event) => {
                      setPendingDepartment(event.target.value);
                      setPendingCostCentre('');
                    }}
                    disabled={!pendingCampus || departments.loading}
                  >
                    <option value="">
                      {pendingCampus ? 'Select a department' : 'Select a campus first'}
                    </option>
                    {draftDepartments.map((entry) => (
                      <option key={entry.id} value={String(entry.id)}>
                        {entry.name}
                      </option>
                    ))}
                  </SearchableSelect>
                </label>
                <label>
                  Cost centre
                  <SearchableSelect
                    required
                    value={pendingCostCentre}
                    onChange={(event) => setPendingCostCentre(event.target.value)}
                    disabled={!pendingDepartment || costCentres.loading}
                  >
                    <option value="">Select a cost centre</option>
                    {draftCostCentres.map((entry) => (
                      <option key={entry.id} value={entry.code}>
                        {entry.name} ({entry.code})
                      </option>
                    ))}
                  </SearchableSelect>
                  {!costCentres.loading &&
                    pendingDepartment &&
                    !draftCostCentres.length &&
                    !costCentres.error && (
                      <small>No active cost centres are configured for this department.</small>
                    )}
                  {costCentres.error && (
                    <small role="alert">
                      Couldn't load cost centres: {costCentres.error}{' '}
                      <button type="button" className="text-button" onClick={costCentres.reload}>
                        Retry
                      </button>
                    </small>
                  )}
                </label>
                <label>
                  Category
                  <SearchableSelect
                    required
                    value={pendingCategory}
                    onChange={(event) => setPendingCategory(event.target.value)}
                  >
                    <option value="">Select a category</option>
                    {categories.map((entry) => (
                      <option key={entry} value={entry}>
                        {entry}
                      </option>
                    ))}
                  </SearchableSelect>
                </label>
                <label>
                  Business need
                  <textarea
                    required
                    rows={3}
                    value={pendingJustification}
                    onChange={(event) => setPendingJustification(event.target.value)}
                    placeholder="Explain why these items are needed"
                  />
                </label>
              </>
            )}
            <div className="catalogue-department-dialog-actions">
              <button
                type="button"
                className="catalogue-dialog-secondary"
                onClick={() => setShowSaveDialog(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="catalogue-dialog-primary"
                disabled={
                  !pendingTitle.trim() ||
                  !pendingCampus ||
                  !pendingDepartment ||
                  !pendingCostCentre ||
                  !pendingCategory ||
                  !pendingJustification.trim() ||
                  departments.loading ||
                  campuses.loading ||
                  costCentres.loading ||
                  Boolean(savingItemKey)
                }
                onClick={() => void saveRequisitionDraft()}
              >
                {savingItemKey ? 'Saving…' : 'Save requisition draft'}
              </button>
            </div>
          </section>
        </div>
      )}
      <p className="catalogue-selection-notice" role="status" aria-live="polite">
        {notice}
      </p>
    </section>
  );
}
