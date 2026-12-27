# RFQ, RFP and procurement: backend handover

> Historical handover proposal from 7 December 2026. Backend `requisitions/urls.py` now registers solicitation publication, documents, quotes, committee and award actions. Reconcile individual remaining needs with current routes and actual test evidence before creating another backend request.

**For:** the backend team. **From:** the frontend, 7 Dec 2026.

The frontend screens for these changes are drawn on the design canvas "RFP and procurement fixes — proposed screens":
- **Proposed screens:** sending an RFP, committee scoring, award, contracts.
- **RFQ document:** the supplier copy of an RFQ.
- **RFP document:** the simpler one-page RFP. The earlier two-page draft is kept for comparison only.
- **Supplier proposal:** Prepare your proposal, in three steps.

The problems were found by running real requests through the local app. Each item below says what is wrong today, what to change, and how to check it is done. The frontend is built against these items. Nothing here has been changed in the backend.

## What the frontend needs, screen by screen

| Frontend screen or feature | Backend items |
|---|---|
| Separate **Prepare RFQ** and **Prepare RFP** | B15, B17 |
| Send an RFP to invited or all suppliers and keep it an RFP | B1, B5 |
| The one-page RFP document (preview, PDF, email) | B15, B13, B14 |
| Supplier **Prepare your proposal**: Part A, Part B, drafts, check and submit | B2, B16 |
| Supplier **My responses** list (quotations and proposals together) | B16 |
| Prices sealed until quality is scored | B3 |
| Committee scores quality only; the system scores price | B3, B4 |
| Award says who evaluated, and services lead to a contract | B6, B7 |
| Contracts queue with real supplier names and methods | B8 |
| RFQ preview, PDF and email showing the same document and dates | B13, B14, B17 |
| Department name, Finance budget match, budget holder queue | B12 |
| Testing invitations and committee links locally | B9 |
| Already built in the frontend, waiting on the backend | see "Other frontend work waiting on the backend" at the end |

## Update: what the frontend already sends (7 Dec, later)

The frontend now has separate **Prepare RFQ** and **Prepare RFP** forms, plus some fixes that lean on the backend. This is what the backend needs to know about them.

1. **RFQ terms are already sent (B17).** `POST /api/requisitions/quotation-files/` now receives `delivery_place`, `price_valid_days` and `payment_terms` with every RFQ. Today the serializer drops them. Store them in `content` and return them.
2. **RFP details are already sent (B15).** The same endpoint receives every B15 field with `kind=RFP`: `work_title`, `location`, `work_window`, `finish_by`, `deliverables`, `submission_items`, `site_visit_at`, `questions_by`, `quality_weight`, `price_weight`, `pass_mark` and `criteria`. Ids in the lists are short strings (`d1`, `a1`, `c1`), and `criterion_id` points at a `criteria` id. The form also sends `items` (the selected group), because the endpoint requires them today. Store the fields and return them.
3. **The frontend has a stopgap until 1 and 2 land.** It also writes the terms and RFP details into `instructions`, so suppliers see them on the PDF and email. Tell the frontend when 1 and 2 are live, and it will stop doing that. Documents saved before then keep the text in their instructions.
4. **Supplier type label (B1).** The supplier screens show `kind_display` when it is returned, and say "Submit proposal" when `kind=RFP`. They only show the RFP wording once an RFP sent to chosen suppliers keeps `kind=RFP`.
5. **Who evaluated (B6).** Until `BidEvaluation.source` exists, the frontend treats an evaluation whose `criteria` is exactly `Evaluation committee` as the committee's. Keep that value when the committee recommends, or tell the frontend when `source` replaces it.
6. **Catalogue ids are text in one place (B12).** `/api/catalogue/items/` returns `id` as a string (`FrontendCatalogueItemSerializer.id` is a `CharField`). Requisition lines return `catalogue_item` as a number. The frontend now compares them as text, but numeric ids everywhere would be safer.
7. **Department head dashboard (B12).** A request opens straight into review only if it is in `pending_approvals`. If that list is shortened, add `can_review` to each row in `requests`, as the requisition review list already does.

## Suggested order

