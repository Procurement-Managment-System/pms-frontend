import { StoreManagerInventoryPage } from './StoreManagerInventoryPage.tsx';
import { StoreManagerOperationsPage } from './StoreManagerOperationsPage.tsx';
import type { Navigate } from '../types';

export function StoreManagerModulePage({ page, navigate }: { page: string; navigate: Navigate }) {
  if (page === 'Inventory & Stock') return <StoreManagerInventoryPage />;
  return <StoreManagerOperationsPage page={page} navigate={navigate} />;
}
