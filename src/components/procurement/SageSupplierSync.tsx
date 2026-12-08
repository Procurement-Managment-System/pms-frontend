import { useEffect, useState } from 'react';
import { request } from '../../api/client.ts';
import { Button, Select } from '../../design-system/index.ts';

const syncUrl = '/api/suppliers/sage-sync/';
type GreenHillSupplier = { id: number; name: string };
type SageDataset = { id: string; label: string };
type DatasetPreview = {
  sample_count: number;
  finance_values_restricted: boolean;
  fields: string[];
  rows: { values: Record<string, string | number | boolean>; matching_reference: boolean }[];
};
type DatasetResult = SageDataset & ({ preview: DatasetPreview } | { error: string });

type SupplierPreview = {
  vendor: {
    VendorNumber: string;
    VendorName: string;
    ShortName: string | null;
    Status: string | number | boolean | null;
    CurrencyCode: string | null;
    TaxGroup: string | null;
  };
  possible_matches: GreenHillSupplier[];
  linked_supplier: string | null;
  match_token: string | null;
};

export function SageSupplierSync() {
  const [canSync, setCanSync] = useState(false);
  const [datasets, setDatasets] = useState<SageDataset[]>([]);
  const [datasetResults, setDatasetResults] = useState<DatasetResult[]>([]);
  const [reading, setReading] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [vendors, setVendors] = useState<SupplierPreview[] | null>(null);
  const [availableSuppliers, setAvailableSuppliers] = useState<GreenHillSupplier[]>([]);
  const [match, setMatch] = useState<{ token: string; supplierId: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void request<{ can_sync: boolean; datasets: SageDataset[] }>(syncUrl, { signal: controller.signal })
      .then((access) => {
        setCanSync(access.can_sync);
        setDatasets(access.datasets ?? []);
      })
      .catch(() => setCanSync(false));
    return () => controller.abort();
  }, []);

  async function previewSage() {
    setBusy(true);
    setError('');
    setVendors(null);
    setMatch(null);
    setDatasetResults([]);
    setReading('Suppliers');
    try {
      const result = await request<{ vendors: SupplierPreview[]; available_suppliers: GreenHillSupplier[] }>(
        syncUrl,
        { method: 'POST' },
      );
      setVendors(result.vendors);
      setAvailableSuppliers(result.available_suppliers);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read suppliers from Sage.');
    }
    for (const dataset of datasets) {
      setReading(dataset.label);
      try {
        const preview = await request<DatasetPreview>(syncUrl, {
          method: 'POST',
          body: JSON.stringify({ dataset: dataset.id }),
        });
        setDatasetResults((current) => [...current, { ...dataset, preview }]);
      } catch (cause) {
        const error = cause instanceof Error ? cause.message : 'Could not read this dataset from Sage.';
        setDatasetResults((current) => [...current, { ...dataset, error }]);
      }
    }
    setReading('');
    setBusy(false);
  }

  async function confirmMatch(token: string, supplierId: number) {
    setBusy(true);
    setError('');
    try {
      const result = await request<{ linked_supplier: string }>(syncUrl, {
        method: 'POST',
        body: JSON.stringify({ match_token: token, supplier_id: supplierId }),
      });
      setVendors((current) => current?.map((row) => row.match_token === token
        ? { ...row, linked_supplier: result.linked_supplier, match_token: null }
        : row) ?? null);
      setAvailableSuppliers((current) => current.filter((supplier) => supplier.id !== supplierId));
      setMatch(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the supplier match.');
    } finally {
      setBusy(false);
    }
  }

  if (!canSync) return null;

  const supplierOptions = availableSuppliers.map((supplier) => ({
    value: String(supplier.id),
    label: supplier.name,
  }));

  return (
    <section aria-label="Sage sync" className="grid min-w-0 gap-2 rounded-xl border border-line bg-panel p-3">
      <div>
        <Button type="button" disabled={busy} onClick={() => void previewSage()}>
          {reading ? `Reading ${reading.toLowerCase()}…` : 'Sync with Sage'}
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
                        {token && supplierOptions.length > 0 && (
                          <div className="mt-1">
                            {match?.token === token ? (
                              <div className="grid gap-2">
                                <Select
                                  aria-label={`GreenHill supplier for ${vendor.VendorNumber}`}
                                  placeholder="Choose existing supplier"
                                  options={supplierOptions}
                                  value={match.supplierId}
                                  disabled={busy}
                                  onChange={(event) => setMatch({ token, supplierId: event.target.value })}
                                />
                                <div className="flex flex-wrap gap-2">
                                  <Button
                                    type="button"
                                    disabled={busy || !match.supplierId}
                                    onClick={() => void confirmMatch(token, Number(match.supplierId))}
                                  >
                                    Confirm match
                                  </Button>
                                  <Button type="button" disabled={busy} onClick={() => setMatch(null)}>Cancel</Button>
                                </div>
                              </div>
                            ) : (
                              <Button type="button" disabled={busy} onClick={() => {
                                const suggested = matches.length === 1 ? matches[0] : null;
                                const option = supplierOptions.find(({ value }) => value === String(suggested?.id));
                                setMatch({ token, supplierId: option?.value ?? '' });
                              }}>
                                Review match
                              </Button>
                            )}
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
      {datasetResults.length > 0 && (
        <div className="grid gap-2 border-t border-line pt-2">
          <p className="m-0 text-sm">Read-only previews show up to five Sage records per dataset.</p>
          {datasetResults.map((result) => (
            <details className="rounded-lg border border-line p-2" key={result.id}>
              <summary className="cursor-pointer text-sm font-semibold">
                {result.label} {'error' in result ? '· Read failed' : `· ${result.preview.sample_count} sampled`}
              </summary>
              {'error' in result ? <p className="mt-2 text-sm">{result.error}</p>
                : <SageDatasetSample label={result.label} preview={result.preview} />}
            </details>
          ))}
        </div>
      )}
    </section>
  );
}

function SageDatasetSample({ label, preview }: { label: string; preview: DatasetPreview }) {
  if (!preview.sample_count) return <p className="mt-2 text-sm">Sage returned no records.</p>;
  if (preview.finance_values_restricted) {
    return <p className="mt-2 text-sm">Sage responded. Invoice details are restricted to Finance access.</p>;
  }
  if (!preview.fields.length) return <p className="mt-2 text-sm">Sage returned records. The preview fields still need to be confirmed.</p>;

  const hasMatchingReference = preview.rows.some((row) => row.matching_reference);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm" aria-label={`${label} Sage sample`}>
        <thead>
          <tr>
            {preview.fields.map((field) => <th key={field} scope="col" className="p-2">{field}</th>)}
            {hasMatchingReference && <th scope="col" className="p-2">GreenHill reference</th>}
          </tr>
        </thead>
        <tbody>
          {preview.rows.map((row, index) => (
            <tr key={index} className="border-t border-line">
              {preview.fields.map((field) => <td key={field} className="p-2">{String(row.values[field] ?? '—')}</td>)}
              {hasMatchingReference && <td className="p-2">{row.matching_reference ? 'Same code or number' : '—'}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
