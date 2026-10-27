import { useCallback, useEffect, useState } from 'react';
import { request, ApiError } from '../../api/client.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { formatUGX } from '../../config/requisitions/formConfig.ts';
import {
  requestStatusDisplay,
} from '../../utils/departmentHeadRequisition.ts';
import { DepartmentHeadRolePreview } from '../../components/department-head/DepartmentHeadRolePreview.tsx';
import '../../styles/department-head/createPurchaseRequest.css';

function code(id: number) {
  return `REQ-${String(id).padStart(4, '0')}`;
}
function display(value: string | number | null | undefined) {
  return value === null || value === undefined || value === '' ? 'Not provided' : String(value);
}
function purchaseRequestsHref() {
  const url = new URL(window.location.href);
  url.pathname = '/department-head/purchase-requests';
  url.searchParams.delete('view');
  url.searchParams.delete('request');
  url.searchParams.delete('budgetMetric');
  return `${url.pathname}${url.search}${url.hash}`;
}

export function DepartmentHeadRequestDetailsPage({
  id,
  dark,
  onBack,
}: {
  id: number;
  dark: boolean;
  onBack: () => void;
}) {
  const [record, setRecord] = useState<RequisitionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);
  const load = useCallback(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void request<RequisitionRecord>(`/api/requisitions/${id}/`, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setRecord(result);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setRecord(null);
        const apiError = cause instanceof ApiError ? cause : null;
        setError({
          status: apiError?.status,
          message: cause instanceof Error ? cause.message : 'Request could not be loaded.',
        });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);
  useEffect(() => {
    return load();
  }, [id, load]);

  const hasItemPrices = Boolean(record?.items.length) && record!.items.every((item) => item.unit_price != null);
  const total = hasItemPrices
    ? record!.items.reduce((sum, item) => sum + Number(item.unit_price) * item.quantity, 0)
    : null;
  const status = record ? requestStatusDisplay(record) : null;
  const errorMessage =
    error?.status === 403
      ? "You don't have permission to view this request"
      : error?.status === 404
        ? 'Request not found'
        : error?.status === 401
          ? 'Your session has expired. Please sign in again.'
          : error?.message || 'Request could not be loaded.';

  return (
    <div
      className={`purchase-screen department-head-screen ${dark ? 'theme-dark dark' : 'theme-light'}`}
    >
      <main className="purchase-main department-head-requests department-head-request-detail">
        <div className="department-head-detail-role-preview">
          <DepartmentHeadRolePreview />
        </div>
        <p className="department-head-breadcrumb">
          <a
            href={purchaseRequestsHref()}
            onClick={(event) => {
              event.preventDefault();
              onBack();
            }}
          >
            Purchase Requests
          </a>{' '}
          / {code(id)}
        </p>
        {loading ? (
          <section className="department-head-records" role="status">
            <div className="department-head-empty">
              <strong>Loading request details…</strong>
            </div>
          </section>
        ) : error ? (
          <section className="department-head-records" role="alert">
            <div className="department-head-empty">
              <strong>{errorMessage}</strong>
              {error.status !== 403 && error.status !== 404 && (
                <button
                  className="purchase-button purchase-button-outline"
                  type="button"
                  onClick={load}
                >
                  Retry
                </button>
              )}
            </div>
          </section>
        ) : (
          record && (
            <>
              <div className="purchase-heading">
                <div>
                  <h1>{record.title || code(record.id)}</h1>
                  <p>{code(record.id)}</p>
                </div>
                <b className={`department-head-status status-${status?.color}`}>{status?.label}</b>
              </div>
              <section className="department-head-guidance">
                <article>
                  <h2>Request information</h2>
                  <dl>
                    <div>
                      <dt>Reference number</dt>
                      <dd>{code(record.id)}</dd>
                    </div>
                    <div>
                      <dt>Requester</dt>
                      <dd>{display(record.requester_name)}</dd>
                    </div>
                    <div>
                      <dt>Department</dt>
                      <dd>{display(record.department_name)}</dd>
                    </div>
                    <div>
                      <dt>Campus</dt>
                      <dd>{display(record.campus)}</dd>
                    </div>
                    <div>
                      <dt>Cost centre</dt>
                      <dd>{display(record.cost_centre)}</dd>
                    </div>
                    <div>
                      <dt>Category</dt>
                      <dd>{display(record.category || record.request_type_display)}</dd>
                    </div>
                    <div>
                      <dt>Required date</dt>
                      <dd>{display(record.required_date)}</dd>
                    </div>
                    <div>
                      <dt>Emergency</dt>
                      <dd>{record.is_emergency ? 'Yes' : 'No'}</dd>
                    </div>
                    <div>
                      <dt>Approval stage</dt>
                      <dd>{display(record.current_level_name)}</dd>
                    </div>
                    <div className="department-head-detail-wide">
                      <dt>Justification</dt>
                      <dd>{display(record.justification)}</dd>
                    </div>
                    {record.is_emergency && (
                      <div className="department-head-detail-wide">
                        <dt>Emergency justification</dt>
                        <dd>{display(record.emergency_justification)}</dd>
                      </div>
                    )}
                  </dl>
                </article>
              </section>
              <section className="department-head-records department-head-detail-items">
                <h2>Items</h2>
                <div className="department-head-record-header">
                  <span>Name</span>
                  <span>Quantity</span>
                  <span>Unit</span>
                  <span>Unit price</span>
                  <span>Line total</span>
                </div>
                {record.items.map((item) => (
                  <div className="department-head-record-row" key={item.id}>
                    <span>{item.custom_name || item.catalogue_item_name || 'Item'}</span>
                    <span>{item.quantity}</span>
                    <span>{display(item.unit)}</span>
                    <span>{item.unit_price == null ? 'Not provided' : formatUGX(Number(item.unit_price))}</span>
                    <span>{item.unit_price == null ? 'Not provided' : formatUGX(Number(item.unit_price) * item.quantity)}</span>
                  </div>
                ))}
                <p className="department-head-detail-total">
                  <strong>Estimated total</strong>
                  <strong>{total === null ? 'Not provided' : formatUGX(total)}</strong>
                </p>
              </section>
              <section className="department-head-guidance" role="status">
                <article><h2>Budget impact</h2><p>Budget allocation and request line prices are not available from the connected data.</p></article>
              </section>
              <section className="department-head-guidance">
                <article>
                  <h2>Supporting documents</h2>
                  <p>Supporting document data is not available.</p>
                </article>
              </section>
            </>
          )
        )}
      </main>
    </div>
  );
}
