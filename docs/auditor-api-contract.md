# Internal Auditor API contract

The Internal Auditor workspace (`src/pages/auditor/`) calls the routes below through
`src/api/audit/auditor.ts` and the shared reports client `src/api/reports/reports.ts`. Types live in
`src/api/audit/auditorTypes.ts` and `auditorWorkTypes.ts`.

Until a route exists, the screen shows "Audit access to … is not available yet" (404) or "Your
account does not have audit access …" (403). It never substitutes sample data.

## Status (rechecked 26 December 2026 against backend dev 1bdeb58)

| Screen                                | Route                                         | Status                                      |
| ------------------------------------- | --------------------------------------------- | ------------------------------------------- |
| Overview                              | `GET audit/overview/`                         | Implemented; date filters exist; verify optional aggregate fields  |
| Audit trail                           | `GET audit-logs/`, `GET audit-logs/{id}/`     | **Live** for the Auditor group, all modules |
| Audit reports                         | `reports/types/`, `reports/`, `reports/{id}/` | **Live** (shared reports module)            |
| Procurement records and record detail | `audit/records/…`, `audit/documents/…`        | Registered in backend; verify hosted journey                         |
| Financial records                     | `audit/financial-records/…`                   | Registered in backend; verify hosted journey                         |
| Exceptions                            | `audit/exceptions/`                           | Registered and consumed; verify persistence and role scope             |
| Findings                              | `audit/findings/`                             | Registered and consumed; verify persistence and role scope             |
| Exception and finding forms           | `audit/form-options/`                         | Registered in backend; verify hosted journey                         |

Out of scope (removed from the frontend, nothing to build): compliance checklists and saved
compliance results, audit plan and sampling, ledger postings, and a response workflow on
exceptions.

## Role and permission

- Current backend `core/permissions.py` matches `AUDITOR_ROLE_PATTERN = ^(auditor|internal auditor)$` case-insensitively. The backend permission and current Auth grants are authoritative; frontend role labels alone do not grant access.
- Permission: the existing `CanAccessAudit` (authenticated, active, internal, member of the
  Auditor group or an administrator).
- **Read-only for procurement data.** No route may create, change, approve or delete a
  requisition, RFQ, quotation, contract, purchase order, receipt, invoice, payment or supplier
  (`AuditorReadOnly` already blocks this on the domain routes). The only writes are the auditor's
  own exceptions, findings and generated reports, and each of those is recorded in the audit log.

Paths are relative to `/api/`. Money is a decimal string (`"500000.00"`). Dates are `YYYY-MM-DD`
Kampala business dates; timestamps are ISO 8601. Lists are paginated as
`{ count, next, previous, results }` and accept `page` and `page_size`.

A record reference used everywhere:

```json
{ "type": "requisition", "id": 1048, "reference": "REQ-1048", "title": "Medical supplies" }
```

`type` is one of `requisition`, `rfq`, `quotation`, `contract`, `purchase_order`,
`goods_receipt`, `invoice`, `payment`.

## Overview — `GET audit/overview/` (live)

The screen reads the response exactly as `AuditorOverviewView` returns it today:
`procurement_activity.counts` (`total_requisitions`, `by_status`, `purchase_orders`,
`deliveries`, `contracts`), `approvals.counts` (`pending_requisitions`, `approved_requisitions`,
`returned_requisitions`, `rejected_requisitions`, `active_delegations`), `financial_records`
(`counts.by_payment_status`, `counts.payments_recorded`, `counts.budget_exception_requested`,
`counts.budget_exception_authorized`, `recent_payments[]`), `exceptions` (`counts` and `items[]`
with the `is_emergency`, `budget_exception_requested`, `budget_exception_authorized` and
`is_legal_hold` flags), `audit_items` (`counts.total`, `counts.by_module`, `recent[]`) and
`generated_at`.

Requested additions (optional; each panel appears as soon as its field is sent):

1. Accept `date_from` and `date_to` and limit every count to that period. Until then the page says
   "All dates" and offers no period filter.
2. `activity`: monthly counts for a chart,
   `[{ "month": "Nov", "requisitions": 258, "purchase_orders": 193, "payments": 164 }]`.
3. `financial_position`: `{ approved_budget, committed, invoiced, paid }` money totals.

## Audit trail — `GET audit-logs/` (live)

The screen uses the list and detail with `module`, `action`, `object_type`, `object_id`,
`search`, `date_from`, `date_to`, `page` and `page_size`. Auditors already see every module.
Optional: add `actor_role` to `AuditLogSerializer`; the screen shows it when present.

## Reports — shared reports module (live)

- `GET reports/types/` lists the report types. Auditors are offered every type except department
  reports (`audience: "department_head"`), which belong to Department Heads.
- `POST reports/` with `{ report_type, date_from, date_to }` generates a report. Auditors are
  allowed to generate every type today.
- `GET reports/?page` lists generated reports; auditors see all of them.
- `GET reports/{id}/` returns the rows, which the screen exports as PDF, Excel or CSV.

Optional later: report types for auditor exceptions and findings once those tables exist.

## Procurement records (waiting)

`GET audit/records/?type&search&school&status&date_from&date_to&flagged&page&page_size`

`type=rfq` includes the RFQ's quotations. `search` matches reference, title, supplier and
requester. `flagged=true` returns only records with open exceptions. Each result is a record
reference plus:

