import { useEffect, useState } from 'react';
import { LuCircleAlert } from 'react-icons/lu';
import { financeInvoicesApi, type FinanceInvoice } from '../api/finance/invoices.ts';
import { InvoiceDetails } from '../components/finance/InvoiceDetails.tsx';
import { InvoiceVerificationWorkspace } from '../components/finance/InvoiceVerificationWorkspace.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { formatMoney } from '../lib/format/index.ts';

const PARAM = 'invoice';

/** The invoice open in the address bar, so refreshing or going back keeps the same screen. */
function invoiceInUrl() {
  const id = Number(new URL(window.location.href).searchParams.get(PARAM));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function showInvoiceInUrl(id: number | null) {
  const url = new URL(window.location.href);
  if (id === null) url.searchParams.delete(PARAM);
  else url.searchParams.set(PARAM, String(id));
  window.history.pushState(window.history.state, '', url);
}

/** One invoice on a screen of its own. */
function InvoiceScreen({ id, onBack }: { id: number; onBack: () => void }) {
  const [invoice, setInvoice] = useState<FinanceInvoice | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void financeInvoicesApi.detail(id, controller.signal)
      .then((record) => { if (!controller.signal.aborted) setInvoice(record); })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'This invoice could not be loaded.');
      });
    return () => controller.abort();
  }, [id]);

  const source = invoice?.po_number || (invoice?.contract ? `Contract ${invoice.contract}` : '—');
  return (
    <DashboardPageLayout
      eyebrow="Executive / Supplier invoices"
      back={{ label: 'Supplier invoices', onClick: onBack }}
      title={invoice ? `Invoice ${invoice.invoice_number}` : 'Invoice'}
      description={invoice ? `${source} · ${formatMoney(invoice.amount)}` : error ? '' : 'Loading invoice…'}
      className="finance-dashboard"
    >
      {error && <div role="alert" className="flex items-start gap-2 rounded-card border border-danger-border bg-danger-bg p-3 text-sm text-danger-text">
        <LuCircleAlert aria-hidden="true" className="mt-0.5 shrink-0" />{error}
      </div>}
      {invoice && <InvoiceDetails layout="screen" invoice={invoice} sourceLabel={source} onChanged={setInvoice}
        onClose={onBack} closeLabel="Back to supplier invoices" />}
    </DashboardPageLayout>
  );
}

/**
 * Supplier invoices for the CFO. Finance can't verify an invoice it recorded itself, so where
 * there is only one Finance officer the CFO is the independent verifier.
 */
export function CfoInvoiceVerificationPage() {
  const [openId, setOpenId] = useState<number | null>(invoiceInUrl);

  useEffect(() => {
    const sync = () => setOpenId(invoiceInUrl());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  function open(id: number | null) {
    showInvoiceInUrl(id);
    setOpenId(id);
  }

  if (openId !== null) return <InvoiceScreen key={openId} id={openId} onBack={() => open(null)} />;
  return (
    <DashboardPageLayout
      eyebrow="Executive / Supplier invoices"
      title="Supplier invoices"
      description="Verify supplier invoices recorded by Finance. You can't verify an invoice you recorded yourself."
      className="finance-dashboard"
    >
      <InvoiceVerificationWorkspace showDocumentVerification={false} onOpenInvoice={open} />
    </DashboardPageLayout>
  );
}
