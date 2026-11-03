# Single-source procurement API contract

The frontend expects the backend to expose the following contract for the Sourcing & RFQs screen.

## Save a draft

`POST /api/requisitions/{id}/procurement-method/` as `multipart/form-data` with:

- `procurement_rule`: active procurement rule ID matching the requisition's configured value band and the `single_source` or `direct` method.
- `proposed_supplier`
- `estimated_procurement_amount`
- `single_source_reason_category`
- `single_source_justification`
- `single_source_evidence`: optional while saving a draft; PDF, JPG, or PNG up to 10 MB.

This action saves a draft sourcing decision against an already approved requisition. It must not submit the requisition for approval.

## Submit for approval

`POST /api/requisitions/{id}/procurement-method/submit/` with no body.

For `single_source` and `direct`, the backend should require a proposed supplier, a positive estimated amount, a reason category, at least 50 non-whitespace justification characters, and supporting evidence. It should mark the sourcing decision `PENDING_APPROVAL`, put the requisition into the existing approval queue, notify the configured approver, and record the action in the audit trail. The direct route must not create an open tender or RFQ event.

The approval level should use the active method and value-band approval configuration when available, with the normal configured first approval level as a safe fallback. Approval/rejection should update the sourcing decision status alongside the requisition status.

## Requisition response fields

The normal requisition detail and review responses should include `procurement_rule`, `procurement_rule_name`, `procurement_method`, `procurement_method_display`, `sourcing_status`, `proposed_supplier`, `estimated_procurement_amount`, `single_source_reason_category`, `single_source_justification`, `single_source_evidence_name`, and `single_source_evidence_url`.
