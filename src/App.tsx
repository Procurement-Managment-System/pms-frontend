import { DepartmentHeadWorkspace } from './features/department-head/routing/DepartmentHeadWorkspace';
import { SupplierOnboarding } from './features/suppliers/pages/SupplierOnboardingPage';
import { AdminApp } from './app/AdminApp';

export default function App() {
  const supplierOnboarding = new URLSearchParams(window.location.search).has('supplierOnboarding');

  if (supplierOnboarding) return <SupplierOnboarding />;

  if (window.location.pathname.startsWith('/department-head')) {
    return <DepartmentHeadWorkspace />;
  }

  return <AdminApp />;
}