1. **Phase 1, a real RFP:** B1, B15, B2, B16, B3, B4, B5. Without these, an RFP is an RFQ with a different heading.
2. **Phase 2, award to contract:** B6, B7, B8.
3. **Phase 3, documents and email:** B13, B14, B9.
4. **Phase 4, smaller fixes:** B17, B10, B11, B12.
5. **Parked, waiting for a decision:** B18, flexible purchase orders.
6. **From the full walkthrough:** B23 and B24 first (services can't finish without them), then B19, B21, B20, B22, B25.

---

## B1. Keep the RFP type when choosing who receives it

**Today.** `Solicitation.kind` holds both the document type (RFQ, RFP) and how it is sent (open tender, restricted tender, direct). When procurement sends a prepared RFP to chosen suppliers, `kind` becomes `RESTRICTED_TENDER` and the RFP type is lost. Suppliers, filters and reports then see a tender. `RESTRICTED-TENDER-000003` was this case.

**Change.**
- Add `Solicitation.invitation_mode`: `INVITED`, `OPEN` or `DIRECT`.
- Keep `kind` for the method: `RFQ`, `RFP`, `OPEN_TENDER`, `RESTRICTED_TENDER`, `DIRECT`.
- Allow `kind=RFP` with `invitation_mode=INVITED` or `OPEN`.
- Create and publish accept `invitation_mode`. When `prepared_quotation` is set, default `kind` to that document's kind.
- The reference follows `kind`: `RFP-000004`, not `RESTRICTED-TENDER-000004`.
- Migration: set existing rows from today's kind (`RESTRICTED_TENDER` → `INVITED`, `OPEN_TENDER` → `OPEN`, `DIRECT` → `DIRECT`, `RFQ`/`RFP` → `INVITED`).
- Supplier opportunity responses return `kind` and `kind_display` ("Request for proposal").

**Done when** a prepared RFP sent to 3 chosen suppliers is saved with `kind=RFP` and `invitation_mode=INVITED`, and the supplier portal's RFP filter finds it.

## B2. Two-part proposals: technical and price

**Today.** `SupplierQuote` has one `amount` and one `response` text, so a proposal is a quotation with a long note. Price is visible to evaluators while they judge quality.

**Change.** For `kind=RFP` only (RFQs stay as they are):
- On `SupplierQuote`, add `technical_response` as JSON: one entry per item in the RFP's "What to send" list (B15), `{item_id, text}`.
- Add a `part` field (`TECHNICAL` or `FINANCIAL`) to `SupplierQuoteAttachment`, plus an optional `item_id` so a file belongs to one Part A item.
- Add price lines per deliverable for Part B: `{deliverable_id, price}`. `amount` becomes their total.
- `POST /api/suppliers/me/rfqs/{invitation_id}/quote/` accepts both parts. Submitting an RFP response with an unanswered required Part A item, or with no prices, is refused and the error names what is missing.
- Drafts and the "My responses" list are in B16.

**Done when** a supplier can submit a technical part with its files and a price part, and both are stored separately.

## B3. Sealed price until technical scoring is done

**Change.**
- Add `Solicitation.financial_opened_at`, empty by default.
- While it is empty, every staff and committee endpoint leaves out `amount`, line prices and `FINANCIAL` attachments for RFP quotes. That includes the committee member view, the officer comparison view and award drafts.
- New `POST /api/solicitations/{id}/open-financial/`, for procurement only. It is allowed once every committee member has submitted technical scores or recused. It sets the timestamp and writes an audit entry.
- The committee's criteria and weights are set once, before the first link is opened. Today the officer's step 2 and the committee panel each save criteria. Make `PUT committee/criteria` the only writer, and have step 2 read from it.

**Done when** no endpoint returns an RFP price before `open-financial`, and calling it early is refused with 409.

## B4. Price scored by the system, not by each member

**Today.** Committee members type a price score by hand. The officer's own scoring screen calculates it.

**Change.**
- Add `EvaluationCriterion.kind`: `MANUAL` or `PRICE_AUTO`.
- A `PRICE_AUTO` criterion's score is `lowest_amount / amount × 100`, worked out on the server after `open-financial`.
- Members' score endpoints refuse input for `PRICE_AUTO` criteria.
- `_consolidated()` uses the computed value.

**Done when** three members score only technical criteria, and the results show the same price score for every member.

## B5. Link the procurement rule and enforce it on publish

**Today.** RESTRICTED-TENDER-000003 was published with `procurement_rule = null`. `minimum_quotes` is stored but never checked.

**Change.** On create and publish:
- Pick the active rule whose `procurement_method` matches `kind` and whose value band contains the requisition total. Refuse to publish if none matches.
- Refuse to publish if the number of invited suppliers is below `rule.minimum_quotes` (`INVITED` mode).
- Copy `minimum_evaluation_committee_members` to the committee, as `_committee()` already does from the rule.

**Done when** publishing an RFP to 2 suppliers under the "RFP: up to 10M" rule is refused with a clear message.

## B6. Who evaluated the award

**Today.** A committee recommendation creates `BidEvaluation(evaluated_by=request.user)`, so the award screen says "Evaluated by Procurement Officer".

**Change.**
- Add `BidEvaluation.source`: `OFFICER` or `COMMITTEE`.
- Add `member_count`, filled from submitted assignments.
- Return both on award endpoints.

## B7. Services awards lead to a contract, not a purchase order

**Today.** `get_purchase_order_award` returns an award for `SERVICES` requisitions too, so the award screen offers "Create purchase order".

**Change.**
- Return `purchase_order_award` only for goods lines: `GOODS`, or the goods lines of `MIXED`.
- Add `next_document`: `PURCHASE_ORDER`, `CONTRACT` or `BOTH` to the award response.

## B8. Contract queue details

**Today.** `contract_award` returns `supplier_id` only, so the queue shows "Awarded supplier" and "Approved sourcing method".

**Change.**
- Add `supplier_name`, `method` (`RFP`, `RFQ`, `SINGLE_SOURCE`…) and `method_display` to `contract_award`.

---

## B9. Supplier invitations and committee links can't be delivered locally

**Today.** With no email set up, invitations fail with "Outgoing email is not configured". Committee tokens are stored only as hashes, so a lost link cannot be recovered.

**Change (development setup only).**
- Add a mail catcher such as Mailpit to `docker-compose` and point the development email settings at it, so links can be opened from its inbox.
- Do **not** add an endpoint that shows raw committee links.

## B10. Prices for items not in the catalogue

**Today.** An item gets a price only from a matching `BudgetItem` (school, department, catalogue item, date, unit). Requesters cannot enter prices, so a non-catalogue request can never be approved (REQ-0003 is stuck).

**Change.** Pick one:
- (a) Requesters may enter `estimated_unit_cost` for non-catalogue items, and Finance confirms it at review.
- (b) Finance enters the price during its review.

Either way, return a clear error that names the item when no price can be found, instead of a silent zero.

## B11. A damaged budget spreadsheet crashes the server

**Today.** Uploading a corrupt `.xlsx` raises a zlib error and returns 500.

**Change.** Catch `zipfile.BadZipFile`, `zlib.error` and `openpyxl` load errors in the budget import. Return 400 with "This file could not be read as an Excel workbook."

## B12. Smaller fixes and checks

- **Department name:** return `department_name` on the requisition detail. The review screen shows the department id ("1").
- **Finance review budget match:** REQ-0005 was priced from BudgetItem 1, yet Finance's review says "No matching approved item budget". Check that the finance-review payload uses the same matching as `matching_budget_items`, including unit and date.
- **Budget holder queue:** REQ-0003 (still at the department head) appears in the budget holder's list. The review list should return only requests at the caller's current level, or mark earlier ones as "Earlier stage".
- **Contract permissions:** in production, make sure procurement officers have `ContractAccess` to list contracts and add milestones (see `contract-from-requisition-api-contract.md`).

## B13. The supplier email must attach the same RFQ as the system

**Today.** `deliver_invitation` in `requisitions/sourcing.py` attaches `generate_document(solicitation)`. There are two different PDF builders behind that call:
- If the RFQ was sent from a prepared document (`solicitation.prepared_quotation` is set), it uses `quotation_templates.pdf_document`. This is close to what Procurement sees in the system.
- Otherwise it falls back to `sourcing_documents.paragraphs`, a plain-text PDF headed "GreenHill Procurement". It has none of the system's layout, wording or blank price cells.

The email also carries the solicitation reference (for example `RESTRICTED-TENDER-000003`) in the subject and file name, while the document inside carries the prepared document reference (for example `GH/RFQ/2026/0001`). Suppliers see two numbers for one request.

Neither PDF includes the closing date or the opening date, even though both are known at publish time.

**Change.**
1. Retire the `paragraphs()` fallback. Build every supplier RFQ or RFP from one template, whether or not a prepared document exists. Where there is none, build the same content shape from `document_data(solicitation)`.
2. Add the solicitation's dates to the template: date issued (publish date), closing date and time, opening date and time for tenders, and required delivery date.
3. Use one reference throughout. Either show both ("Sourcing RESTRICTED-TENDER-000003 · Document GH/RFQ/2026/0001") or use the prepared reference in the email subject and file name.
4. Mark the PDF "SENT" with the publish date, and freeze it: store the generated bytes when publishing, so a later edit can't change what the supplier received.
5. Put the closing date and the private link in the email body above the free-text instructions.

## B14. Make the PDF, Word and Excel RFQ match the new preview

**Today.** The frontend preview (`src/pages/procurement/QuotationDocumentPreview.tsx`) now uses the design approved on the canvas. It has:
- a navy top bar with a gold edge, the Greenhill Schools crest, the reference and a PREPARED or SENT badge;
- numbered sections: 1 Request details, 2 Key dates, 3 Items & specifications, 4 Instructions, 5 Supplier confirmation.

The backend files (`quotation_templates.pdf_document`, `word_document`, `excel_document`) still use the older banner layout and have no closing date.

**Change.** Rebuild the three files to the same layout, with the same wording.
- Embed the crest. The frontend file is `src/assets/Blue GreenHill logo.png`; copy it into the backend static files.
- Add the "Key dates" section: date issued, closing date, opening date when there is one, required delivery date, and supplier proposed date.
- Keep the existing labels: "Supplier / business name", "Payment terms", "Offer valid until", "Authorised supplier representative", "Signature / stamp", and "Return the completed file to Procurement."
- Don't use underscore lines for the supplier's details. Show a light box reading "Supplier to provide", and "Signed electronically when submitted" for the signature, as the preview does. Suppliers answer online, not by hand.
- Generate the PDF from HTML (for example WeasyPrint) instead of hand-placed coordinates, so the preview and the PDF can share one template.

## B15. RFP details: what the RFP document and Prepare RFP save

**Today.** A prepared document (`QuotationDocument.content`) holds only items, the required delivery date and free-text instructions. Choosing RFP changes only the heading. There is nowhere to save what the one-page RFP shows.

**Change.** When `kind=RFP`, the prepared document stores these fields, and `POST /api/requisitions/quotation-files/` accepts them:
- `work_title`, for example "Science block rewiring".
- `location` and `work_window`, for example "Science block" and "School holiday".
- `finish_by` (date).
- `deliverables`: a list of `{id, name}`. These are both the "What we need" list and the rows of the Part B price form.
- `submission_items`: the Part A list, as `{id, name, required, criterion_id}`. `criterion_id` links an item to the criterion it is scored under, so the supplier screen can show "Method 35 pts".
- `site_visit_at` and `questions_by` (date and time, optional).
- Scoring:
  - `quality_weight` and `price_weight`, which must add up to 100;
  - `pass_mark`, out of 100;
  - quality criteria `{id, name, weight}`, whose weights add up to `quality_weight`.

  These become the committee criteria when the RFP is sent, so they are entered once (see B3).
- An RFP is prepared from approved requests, not from grouped catalogue items. Accept `requisition_ids` instead of `items` when `kind=RFP`.
- The supplier views (`/api/suppliers/me/rfqs/{id}/` and the invitation link) return all of the above, except internal notes.
- Validation: at least one deliverable and one submission item, the weights add up, the pass mark is 1–100, and the dates come in order: site visit, then questions, then closing, then opening.

**Done when** procurement can save an RFP with these fields, and the supplier detail endpoint returns them.

## B16. Supplier proposals: drafts and "My responses"

**Today.** `SupplierQuote` is created on submit. It has no draft state, so a supplier must finish in one sitting. The supplier list endpoint is RFQ-only in its wording and fields.

**Change.**
- Add a `DRAFT` status to `SupplierQuote.Status`.
- `PUT /api/suppliers/me/rfqs/{invitation_id}/quote/draft/` saves a partial response, files included. Allow it until closing, then refuse with 409.
- Submit turns a draft into `SUBMITTED`. Drafts are never visible to staff or the committee, and don't count as responses.
- Return `draft_saved_at` and `missing` (a list of unanswered required items) so the supplier screen can show "Draft saved 10:42" and "1 item left".
- `GET /api/suppliers/me/rfqs/` returns `kind`, `kind_display` and the supplier's own status (`NOT_STARTED`, `DRAFT`, `SUBMITTED`, …), so one "My responses" list can show quotations and proposals together.

**Done when** a supplier can save a half-finished proposal, come back to it, and submit it before closing. Staff see nothing until it is submitted.

## B17. RFQ details: closing date, price validity and payment terms

**Today.** The RFQ preview shows "Set when the RFQ is sent" for the closing date, because the prepared document doesn't hold it. Price validity and payment terms are left for the supplier to invent.

**Change.**
- The prepared RFQ stores `delivery_place`, `price_valid_days` and `payment_terms`, set by procurement.
- Return the closing and opening dates on the prepared document once it is linked to a sourcing record (`sourcing_id`), so the preview and PDF show them without a second call.

**Done when** a sent RFQ's preview, PDF and email all show the same closing date and terms.

## B18 (parked). Purchase orders across requests, or for part of a request

**Decision needed first.** This is waiting for a decision from the product owner. Don't start it yet.

**Today.**
- RFQs work item by item: one RFQ can hold the same category of item from several requests, or only some of one request's items.
- Purchase orders don't. `PurchaseOrder.requisition` is one-to-one, and `generate_purchase_order` always includes every goods item on the request.
- So a request split across two RFQs can be sent and awarded, but its purchase order fails with "The winning quote must cover every item on this request".

**Change, if approved.**
- Allow several purchase orders per request, each with its own lines.
- Build a PO from an award: one per winning supplier, holding the items that supplier won, even across several requests. The budget is still checked per request.
- Request status: "Partly ordered" while items remain, and "Ordered" when every item is on a PO.
- Goods receipt already keys lines by request item, so receiving keeps working.

---

## Found in the full walkthrough (8 Dec)

A goods request (REQ-0006) and a services request (REQ-0007) were run from request to payment with each role. These items are new. B9, B10, B11 and B15 were also hit again.

## B19. Roles and access set-up

**Historical findings on 7 December (not current configuration).**
- Every user had `is_staff`, which counts as admin in many views. It was turned off locally for everyone except the system admin.
- `PMS_OPEN_ACCESS=True` in the local `.env` opens contracts and other areas to every staff user. Testing with it on hides real permission gaps.
- Owning a school (`owned_campuses`) adds "Budget Holder" to the session roles (commit 9f0482b). jemma owned a school, so she was shown the budget holder app instead of procurement.
- A cost centre can be owned by someone who isn't a budget holder (siama owned CC-0001). The budget stage then falls back to the admin, who has no approval screen.
- `/api/requisitions/my/` returned other people's requests for staff users.

**Change.**
- Add role names to the session response only for real group membership. If school ownership must imply a role, give it a separate field (`owns_school: true`).
- Only allow a budget holder to own a cost centre, or route the fallback to Finance instead of the admin.
- `/api/requisitions/my/` returns only `requested_by=request.user`, whatever the staff flag.
- Run the walkthrough with `PMS_OPEN_ACCESS=False` before release.

## B20. Department heads over two schools can't raise requests

**Today.** When a department serves two schools, its head sees "confirm your school assignment" and the requester lookup returns no choices. Budget Holder, Finance, Procurement, CFO and Admin users have no department, so they can't raise requests either, although the menu offers "New request".

**Change.** Let the request form ask for the school when the user's department serves more than one. Either give non-department roles a department, or hide "New request" from them (tell the frontend which).

## B21. Paid status is measured against the estimate

**Today.** REQ-0006 was awarded and paid at UGX 5,800,000 against an estimate of 6,000,000. REQ-0007 was paid 1,900,000 against 2,000,000. Both show `PARTIALLY_PAID` with the difference outstanding.

**Change.** Measure payment against the purchase order total (goods) and the contract value (services). Release the unused estimate back to the budget.

**Done when** both requests show `PAID`.

## B22. RFQ lines use the catalogue description, not the requester's specification

**Today.** On REQ-0006 the requester wrote a specification, but the RFQ, the supplier's view and the PO line show the catalogue description ("intel 365").

**Change.** Carry the request line's specification into the RFQ line, falling back to the catalogue description only when it is empty.

## B23. Service delivery: supplier and requester steps are missing

The frontend already sends these calls (`docs/service-confirmation-api-contract.md`). The services run could not use them:
- **Supplier.** `ContractAccess` refuses every supplier, so a supplier can't see its contract or mark a milestone done. Its Contracts / Awards page says "Contracts are not available yet", and its awards show "Solicitation 5" with no value.
- **Requester.** `POST /api/contracts/{id}/milestones/{id}/confirmation/` doesn't exist.
- **Request detail.** The requisition response has no `contract` summary, so the requester's fulfilment card stays on "Procurement is preparing the contract" after the contract is approved.
- **Award list for suppliers.** Return the solicitation title and award amount.

**Change.** Build the endpoints in that contract note. Give suppliers read access to their own contracts, plus a "mark done with evidence" action. Add `contract` to the requisition detail.

**Done when** REQ-0007 could be run without the Contracts Officer recording the supplier's evidence.

## B24. Contract separation of duties

**Today.** `no_self_review` on contract approval only checks the contract's creator. The Contracts Officer who sends a contract for approval can approve it a second later (samantha did both on CT-2026-00002).

**Change.** Also block the user who submitted it (`SUBMITTED` event actor). If only one contracts officer exists, route approval to the CFO.

## B25. Smaller items from the walkthrough

- **Service requests never finish.** REQ-0007 stays `APPROVED` after its contract is closed and paid. Goods requests move to `DELIVERED`. Add a completed status for services (contract closed) and for goods (paid).
- **Budget impact doesn't add up.** On the budget holder's review of REQ-0007: Allocated 22,000,000, Committed 6,200,000, Available 10,000,000. Return the formula's parts so the screen can show how "available" is reached, or fix the figure.
- **CFO budget oversight** shows "Budget used 0%" while 10.15M is committed.
- **Finance review budget match (B12) still fails** after approval: REQ-0007 was priced from BudgetItem 1, yet the review says "No matching approved item budget".
- **RFP criteria are not passed on (B15).** The RFP's quality weight, pass mark and criteria are not given to the evaluation, so procurement has to type them again, and the pass mark isn't enforced.
- **PO dispatch needs email** while RFQ publishing doesn't. With B9's mail catcher both would work locally. Also check the CFO has an email before a PO is sent for signature.
- **Finance needs to read service contracts.** Record invoice now lets Finance (and the CFO) pick an approved service contract from `GET /api/contracts/`. `ContractAccess` only lets contract officers, the CFO and staff read that list, so with `PMS_OPEN_ACCESS=False` Finance gets 403 and sees "Service contracts could not be loaded". Give Finance read access to approved and closed `SERVICES` contracts, or add a finance lookup that returns `id`, `reference`, `supplier_name`, `value`, `kind` and `status`.
- **Solicitation dates.** A check constraint requires `closing_at` after `published_at`, which is right. Return that as a readable 400 error, not a database error.

---

## Other frontend work waiting on the backend

These frontend features are already built and are described in their own contract notes:
- **Contracts from requisitions and milestones:** `docs/contract-from-requisition-api-contract.md`.
- **Requester fulfilment progress and service confirmation:** `docs/service-confirmation-api-contract.md`.
- **Goods & services requests:** `docs/goods-and-services-request-api-contract.md`.

### Test data from the walkthrough (local only)

- REQ-0004, contract CT-2026-00001
- REQ-0005, RESTRICTED-TENDER-000003, award AWD-0001
- Suppliers 1–3 "(test)", with user Pearl linked to supplier 1
- Committee members member.one/two/three@example.test
- Junk category CAT-0004
- REQ-0003, stuck at the department head
- REQ-0006 "Laptops for ICT lab (walkthrough)": RFQ-000004, AWD-0002, PO-000001, GRN-0001, INV-WT-001, payment TRX-WT-001
- REQ-0007 "Science lab rewiring (walkthrough)": GH/RFP/2026/0002, RESTRICTED-TENDER-000005, QUO-0003, AWD-0003, contract CT-2026-00002 (closed), INV-0002, payment TRX-WT-002
- Store Manager user adella; budget line "Laptops (walkthrough)" and BudgetItem 2
- Local data changes: staff flag off for all but the admin, group renamed to "Contracts Officer", Ian owns Kibuli school and cost centre CC-0001, PO-000001 marked sent by hand
