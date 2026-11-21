import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { StoreManagerInventoryPage } from './StoreManagerInventoryPage.tsx';
import { StoreManagerOperationsPage } from './StoreManagerOperationsPage.tsx';
import type { Navigate } from '../types';

const demoTables: Record<string, { columns: string[]; rows: string[][] }> = {
  'Inventory & Stock': {
    columns: ['Item', 'Item code', 'Available', 'Reorder level', 'Status'],
    rows: [
      ['Exercise books', 'ST-001', '540', '100', 'In stock'],
      ['Blue ballpoint pens', 'ST-014', '82', '120', 'Low stock'],
      ['Printer toner', 'ST-032', '0', '8', 'Out of stock'],
      ['Chalk boxes', 'ST-047', '215', '50', 'In stock'],
    ],
  },
  'Delivery & Inspection': {
    columns: ['Delivery ref.', 'Purchase order', 'Supplier', 'Expected', 'Status'],
    rows: [
      ['DLV-2026-041', 'PO-2026-118', 'Metro Office Supplies', '18 Nov 2026', 'Awaiting inspection'],
      ['DLV-2026-040', 'PO-2026-115', 'Eastline Traders', '19 Nov 2026', 'In transit'],
      ['DLV-2026-039', 'PO-2026-109', 'School Essentials Ltd', '20 Nov 2026', 'Scheduled'],
    ],
  },
  'Goods Receipts': {
    columns: ['Receipt ref.', 'Purchase order', 'Received', 'Items', 'Status'],
    rows: [
      ['GRN-2026-027', 'PO-2026-105', '17 Nov 2026', '12', 'Pending review'],
      ['GRN-2026-026', 'PO-2026-102', '16 Nov 2026', '8', 'Recorded'],
      ['GRN-2026-025', 'PO-2026-098', '14 Nov 2026', '6', 'Recorded'],
    ],
  },
  'Supplier Performance': {
    columns: ['Supplier', 'On-time deliveries', 'Quality score', 'Open issues'],
    rows: [
      ['Metro Office Supplies', '96%', '94%', '1'],
      ['Eastline Traders', '89%', '92%', '2'],
      ['School Essentials Ltd', '98%', '97%', '0'],
    ],
  },
  'Returns & Damages': {
    columns: ['Case ref.', 'Item', 'Quantity', 'Reported', 'Status'],
    rows: [
      ['RTN-2026-012', 'Damaged desk hinges', '6', '17 Nov 2026', 'Awaiting review'],
      ['RTN-2026-011', 'Torn exercise books', '18', '15 Nov 2026', 'Replacement requested'],
      ['RTN-2026-010', 'Broken marker packs', '4', '12 Nov 2026', 'Resolved'],
    ],
  },
  'Reports & Analytics': {
    columns: ['Report', 'Period', 'Summary', 'Updated'],
    rows: [
      ['Stock movement', 'November 2026', '146 items issued', '17 Nov 2026'],
      ['Reorder watchlist', 'Current', '18 items below threshold', '17 Nov 2026'],
      ['Delivery performance', 'October 2026', '92% received on time', '01 Nov 2026'],
    ],
  },
};

export function StoreManagerModulePage({ page, navigate }: { page: string; navigate: Navigate }) {
  if (page === 'Inventory & Stock') return <StoreManagerInventoryPage/>;
  if (['Delivery Tracking','Receive Goods','Goods Received Notes','Goods Return Notes','Purchase Orders','Reports & Analytics'].includes(page)) return <StoreManagerOperationsPage page={page} navigate={navigate}/>;
  const table = demoTables[page];
  return (
    <DashboardPageLayout
      eyebrow="STORE MANAGEMENT"
      title={page}
      description={`Manage ${page.toLowerCase()} in your store workspace.`}
      className="store-manager-module"
    >
      <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
        <div className="border-b border-line px-5 py-3">
          <p className="m-0 text-xs font-medium text-muted">DEMO DATA · NOT LIVE</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead className="bg-surface text-xs font-semibold uppercase text-muted">
              <tr>
                {table?.columns.map((column) => (
                  <th key={column} scope="col" className="px-4 py-3">{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table?.rows.map((row) => (
                <tr key={row[0]} className="border-t border-line">
                  {row.map((value, index) => (
                    <td key={`${row[0]}-${index}`} className="px-4 py-3 text-content">{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="m-0 border-t border-line px-5 py-3 text-xs text-muted">
          Example records are shown until the Store Manager backend integration is connected.
        </p>
      </section>
    </DashboardPageLayout>
  );
}
