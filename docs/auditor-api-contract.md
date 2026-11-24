# Internal Auditor API contract

The Internal Auditor workspace (`src/pages/auditor/`) calls the routes below through
`src/api/audit/auditor.ts`. Types live in `src/api/audit/auditorTypes.ts` and
`auditorWorkTypes.ts`. Status: **WAITING FOR BACKEND**. Until a route exists, the screen shows
"Audit access to … is not available yet" (404) or "Your account does not have audit access …" (403).
It never substitutes sample data.

## Role and permission

- Group names that open the workspace: `Internal Auditor`, `Auditor`, `Internal Audit` (any case,
  `-` or `_`). Read-only roles are checked last, so an account that also holds an operational
  role keeps that role's workspace.
- Proposed permission: `IsInternalAuditor` (authenticated, active, member of an auditor group).
- **Read-only for procurement data.** No route below may create, change, approve or delete a
  requisition, RFQ, quotation, contract, purchase order, receipt, invoice, payment or supplier.
  The only writes are the auditor's own work: compliance review results, exceptions, findings and
  generated reports. Each of those writes should itself be recorded in the audit log.
- Scope: all schools, unless the organisation limits an auditor to particular schools.

Paths are relative to `/api/`. Money is a decimal string in UGX (`"500000.00"`). Dates are
`YYYY-MM-DD` Kampala business dates; timestamps are ISO 8601. Lists are paginated as
`{ count, next, previous, results }` and accept `page` and `page_size`.

A record reference used everywhere:

```json
{ "type": "requisition", "id": 1048, "reference": "REQ-1048", "title": "Medical supplies" }
```

`type` is one of `requisition`, `rfq`, `quotation`, `contract`, `purchase_order`,
`goods_receipt`, `invoice`, `payment`.

## Overview — `GET audit/overview/?date_from&date_to`

```json
{
  "period": { "date_from": "2026-07-01", "date_to": "2026-11-24" },
  "totals": {
    "records": 1684,
    "approvals_completed": 912,
    "approvals_within_target_percent": 96,
    "committed_spend": "2840000000.00",
    "purchase_orders": 486,
    "open_exceptions": 14,
    "high_risk_exceptions": 5
  },
  "activity": [{ "month": "Nov", "requisitions": 258, "purchase_orders": 193, "payments": 164 }],
  "financial_position": {
    "approved_budget": "…",
    "committed": "…",
    "invoiced": "…",
    "paid": "…",
    "paid_above_receipts": "790000.00",
    "orders_paid_above_receipts": 2
  },
  "exceptions_by_type": [
    { "type": "missing_quotation", "label": "Fewer than three quotations", "count": 5 }
  ],
  "audit_plan": [
    {
      "id": 1,
      "area": "Requisition approvals",
      "sample_size": 60,
      "reviewed": 45,
      "status": "in_progress",
      "due_date": "2026-11-30"
    }
  ]
}
```

Any figure the backend cannot compute should be `null`; the screen shows `—`.

