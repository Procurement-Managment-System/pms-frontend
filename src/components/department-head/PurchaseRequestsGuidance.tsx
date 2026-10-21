export function PurchaseRequestsGuidance({ onShowReturned }: { onShowReturned: () => void }) {
  return <>
    <section className="department-head-guidance">
      <article><h2>Drafts and returned requests</h2><p>Drafts and returned requests can be edited by the requester. Submitted requests retain their revision history.</p><button className="purchase-button purchase-button-outline" type="button" onClick={onShowReturned}>Show returned requests</button></article>
      <article><h2>Progress and emergency handling</h2><p>Track each requisition from draft through submission, approval and receipt.</p><div className="department-head-warning"><strong>Emergency is not an approval bypass</strong><p>Emergency requisitions still follow the assigned approval process.</p></div></article>
    </section>
    <p className="department-head-note">Request creation and approval are separate; you cannot approve a request that you submitted.</p>
  </>;
}
