import { useState } from 'react';

export function SingleSourceProcurementPage() {
  const [sourcingRoute, setSourcingRoute] = useState('open_tender');

  return (
    <section className="card detail-card">
      <div className="max-w-3xl">
        <h2>Sourcing route</h2>
        <p className="mt-1">Choose how this purchase will be sourced.</p>
        <div className="mt-6 max-w-xl">
          <label
            htmlFor="sourcing-route"
            className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted"
          >
            Select option
          </label>
          <select
            id="sourcing-route"
            className="w-full rounded-lg border border-line bg-panel px-3 py-3 text-sm text-content"
            value={sourcingRoute}
            onChange={(event) => setSourcingRoute(event.target.value)}
          >
            <option value="open_tender">Open tender</option>
            <option value="restricted_tender">Restricted tender</option>
            <option value="rfq">RFQ / quotation</option>
            <option value="single_source">Single-source procurement</option>
          </select>
          {sourcingRoute === 'single_source' && (
            <div
              className="mt-4 rounded-lg border border-line bg-surface p-4 text-sm leading-6 text-content"
              role="status"
            >
              Single-source selection requires a documented justification. The request skips
              competitive bidding and goes to approval instead.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
