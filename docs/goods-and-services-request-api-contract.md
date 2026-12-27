# Goods & services request API contract

The backend supports goods, services and mixed requests and persisted per-line item types. This document describes the earlier mixed-request contract; for new catalogue workflows, follow [catalogue workflow integration](requester-catalogue-routing-handoff.md). Catalogue group routing, reviewer claims and higher stages are not equivalent to one approval.

Backend dev 1bdeb58 defines `Requisition.RequestType.MIXED`, stores `RequisitionItem.item_type`, and validates types in `requisitions/serializers.py` and `requisitions/services.py`. The historical examples below are not a request to add fields that already exist. Verify each current payload and fulfilment journey against the selected routing mode.

## Request type

`request_type` includes these values:

| Value      | Display (`request_type_display`) |
| ---------- | -------------------------------- |
| `goods`    | Goods                            |
| `services` | Services                         |
| `mixed`    | Goods & services                 |

`max_length=20` on `Requisition.request_type` already fits `mixed`. If the backend leaves `request_type_display` empty, the frontend shows the label from the table above.

## Per-line type

`POST /api/requisitions/` and `PATCH /api/requisitions/{id}/` (and the `my/` variants) send `item_type` on each item **only when `request_type` is `mixed`**:

```json
{
  "request_type": "mixed",
  "items": [
    { "item_type": "goods", "catalogue_item": 41, "quantity": 30, "unit": "each", "estimated_unit_cost": "85000.00", "custom_name": "", "custom_details": "", "notes": "" },
    { "item_type": "services", "catalogue_item": null, "custom_name": "Electrical rewiring", "custom_details": "Rewire benches 1–6", "quantity": 10, "unit": "days", "estimated_unit_cost": "450000.00", "notes": "Rewire benches 1–6" }
  ]
}
```

- `item_type` is `goods` or `services`. Store it on `RequisitionItem` (for example `item_type = CharField(max_length=20, blank=True)`).
- `quantity` carries the line's amount: the quantity for a goods line, the duration for a service line. `unit` is the unit of measure or the duration unit.
- Return `item_type` on each item in the detail, draft and list responses so that drafts reopen with the right line types. The frontend treats a missing `item_type` on a mixed request as `goods`.
- For `goods` and `services` requests the backend should keep ignoring or clearing `item_type`; every line follows the request type.

## Validation

- When `request_type` is `mixed`, require `item_type` on every line and check a catalogue line's catalogue type against its own `item_type` instead of the request type (today `serializers.py` and `services.py` compare it with the request type).
- Service lines need `custom_details` or `notes` (the scope) and a positive `quantity` (the duration), as on a services request.
- Line errors use the existing `items[index].field` shape. An `item_type` error is shown against the line's item field.

## Workflow routing

`WorkflowRoute.requisition_type` is `goods`, `services` or `any`. A `mixed` request should match a `mixed` route if one is added, and otherwise fall back to `any`. The budget-exceptions queue filters routes by `requisition_type === request_type || 'any'`, so mixed requests see `any` routes until a `mixed` route exists.

## Purchase orders

- An approved `mixed` request with at least one goods line appears in **Prepare purchase order** and counts in the procurement officer's “Ready for purchase order” total, alongside `goods` requests.
- The purchase-order screen shows and prices **only the goods lines** (`item_type` of `goods`). Its `line_prices` therefore cover only goods lines; the backend's order generation (`orders.py`) should accept `mixed` requests and build the order from their goods lines only.
- Quote matching and totals should use the goods lines only.

## Contracts (next step)

Service lines of an approved `mixed` request, and every line of an approved `services` request, should become available for a contract the same way goods become available for a purchase order. The contract screens are planned as a separate change.
