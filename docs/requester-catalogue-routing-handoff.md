# Catalogue workflow integration

The existing five-step requester form now uses the versioned backend catalogue
workflow. One cart can contain goods and services across categories. New requests
send `routing_mode: catalogue`; existing legacy drafts retain their workflow.

The lookup `GET /api/requisition-lookups/requester/?workflow=catalogue` returns
permitted school/shop/section choices independently of reviewer departments. Each
use-dependent line has dedicated intended-use and classification inputs, persisted
as `purpose` and `requested_classification`. Fixed classifications remain
server-controlled. Specifications remain in `notes`.

The requester previews readiness before submission. The backend validates again
and reserves funds atomically. The details screen shows real classification groups,
reviewer claims, decision reasons, higher stages and approved fulfilment references.
A side drawer corrects only returned-group lines with a revision check. Approved
groups keep their decisions. Parent `COMPLETED` means decisions complete, not goods
delivered.

## Implemented API

Paths below are relative to `/api/requisitions/`.

| Endpoint | Purpose |
| --- | --- |
| Existing create, patch, submit and `my/` equivalents | Draft persistence and explicit versioned routing |
| `GET {id}/routing-preview/` and `my/{id}/routing-preview/` | Side-effect-free readiness, resolved routing, estimates and higher stages |
| `GET catalogue-workflow/` | Paginated, authorised workflow queue |
| `POST catalogue-review-tasks/{id}/claim/` | Atomic category claim across the request's active classification groups |
| `POST catalogue-review-tasks/{id}/decision/` | Eligible claimant's decision |
| `POST catalogue-approval-groups/{id}/decision/` | Assigned school/shop approver decision after review |
| `POST catalogue-approval-groups/{id}/correct/` | Owner-only returned-group correction |
| `POST catalogue-escalations/{id}/decision/` | Higher approval and configured quorum |
| `GET/POST organisation-budgets/` | Assigned budget holder reads/enters school/shop budgets and optional estimating prices |
| `PATCH organisation-budgets/{id}/` | Propose an amendment; existing approved funds stay effective |
| `POST organisation-budgets/{id}/approve/` | Independent Finance approval |

Decisions contain `action` (approve/return/reject), `revision`, and `reason`
(required for return/reject). Corrections contain `revision` and the complete
`items` list for that returned group. Existing IDs must belong to that group.
Stale state returns HTTP 409. Moving returned lines into another classification is
not supported; use a separate request for that change.

Request reads include `catalogue_workflow`: groups, review tasks, higher approvals,
and decisions. Stable IDs, line IDs, status, revision, claimant name/ID, and
server-derived action flags are provided. Permission comes from current Auth grants
and PMS assignments, never client metadata.

## Work for reviewer/approver screen owners

Their decision screens have **not** been rewritten. Consume the workflow queue and
action flags; call the task/group/escalation APIs above. Catalogue parents must not
use legacy whole-request decision endpoints. Show who claimed a category, reload
after transitions and handle 409 by refreshing. Use the shared drawer and UI.

Budget-holder and Finance screens must consume organisation-budget APIs to enter
and approve the new budgets. Existing cost-centre budget screens still serve legacy
data and do not populate these new budgets automatically.

## Rollout requirements

- Apply backend migrations before deploying the new requester lookup.
- Publish item classifications and map reviewer categories to active shared
  departments. Assign eligible reviewer staff and school academic/non-academic
  approvers or shop services approvers.
- Assign requester school/shop memberships independently of reviewer departments.
- Enter and approve actual school/shop budgets for the current financial year.
  Requesters do not enter estimating prices; provide them through the budget API
  where a line has no existing estimate.
- Existing requests remain legacy. Historic scoped commitments/payments reduce the
  new pool too. Unscoped historic commitments block activation until reconciled.
- Approved groups create linked fulfilment requests for existing procurement,
  orders, contracts and payments. Only approved lines proceed and their approved
  value cannot be exceeded.
- Non-catalogue requests remain on the legacy path. Catalogue mode requires
  configured catalogue items.
- No substitute approver is automatically chosen for self-approval or missing setup.

This change does not create real budgets, invent Auth roles or deploy to Render.
Local uploaded data is not distributed through Git.
