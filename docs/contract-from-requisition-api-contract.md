# Contract from requisition API contract

> Historical procurement contract. Backend `contracts/urls.py` registers contract generation and scoped contract resources. Recheck legacy and catalogue fulfilment paths against the actual implementation and permissions; do not infer a single purchase-order/contract path from an earlier UI proposal.

Services get a contract the way goods get a purchase order. The procurement officer's **Contracts** page lists approved requisitions whose services are ready for a contract. **Create Contract** prepares one from a requisition's service lines. A Goods & services (`mixed`) requisition sends its goods lines to a purchase order and its service lines to a contract; see `goods-and-services-request-api-contract.md`.

The frontend uses the backend endpoints below as they exist today. Nothing here needs a new endpoint; the open points are at the end.

## Which requisitions are ready

The frontend reads `GET /api/requisitions/?status=APPROVED`. A requisition is ready when:

- `request_type` is `services`, or `mixed` with at least one line whose `item_type` is `services`;
- `contract_award` is set. The backend sets it only for an approved, unarchived services or mixed requisition with an approved sourcing decision and no contract yet:

```json
"contract_award": { "award_id": 12, "winning_quote_id": 51, "supplier_id": 9 }
```

For a single-source requisition it is `{ "supplier_id": 9 }`.

## Creating the contract

`POST /api/contracts/generate/{requisition_id}/`, sent as `multipart/form-data`, permission `CanAccessProcurement`:

| Field | Sent from |
| --- | --- |
| `title` | Contract title (prefilled with the requisition title) |
| `description` | `Service location: …` from the Service location field |
| `start_date`, `end_date` | Contract period |
| `obligations` | Contract terms |
| `file` | Signed contract document (PDF/Word, ≤ 10 MB); stored as the original agreement |

The backend sets the supplier, the contract value (from the awarded line prices, the winning quote or the single-source estimates) and kind `SERVICES`, links the requisition and award, and creates the contract as `DRAFT`. The form shows the service line prices read-only and an estimated total; it does not send prices.

## Milestones

After the contract is created, the frontend adds each milestone with `POST /api/contracts/{id}/milestones/`:

```json
{ "title": "Rewiring complete", "due_date": "2027-02-05", "amount": "3000000.00", "obligation": "<contract terms>" }
```

The due date must fall inside the contract period. A milestone the backend refuses does not undo the contract: the page shows a warning naming the milestone and the reason, so it can be added from the contract workspace.

## Contracts tab

`GET /api/contracts/`, keeping the contracts with a `requisition`. "In review" counts `DRAFT`, `PENDING` and `RETURNED`.

## After creation

The contract officer reviews the draft, submits it (`SUBMIT` needs a document, already attached) and it is approved through `/api/contracts/{id}/actions/` as for any contract.

## Open points for the backend

- **Permissions.** Listing contracts and adding milestones use `ContractAccess` (contract officer, CFO, staff). Procurement officers pass locally only because `PMS_OPEN_ACCESS=True`. In production they get "Contract management access is required" on the Contracts tab and on each milestone. Either let `CanAccessProcurement` list requisition contracts and add milestones to a `DRAFT` contract they generated, or accept milestones in the generate request.
- **Service location** has no field of its own and is stored in `description`.
- **Requisition summary.** Requisitions do not return their contract (`contract: { id, reference, status, status_display }`); the requester's Fulfilment progress needs it, see `service-confirmation-api-contract.md`.
