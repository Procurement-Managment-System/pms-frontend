import { useState } from 'react';
import { Check, UserRoundPlus } from 'lucide-react';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { AssignRoleDialog } from './components/users/AssignRoleDialog';
import { DashboardPage } from './pages/DashboardPage';
import { ModulePage } from './pages/ModulePage';
import { UsersAccessPage } from './pages/Users&AccessPage';
import { useDashboard } from './hooks/useDashboard';
import { useToast } from './hooks/useToast';
import type { CostCenter, Department } from './types';

export default function App() {
  const [page, setPage] = useState('Dashboard');
  const [dark, setDark] = useState(true);
  const [sidebar, setSidebar] = useState(false);
  const [modal, setModal] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenter[]>([]);
  const [addedCampuses, setAddedCampuses] = useState<string[]>([]);

  const {
    data,
    loading,
    error,
    days,
    setDays,
    workspaceId,
    setWorkspaceId,
    assignRole,
    reload,
  } = useDashboard();

  const { toast, notify } = useToast();

  const toggleTheme = () => setDark((current) => !current);

  function navigate(name: string) {
    setPage(name);
    setSidebar(false);
  }

  return (
    <div
      className={`app grid grid-cols-1 sm:grid-cols-[max-content_minmax(0,1fr)] ${
        dark ? 'dark' : 'light'
      }`}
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

        <main className="w-full px-4 pt-7 pb-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1>
                {page === 'Dashboard' ? 'Administrator dashboard' : page}
              </h1>

              <p>
                {page === 'Dashboard'
                  ? 'Manage access, monitor activity and keep procurement workflows running.'
                  : page === 'Organisations'
                    ? 'Manage campuses, departments, cost centre codes and accountable owners.'
                    : 'Manage your school administration workspace.'}
              </p>
            </div>

            {page !== 'Organisations' && (
              <button
                type="button"
                className="primary-button inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={
                  !data ||
                  loading ||
                  !data.users.length ||
                  !data.roles.length
                }
                onClick={() => setModal(true)}
              >
                <UserRoundPlus size={17} aria-hidden="true" />
                Assign a role
              </button>
            )}
          </div>

          {loading ? (
            <section className="card" role="status" aria-live="polite">
              <p>Loading workspace data...</p>
            </section>
          ) : error ? (
            <section className="card" role="alert">
              <h2>Unable to load workspace data</h2>
              <p className="my-4">{error}</p>
              <button
                type="button"
                className="primary-button"
                onClick={reload}
              >
                Try again
              </button>
            </section>
          ) : (
            data &&
            (page === 'Dashboard' ? (
              <DashboardPage
                data={data}
                days={days}
                onPeriodChange={setDays}
                navigate={navigate}
              />
            ) : page === 'Users & Access' ? (
              <UsersAccessPage />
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
                campuses={[
                  ...new Set([
                    ...data.workspaces.map((workspace) => workspace.name),
                    ...addedCampuses,
                  ]),
                ]}
                costCenters={costCenters}
                saveCostCenter={(costCenter) => {
                  setCostCenters((current) => {
                    const exists = current.some(
                      (item) => item.id === costCenter.id,
                    );

                    return exists
                      ? current.map((item) =>
                          item.id === costCenter.id ? costCenter : item,
                        )
                      : [...current, costCenter];
                  });

                  notify('Cost centre saved successfully');
                }}
                addCampus={(campus) => {
                  setAddedCampuses((current) => [...current, campus]);
                }}
                saveDepartment={(department) => {
                  setDepartments((current) => {
                    const exists = current.some(
                      (item) => item.id === department.id,
                    );

                    return exists
                      ? current.map((item) =>
                          item.id === department.id ? department : item,
                        )
                      : [...current, department];
                  });

                  notify('Department saved successfully');
                }}
              />
            ))
          )}

          <footer>
            Greenhill Schools{' '}
            <span>Procurement Management System</span>
          </footer>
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
          <Check size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}