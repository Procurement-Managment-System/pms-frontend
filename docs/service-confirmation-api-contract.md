# Fulfilment progress and service confirmation API contract

> Earlier proposed fulfilment contract; check current requisition detail serializers, contract milestones and delivery endpoints. This file is not evidence of a deployed service-confirmation behavior.

After a requisition is approved, the requester's request details page shows **Fulfilment progress**: where its goods (purchase order) and services (contract) stand. When the supplier marks a contract milestone as done, the requester opens **Confirm service delivery** and says whether it was delivered. This follows `contract-from-requisition-api-contract.md` and `goods-and-services-request-api-contract.md`.

This change is frontend only. Until the backend sends the fields below, the progress card shows “Procurement is preparing the purchase order / contract”, and confirmation is not offered.

## Requisition detail fields

`GET /api/requisitions/{id}/` (and the requester's `my/` detail) should add:

```json
"purchase_order": {
  "id": 9, "reference": "PO-2026-00412", "supplier_name": "LabEquip East Africa",
  "total": "12980000.00", "currency": "UGX", "status": "ISSUED", "status_display": "Issued"
},
"contract": {
  "id": 34, "reference": "CT-2026-00034", "status": "APPROVED", "status_display": "Approved",
  "supplier_name": "Kampala Facility Works Ltd", "value": "18400000.00", "currency": "UGX",
  "terms": "UNBS standard, test certificate on completion",
  "milestones": [
    {
      "id": 7, "title": "Rewiring complete, test certificate issued", "due_date": "2027-02-05",
      "amount": "11200000.00", "status": "AWAITING_CONFIRMATION", "marked_done_at": "2027-02-03",
      "can_confirm": true,
      "evidence": [
        { "id": 1, "title": "Electrical test certificate", "description": "Both labs tested",
          "file_name": "certificate.pdf", "download_url": "/api/contracts/34/evidence/1/download/" }
      ]
    }
  ]
}
```

Either is `null` when it does not exist yet. A goods request has no `contract`, and a services request has no `purchase_order`. A Goods & services request can have both.

Milestone `status` is one of:

- `NOT_STARTED`: the supplier has not marked it done.
- `AWAITING_CONFIRMATION`: the supplier marked it done; the requester must decide.
- `CONFIRMED`: the requester confirmed delivery.
- `RETURNED`: partly delivered and returned to the supplier.
- `REJECTED`: not delivered.

`can_confirm` is true only for the requester (or whoever the backend allows) while the milestone is `AWAITING_CONFIRMATION`. The existing `ServiceEvidence` records can supply `evidence`.

## Confirm a milestone

`POST /api/contracts/{contract_id}/milestones/{milestone_id}/confirmation/`:

```json
{ "decision": "CONFIRMED", "comment": "" }
```

- `decision` is `CONFIRMED`, `RETURNED` or `REJECTED`.
- `comment` is required for `RETURNED` and `REJECTED` (the frontend already enforces this).
- Return the updated milestone. The frontend then reloads the requisition.
- Errors as `{ "detail": "message" }`; the screen shows the message.

The frontend tells the requester that confirming lets the milestone's invoice be paid. Rejecting notifies procurement. The backend should do both, and record each decision in the contract's events.

## Requisition items

On a Goods & services requisition, each line in the items table shows its type and what fulfils it (“Goods · PO-2026-00412” or “Service · CT-2026-00034”), from `item_type`, `purchase_order.reference` and `contract.reference`.
