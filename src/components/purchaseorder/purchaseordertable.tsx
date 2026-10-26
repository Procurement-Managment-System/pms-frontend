import type { PurchaseOrder } from "../../models/PurchaseOrder";

interface Props {
  orders: PurchaseOrder[];
}

const COLUMNS = [
  "PO / Requisition",
  "Supplier",
  "Total",
  "Lifecycle",
  "Receipt",
  "SAGE exchange",
  "Action",
];

export function PurchaseOrderTable({ orders }: Props) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800/60">
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c}
                  className="px-4 py-2.5 text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400"
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="px-4 py-8 text-center text-slate-500">
                  No purchase orders match these filters.
                </td>
              </tr>
            ) : (
              orders.map((po) => (
                <tr key={po.code} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold">{po.code}</p>
                    <p className="mt-0.5 font-semibold">{po.description}</p>
                  </td>
                  <td className="px-4 py-3.5">{po.supplierName}</td>
                  <td className="px-4 py-3.5">{po.total}</td>
                  <td className="px-4 py-3.5">{po.lifecycle}</td>
                  <td className="px-4 py-3.5">{po.receipt}</td>
                  <td className="px-4 py-3.5">{po.exchange}</td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      className="font-semibold text-accent hover:underline dark:text-accent-dark"
                    >
                      View PO
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[10px] text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
        <span>Showing {orders.length} purchase orders • current versions</span>
        <span className="flex items-center gap-3">
          <button type="button">Previous</button>
          <span>1</span>
          <button type="button" className="font-semibold text-accent dark:text-accent-dark">
            Next
          </button>
        </span>
      </div>
    </div>
  );
}