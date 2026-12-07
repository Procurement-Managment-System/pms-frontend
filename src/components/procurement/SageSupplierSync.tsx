import { useEffect, useState } from 'react';
import { request } from '../../api/client.ts';
import { Button } from '../../design-system/index.ts';

const syncUrl = '/api/suppliers/sage-sync/';

type SupplierPreview = {
  vendor: {
    VendorNumber: string;
    VendorName: string;
    ShortName: string | null;
    Status: string | number | boolean | null;
    CurrencyCode: string | null;
    TaxGroup: string | null;
  };
  possible_matches: { id: number; name: string }[];
  linked_supplier: string | null;
  match_token: string | null;
};

export function SageSupplierSync() {
  const [canSync, setCanSync] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [vendors, setVendors] = useState<SupplierPreview[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void request<{ can_sync: boolean }>(syncUrl, { signal: controller.signal })
      .then((access) => setCanSync(access.can_sync))
      .catch(() => setCanSync(false));
    return () => controller.abort();
  }, []);

  async function previewSuppliers() {
    setBusy(true);
    setError('');
    setVendors(null);
    try {
      const result = await request<{ vendors: SupplierPreview[] }>(syncUrl, { method: 'POST' });
      setVendors(result.vendors);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read suppliers from Sage.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmMatch(token: string) {
    setBusy(true);
    setError('');
    try {
      const result = await request<{ linked_supplier: string }>(syncUrl, {
        method: 'POST',
        body: JSON.stringify({ match_token: token }),
      });
      setVendors((current) => current?.map((row) => row.match_token === token
        ? { ...row, linked_supplier: result.linked_supplier, match_token: null }
        : row) ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the supplier match.');
    } finally {
      setBusy(false);
    }
  }

  if (!canSync) return null;

  return (
    <section aria-label="Sage supplier sync" className="grid min-w-0 gap-2 rounded-xl border border-line bg-panel p-3">
      <div>
        <Button type="button" disabled={busy} onClick={() => void previewSuppliers()}>
          {busy ? 'Reading Sage suppliers…' : 'Sync with Sage'}
        </Button>
      </div>
      {error && <p role="alert" className="m-0 text-sm">{error}</p>}
      {vendors && (
        <>
          <p role="status" className="m-0 text-sm">
            {vendors.length === 0 ? 'Sage returned no suppliers.' : `${vendors.length} Sage supplier records ready for review.`}
            {' '}Confirm a match to link the Sage vendor to the existing GreenHill supplier.
          </p>
          {vendors.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm" aria-label="Sage supplier preview">
                <thead>
                  <tr>
                    {['Vendor code', 'Supplier', 'Short name', 'Status', 'Currency', 'Tax group', 'Possible GreenHill matches'].map(
                      (label) => <th key={label} scope="col" className="p-2">{label}</th>,
                    )}
                  </tr>
                </thead>
                <tbody>
                  {vendors.map(({ vendor, possible_matches: matches, linked_supplier: linked, match_token: token }) => (
                    <tr key={vendor.VendorNumber} className="border-t border-line">
                      <td className="p-2">{vendor.VendorNumber}</td>
                      <td className="p-2">{vendor.VendorName}</td>
                      <td className="p-2">{vendor.ShortName || '—'}</td>
                      <td className="p-2">{String(vendor.Status ?? '—')}</td>
                      <td className="p-2">{vendor.CurrencyCode || '—'}</td>
                      <td className="p-2">{vendor.TaxGroup || '—'}</td>
                      <td className="p-2">
                        {linked ? `Linked to ${linked}` : matches.map((match) => match.name).join(', ') || 'No exact name match'}
                        {token && (
                          <div className="mt-1">
                            <Button type="button" disabled={busy} onClick={() => void confirmMatch(token)}>
                              Confirm match
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
