# RFQ/RFP publication API contract

The sourcing route form expects these backend capabilities for electronic competitive procurement.

## Suppliers

The form reads active suppliers from the existing endpoint:

`GET /api/suppliers/?status=ACTIVE&page_size=100`

Each supplier needs an `id`, `name`, `email`, and `status`.

## Publish a solicitation

`POST /api/requisitions/{id}/rfqs/` with JSON:

```json
{
  "procurement_rule": 12,
  "solicitation_type": "RFQ",
  "closing_at": "2026-11-20T13:00:00Z",
  "invited_supplier_ids": [4, 9]
}
```

`solicitation_type` is `RFQ` or `RFP`. The backend should verify that the requisition is approved, the selected active RFQ rule matches its configured value band, all invited suppliers are active, and the closing time is in the future. It should create and audit the solicitation, send invitations electronically, and return its `id` and publication status.

## Receive supplier quotes electronically

The supplier portal needs an authenticated response endpoint, for example:

`POST /api/rfqs/{id}/responses/`

It should accept a quote/proposal and supporting documents only from invited suppliers, reject submissions after `closing_at`, and keep responses private until the solicitation closes. The backend should expose response status and closing time to procurement staff.