```json
{
  "school": "GreenHill Academy",
  "department": "Health",
  "value": "500000.00",
  "last_activity_at": "2026-11-23T09:00:00Z",
  "status": "PAID",
  "status_label": "Paid",
  "documents_attached": 9,
  "open_exceptions": 2,
  "flag_label": null
}
```

The page response also carries `type_counts` (`{ "all": 1684, "requisition": 642, … }` for the
current filters without `type`), `schools` (names for the filter) and `statuses`
(`[{ "value", "label" }]`).

`GET audit/records/{type}/{id}/` returns the summary fields plus:

| Field                                                                           | Content                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `requester`, `created_at`, `supplier`, `purchase_order_reference`, `cycle_days` | Header facts                                                                                                                                                                                                                       |
| `lifecycle[]`                                                                   | `{ stage, status: completed/current/upcoming/skipped, date }` from requisition to payment                                                                                                                                          |
| `approvals[]`                                                                   | `{ sequence, stage, approver, approver_role, decision, decision_label, decided_at, duration_seconds, comment }`                                                                                                                    |
| `checks[]`                                                                      | Automatic checks against requirements: `{ key, group, label, detail, result: pass/warning/fail }`. Groups: `Approvals` (configured order, no self-approval, within limits, comment recorded), `Quotations`, `Documents`, `Amounts` |
| `financial`                                                                     | `{ budget_line, budget_available_before, committed, received_value, invoiced, paid, lines[], payment, alerts[] }`; `lines[]` is the three-way match per item; `null` when no financial records exist                               |
| `documents[]`                                                                   | `{ id, stage, name, uploaded_by, uploaded_at, content_type, size, version }`. Optional `required`, `missing`, `requirement` when the backend knows a document is required; a missing one has `id: null`                            |
| `linked[]`                                                                      | Record references with a short `label`                                                                                                                                                                                             |
| `audit_object`                                                                  | `{ object_type, object_id }` used to filter `audit-logs/` for this record                                                                                                                                                          |

The checks use data the backend already holds (approval actions and levels, quotations,
attachments, goods receipts, invoices and payments); no configured policy list is needed.

`GET audit/documents/{id}/download/` streams the file with its content type, under the same
access rule as the parent record. It covers requisition, quotation, contract and supplier
documents.

## Financial records (waiting)

- `GET audit/financial-records/summary/?date_from&date_to` →
  `{ approved_budget, committed, invoiced, paid, budget_lines, purchase_orders, orders_with_variance, invoices, payments }`
- `GET audit/financial-records/orders/?search&school&variances_only&date_from&date_to&page` →
  `{ id, reference, supplier, school, order_value, received_value, invoiced_value, paid_value, variance, match_status, match_label, record }`
- `GET audit/financial-records/invoices/…` → `{ id, reference, supplier, purchase_order_reference, invoice_date, amount, status, status_label, record }`
- `GET audit/financial-records/payments/…` → `{ id, reference, payee, invoice_reference, paid_at, amount, method, authorised_by, record }`
- `GET audit/financial-records/budgets/…` → `{ id, budget_line, school, department, approved, committed, available }`

`variance` is the largest difference between received, invoiced and paid values.

## Exceptions (waiting, new table)

An exception is a transaction an auditor flagged. Follow-up with management happens on findings.

- `GET audit/exceptions/?search&type&severity&status&page` (`status` is `open` or `closed`) →
  page of
  `{ id, reference, record, type, type_label, description, severity: low/medium/high, raised_by, raised_at, status: open/closed, status_label, finding_reference }`
  plus `summary: { open, high_risk, records_affected, in_findings }`.
- `POST audit/exceptions/` as `multipart/form-data`: `record_type`, `record_id`, `type`,
  `severity`, `description` (20+ characters), `evidence_document_ids` (JSON array) and any number
  of `evidence_files` (10 MB each). Returns the created exception. It must not change the record.
- An exception is `closed` when the finding it is linked to is closed; `finding_reference` shows
  the link while it is open.

## Findings (waiting, new table)

- `GET audit/findings/?search&area&risk&status&page` → page of
  `{ id, reference, title, area, area_label, risk, linked_records, linked_exceptions, responsible, response_due, status, status_label }`
  plus `summary: { total, issued, drafts, high_risk_open }`. Statuses: `draft`, `issued`,
  `closed`.
- `GET audit/findings/{id}/` adds
  `{ requirement, condition, cause, effect, recommendation, responsible_id, records[], exceptions[{ id, reference }], evidence[{ id, name, size }], management_response }`.
  `requirement` is free text: the rule or policy that should have been followed.
- `POST audit/findings/` and `PATCH audit/findings/{id}/` as `multipart/form-data`: `title`,
  `area`, `requirement`, `risk`, `condition`, `cause`, `effect`, `recommendation`,
  `responsible_id`, `response_due`, `records` (JSON `[{ type, id }]`), `exception_ids`,
  `kept_evidence_ids` (JSON arrays), `evidence_files`, and `issue` (`true` issues the finding and
  notifies the responsible manager; `false` saves a draft). Only drafts may be edited. Issuing
  requires condition, recommendation, responsible manager and response date.

## Form options (waiting) — `GET audit/form-options/`

`{ exception_types[{value,label}], finding_areas[{value,label}], responders[{ id, name, role }], schools[] }`
