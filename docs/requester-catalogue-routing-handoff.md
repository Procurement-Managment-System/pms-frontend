# Requester catalogue integration handoff

## Ownership and implemented scope

Frontend requester work lives in CatalogueSelectionPage, CatalogueCart, catalogueCart,
useLookups, useRequisitionForm, CatalogueItemPicker, ItemRow and CreateRequisitionModal.
Existing shared UI and the five-step form remain in use. Backend repositories and
reviewer/approver decision screens are owned by the other developers.

Implemented with the existing API:

- One basket accepts goods and services from different catalogue categories.
- Checkout retains catalogue IDs, line kinds, units, quantities/durations and catalogue
  metadata. It selects `mixed` when both kinds exist.
- Category is a browsing filter. Changing it preserves selected lines and their text.
- Each line displays catalogue categories, classification and reviewer category.
  This is catalogue setup, not confirmation that a request has been routed.
- The item picker loads both kinds as needed across categories. Draft lines hydrate
  their display metadata from catalogue lookups, including when opening directly
  on the final review step.
- Use-dependent items require an explanation in the existing specification field.
  This text already persists as `notes` on catalogue request lines.
- Existing permitted organisation assignments supply school/shop/section selection.

No new writable routing fields are sent to the current API. It does not yet persist
purpose/classification choices or expose group routing. No requested classification
selector or invented routing progress is shown. Existing department validation and
request routing are unchanged until the backend team replaces them together.

## Proposed server contract: agree before integrating

Keep the existing create, patch, submit and owner-scoped request routes. Current
`mixed` requests and each line's `item_type` already exist. Category filters do not
determine routing: resolve every catalogue line from its catalogue ID.

Add explicit line fields:

| Field | Direction | Meaning |
| --- | --- | --- |
| `purpose` | Write/read | Intended use, stored separately from technical specifications. |
| `requested_classification` | Write/read | Classification chosen for a use-dependent line. Fixed-classification items are resolved by the server. |
| `procurement_class` | Read | Server-resolved classification saved for this submission. |
| `reviewer_category` | Read | Server-resolved category saved for this submission. |
| `reviewer_department` | Read | The department owning that category. |
| `routing_issues` | Read | Setup/validation issues with stable line identifiers. |

Return these fields from draft reads and writes, preserving stable line IDs when
editing. The frontend can then expose dedicated purpose/classification inputs,
round-trip them through RequisitionMapper and attach validation errors to each line.
Do not rely on display metadata from session storage for permissions or routing.

Provide a routing preview for a saved draft (proposed route:
`GET /api/requisitions/{id}/routing-preview/`, plus its owner-scoped equivalent).
Return line IDs, resolved category/department/classification, proposed approval
groups, readiness and specific blocking issues. A preview must not reserve funds,
claim tasks or send notifications. Submission must resolve and validate again.

## Backend work required before category-based routing goes live

1. Authorise the destination as a permitted school or shop, optionally with a section.
   Derive the physical campus. Remove the mandatory requester department assumption
   from API validation, lookup responses and budget/routing services together. The
   frontend can then remove its matching department requirement. Clarify budget
   periods and the single school/shop budget with the budget owner.
2. Validate all lines' availability and type, then resolve fixed or use-dependent
   classification, reviewer category, active department and eligible staff. Allow
   incomplete drafts; prevent submission when required routing is missing. Define
   equivalent routing validation for non-catalogue lines.
3. Create category review tasks from department reviewer staff with verified Auth
   grants. Exclude self-review and self-approval. Claims must be atomic and eligibility
   must be rechecked on actions. Return read-only claim information to other reviewers.
4. Group approvals by destination and classification. A group proceeds only after
   its required category reviews finish. Preserve approved groups during corrections;
   changed amounts/content must invalidate the affected decisions and recheck limits.
5. Handle school/shop reservations once under a lock, with releases and adjustments
   for returned/rejected/corrected groups. Retain aggregate request totals and the
   existing escalation policy; splitting groups must not bypass approval thresholds.
6. Update procurement, orders, contracts, notifications and audit trails to act on
   approved eligible lines. Existing goods/services separation can be reused; parent
   request approval alone cannot represent independently progressing groups.

Expose review tasks and approval groups with stable IDs, line IDs, stage statuses,
claimant and allowed actions. Reviewer/approver screen owners consume these APIs;
requester tracking should display their returned state without computing permissions.

## Integration acceptance checks

- One mixed request with goods/services from different categories preserves every
  selected item through filtering, draft save/reopen and submission.
- Purpose/classification values round-trip once the new fields are implemented.
- Missing setup permits a draft and prevents submission with a line-specific message.
- Two reviewers cannot claim the same task; the requester cannot review their own.
- Academic approval can proceed independently of returned non-academic lines, with
  unchanged approved lines protected during corrections and no duplicate reservations.
- Refreshing catalogue setup after submission cannot silently change saved routing.
