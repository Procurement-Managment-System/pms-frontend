import { useState } from 'react';
import { LuCircleCheck, LuPlus, LuUserRoundPlus } from 'react-icons/lu';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { AssignRoleDialog } from './components/users/AssignRoleDialog';
import { DashboardPage } from './pages/DashboardPage';
import { ModulePage } from './pages/ModulePage';
import { useDashboard } from './hooks/useDashboard';
import { useToast } from './hooks/useToast';
import type { CostCenter, Department } from './types';

export default function App() {
  const [page, setPage] = useState('Dashboard');
  const [dark, setDark] = useState(true);
  const [sidebar, setSidebar] = useState(false);
  const [modal, setModal] = useState(false);
  const [procurementCreateRequest, setProcurementCreateRequest] = useState(0);
  const [procurementSection, setProcurementSection] = useState('Catalogue');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenter[]>([]);
  const [addedCampuses, setAddedCampuses] = useState<string[]>([]);
  const { data, loading, error, days, setDays, workspaceId, setWorkspaceId, assignRole, reload } =
    useDashboard();
  const { toast, notify } = useToast();
  const toggleTheme = () => setDark((current) => !current);

  function navigate(name: string) {
    if (name === 'Procurement configuration') setProcurementSection('Catalogue');
    setPage(name);
    setSidebar(false);
  }

  return (
    <div
      className={`app grid grid-cols-1 sm:grid-cols-[max-content_minmax(0,1fr)] ${dark ? 'dark' : 'light'}`}
    >
      <Sidebar
        page={page}
        dark={dark}
        sidebar={sidebar}
        navigate={navigate}
        setSidebar={setSidebar}
        toggleTheme={toggleTheme}
      />
      <div className="min-w-0">
        <Header
          data={data}
          workspaceId={workspaceId}
          onWorkspaceChange={setWorkspaceId}
          navigate={navigate}
          openSidebar={() => setSidebar(true)}
        />
        <main className="w-full px-5 pt-8 pb-4">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1>{page === 'Dashboard' ? 'Administrator dashboard' : page}</h1>
              <p>
                {page === 'Dashboard'
                  ? 'Manage access, monitor activity and keep procurement workflows running.'
                  : page === 'Procurement configuration'
                    ? 'Maintain catalogue records, categories and registered suppliers.'
                  : page === 'Organisations'
                    ? 'Manage campuses, departments, cost centre codes and accountable owners.'
                    : 'Manage your school administration workspace.'}
              </p>
            </div>
            {page !== 'Organisations' && <button
              className="primary-button inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={page !== 'Procurement configuration' && (!data || loading || !data.users.length || !data.roles.length)}
              onClick={() => page === 'Procurement configuration'
                ? setProcurementCreateRequest((request) => request + 1)
                : setModal(true)}
            >
              {page === 'Procurement configuration'
                ? <LuPlus size={18} aria-hidden="true" />
                : <LuUserRoundPlus size={18} aria-hidden="true" />}
              {page === 'Procurement configuration'
                ? procurementSection === 'Categories'
                  ? 'Add category'
                  : procurementSection === 'Supplier management & registry'
                    ? 'Invite supplier'
                    : 'Add item'
                : 'Assign a role'}
            </button>}
          </div>
          {loading ? (
            <section className="card" role="status" aria-live="polite">
              <p>Loading workspace data...</p>
            </section>
          ) : error ? (
            <section className="card" role="alert">
              <h2>Unable to load workspace data</h2>
              <p className="my-4">{error}</p>
              <button className="primary-button" onClick={reload}>
                Try again
              </button>
            </section>
          ) : (
            data &&
            (page === 'Dashboard' ? (
              <DashboardPage data={data} days={days} onPeriodChange={setDays} navigate={navigate} />
            ) : (
              <ModulePage
                key={page}
                page={page}
                data={data}
                dark={dark}
                navigate={navigate}
                toggleTheme={toggleTheme}
                openAssignRole={() => setModal(true)}
                departments={departments}
                campuses={[...new Set([...data.workspaces.map((workspace) => workspace.name), ...addedCampuses])]}
                costCenters={costCenters}
                saveCostCenter={(costCenter) => {
                  setCostCenters((current) => {
                    const exists = current.some((item) => item.id === costCenter.id);
                    return exists
                      ? current.map((item) => item.id === costCenter.id ? costCenter : item)
                      : [...current, costCenter];
                  });
                  notify('Cost centre saved successfully');
                }}
                addCampus={(campus) => setAddedCampuses((current) => [...current, campus])}
                procurementCreateRequest={procurementCreateRequest}
                onProcurementSectionChange={setProcurementSection}
                saveDepartment={(department) => {
                  setDepartments((current) => {
                    const exists = current.some((item) => item.id === department.id);
                    return exists
                      ? current.map((item) => item.id === department.id ? department : item)
                      : [...current, department];
                  });
                  notify('Department saved successfully');
                }}
              />
            ))
          )}
        </main>
      </div>
      {modal && data && (
        <AssignRoleDialog
          users={data.users}
          roles={data.roles}
          onClose={() => setModal(false)}
          onAssign={async (userId, roleId) => {
            await assignRole(userId, roleId);
            setModal(false);
            notify('Role assigned successfully');
          }}
        />
      )}
      {toast && (
        <div role="status" className="toast">
          <LuCircleCheck size={19} />
          {toast}
        </div>
      )}
    </div>
  );
}
