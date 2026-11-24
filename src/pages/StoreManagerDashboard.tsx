import { useEffect, useState } from 'react';
import { LuBoxes, LuClipboardList, LuPackageCheck, LuTruck } from 'react-icons/lu';
import { storesReceivingApi } from '../api/stores/receiving.ts';
import { storesStockApi } from '../api/stores/stock.ts';
import { storesReportingApi } from '../api/stores/reporting.ts';
import { DashboardPanel } from '../components/dashboard/index.ts';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import type { Navigate } from '../types';

type Counts = { orders: number | null; receipts: number | null; lowStock: number | null; sage: number | null };

export function StoreManagerDashboard({ navigate }: { navigate: Navigate }) {
  const [counts, setCounts] = useState<Counts | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.allSettled([
      storesReceivingApi.orders(1, '', signal).then(result => result.count),
      storesReceivingApi.receipts(1, '', signal).then(result => result.count),
      storesStockApi.items('', true, signal).then(result => result.length),
      storesReportingApi.sageCount('PENDING', signal).then(result => result.count),
    ]).then(([orders, receipts, lowStock, sage]) => {
      if (signal.aborted) return;
      const value = (result: PromiseSettledResult<number>) => result.status === 'fulfilled' ? result.value : null;
      setCounts({ orders: value(orders), receipts: value(receipts), lowStock: value(lowStock), sage: value(sage) });
    });
    return () => controller.abort();
  }, []);

  const display = (key: keyof Counts) => counts === null ? 'Loading…' : counts[key]?.toLocaleString() ?? 'Unavailable';
  const metrics = [
    { label: 'Orders waiting for goods', value: display('orders'), detail: 'Orders ready for receiving', icon: LuTruck, tone: 'blue' as const, onClick: () => navigate('Purchase Orders') },
    { label: 'Goods receipts', value: display('receipts'), detail: 'Draft and verified receipts', icon: LuPackageCheck, tone: 'green' as const, onClick: () => navigate('Goods Received Notes') },
    { label: 'Low-stock items', value: display('lowStock'), detail: 'Items at or below their reorder level', icon: LuBoxes, tone: 'amber' as const, onClick: () => navigate('Inventory & Stock') },
    { label: 'Waiting for Sage', value: display('sage'), detail: 'Pending receipt syncs', icon: LuClipboardList, tone: 'violet' as const, onClick: () => navigate('Reports & Analytics') },
  ];
  return <RoleDashboardLayout eyebrow="Stores" title="Overview" description="Review orders, receipts, stock and Sage." className="store-manager-dashboard" metrics={metrics}>
    <DashboardPanel title="Store actions">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="secondary-button" onClick={() => navigate('Purchase Orders')}>Receive goods</button>
        <button type="button" className="secondary-button" onClick={() => navigate('Inventory & Stock')}>View inventory</button>
        <button type="button" className="secondary-button" onClick={() => navigate('Reports & Analytics')}>Open reports</button>
        <button type="button" className="secondary-button" onClick={() => navigate('Notifications')}>Read notifications</button>
      </div>
    </DashboardPanel>
  </RoleDashboardLayout>;
}