## Procurement records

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
  "evidence": { "attached": 9, "required": 10 },
  "open_exceptions": 2,
  "flag_label": null
}
```

The page response also carries `type_counts` (`{ "all": 1684, "requisition": 642, … }` for the
current filters without `type`), `schools` (names for the filter) and `statuses`
(`[{ "value", "label" }]`).

`GET audit/records/{type}/{id}/` returns the summary fields plus:

| Field                                                                           | Content                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `requester`, `created_at`, `supplier`, `purchase_order_reference`, `cycle_days` | Header facts                                                                                                                                                                                                     |
| `lifecycle[]`                                                                   | `{ stage, status: completed/current/upcoming/skipped, date }` from requisition to payment                                                                                                                        |
| `approvals[]`                                                                   | `{ sequence, stage, approver, approver_role, decision, decision_label, decided_at, duration_seconds, comment }`                                                                                                  |
| `approval_checks[]`                                                             | `{ key, label, detail, result: pass/warning/fail }` — configured order, self-approval, approval limits, missing comments                                                                                         |
| `financial`                                                                     | `{ budget_line, budget_available_before, committed, received_value, invoiced, paid, lines[], postings[], payment, alerts[] }`; `lines[]` is the three-way match per item; `null` when no financial records exist |
| `documents[]`                                                                   | `{ id, stage, name, uploaded_by, uploaded_at, required, missing, requirement, content_type, size, version }`; a required document that is absent has `missing: true` and `id: null`                              |
| `linked[]`                                                                      | Record references with a short `label`                                                                                                                                                                           |
| `compliance`                                                                    | `{ checked, total }` or `null`                                                                                                                                                                                   |
| `audit_object`                                                                  | `{ object_type, object_id }` used to filter `audit-logs/` for this record                                                                                                                                        |

`GET audit/documents/{id}/download/` streams the file with its content type, under the same
access rule as the parent record.

## Audit trail — existing `GET audit-logs/`

The screen uses the existing list and detail (`module`, `action`, `object_type`, `object_id`,
`search`, `date_from`, `date_to`, `page`, `page_size`). Needed backend changes:

1. Allow `IsInternalAuditor` on `AuditLogListView` and `AuditLogDetailView`, with every module
   in scope (not only `PROCUREMENT_MODULES`).
2. Optional: add `actor_role` to `AuditLogSerializer`; the screen already shows it when present.

## Financial records

- `GET audit/financial-records/summary/?date_from&date_to` →
  `{ approved_budget, committed, invoiced, paid, budget_lines, purchase_orders, orders_with_variance, invoices, payments }`
- `GET audit/financial-records/orders/?search&school&variances_only&date_from&date_to&page` →
  `{ id, reference, supplier, school, order_value, received_value, invoiced_value, paid_value, variance, match_status, match_label, record }`
- `GET audit/financial-records/invoices/…` → `{ id, reference, supplier, purchase_order_reference, invoice_date, amount, status, status_label, record }`
- `GET audit/financial-records/payments/…` → `{ id, reference, payee, invoice_reference, paid_at, amount, method, authorised_by, record }`
- `GET audit/financial-records/budgets/…` → `{ id, budget_line, school, department, approved, committed, available }`

`variance` is the largest difference between received, invoiced and paid values.

## Compliance reviews

- `GET audit/compliance-reviews/?record_type&record_id` returns the applicable checklist for the
  record, with any saved results:
  `{ id, record, checklist_name, sample: { name, position, size } | null, reviewer, updated_at, requirements[], next_record }`.
  Each requirement: `{ id, group, requirement, policy_reference, evidence: { label, record? }, result: met/not_met/not_applicable/null, note }`.
- `PUT audit/compliance-reviews/` with
  `{ record_type, record_id, results: [{ requirement_id, result, note }] }` saves the auditor's
  results and returns the review. Reject `not_met` without a note (the screen checks this too).

The checklist itself (requirements per record type and value band, with policy references)
must be configured by the organisation; the frontend does not hard-code any policy.

## Exceptions

- `GET audit/exceptions/?search&type&severity&status&source&page` (`status=open` means open and in
  progress) → page of
  `{ id, reference, record, type, type_label, description, severity: low/medium/high, source: rule/auditor, raised_by, raised_at, status, status_label, finding_reference, response_due, responder }`
  plus `summary: { open, under_investigation, awaiting_response, high_risk, records_affected, overdue_responses }`.
- `POST audit/exceptions/` as `multipart/form-data`: `record_type`, `record_id`, `type`,
  `severity`, `description` (20+ characters), `responder_id`, `response_due` (today or later),
  `evidence_document_ids` (JSON array) and any number of `evidence_files` (10 MB each).
  Returns the created exception. It must not change the record. Notify the responder.

System rules (price changed after approval, invoice above order, split purchases, advance
payments, late receipts) should create exceptions with `source: "rule"`.

## Findings

- `GET audit/findings/?search&area&risk&status&page` → page of
  `{ id, reference, title, area, area_label, risk, linked_records, linked_exceptions, responsible, response_due, status, status_label }`
  plus `summary: { total, issued, drafts, high_risk_open }`. Statuses: `draft`, `issued`,
  `responded`, `closed`.
- `GET audit/findings/{id}/` adds
  `{ requirement, condition, cause, effect, recommendation, responsible_id, records[], exceptions[{ id, reference }], evidence[{ id, name, size }], management_response }`.
- `POST audit/findings/` and `PATCH audit/findings/{id}/` as `multipart/form-data`: `title`,
  `area`, `requirement`, `risk`, `condition`, `cause`, `effect`, `recommendation`,
  `responsible_id`, `response_due`, `records` (JSON `[{ type, id }]`), `exception_ids`,
  `kept_evidence_ids` (JSON arrays), `evidence_files`, and `issue` (`true` issues the finding and
  notifies the responsible manager; `false` saves a draft). Only drafts may be edited.
  Issuing requires condition, recommendation, responsible manager and response date.

## Form options — `GET audit/form-options/`

`{ exception_types[{value,label}], finding_areas[{value,label}], requirements[{value,label}], responders[{ id, name, role }], schools[] }`

## Reports

- `GET audit/reports/` → page of `{ id, name, report_type, date_from, date_to, generated_by, generated_at, format: pdf/xlsx/csv, size }`.
- `POST audit/reports/` with `{ report_type, date_from, date_to, schools[], sections[], format }`
  generates and stores a report and returns it. Report types: `summary`, `exceptions`,
  `findings`, `compliance`, `approvals`, `audit_trail`. Sections: `activity`, `financial`,
  `compliance`, `exceptions`, `findings`, `approvals`, `audit_trail`, `documents`.
- `POST audit/reports/preview/` with the same body returns a PDF without storing it.
- `GET audit/reports/{id}/download/` streams the file.
