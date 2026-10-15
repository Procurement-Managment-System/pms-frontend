import { useEffect, useRef, useState } from 'react';
import { LuCircleCheck, LuPlus, LuUserRoundPlus } from 'react-icons/lu';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { AssignRoleDialog } from './components/users/AssignRoleDialog';
import { DashboardPage } from './pages/DashboardPage';
import { ReportsPage } from './pages/ReportsPage';
import { ModulePage } from './pages/ModulePage';
import UsersPermissionsPage from './pages/Users&Permissions';
// import NotificationsPage from './pages/NotificationsPage';
import { PersonalSettingsPage } from './pages/PersonalSettings';
import { useDashboard } from './hooks/useDashboard';
import { useToast } from './hooks/useToast';
import type { CostCenter, Department, User } from './types';
import type { CampusDetails } from './pages/OrganisationsPage';
import { organisationsApi } from './api/organisations';
import { isApiConfigured } from './api/client';
 type Language = 'en' | 'lg' | 'sw';

export default function App() {
  const [page, setPage] = useState('Dashboard');
  const mainRef = useRef<HTMLElement>(null);
  const [dark, setDark] = useState(true);
  const [sidebar, setSidebar] = useState(false);
  const [modal, setModal] = useState(false);
  const [procurementCreateRequest, setProcurementCreateRequest] = useState(0);
  const [workflowCreateRequest, setWorkflowCreateRequest] = useState(0);
  const [procurementSection, setProcurementSection] = useState('Catalogue');
  const [departments, setDepartments] = useState<Department[]>([]);
  const useDepartmentApi = isApiConfigured;
  const [apiDepartments, setApiDepartments] = useState<Department[]>([]);
  const [apiDepartmentUsers, setApiDepartmentUsers] = useState<User[]>([]);
  const [departmentApiLoading, setDepartmentApiLoading] = useState(isApiConfigured);
  const [departmentApiError, setDepartmentApiError] = useState('');
  const [costCenters, setCostCenters] = useState<CostCenter[]>([]);
  const [addedCampuses, setAddedCampuses] = useState<string[]>([]);
  const [campusDetails, setCampusDetails] = useState<Record<string, CampusDetails>>({});
  const { data, loading, error, days, setDays, workspaceId, setWorkspaceId, assignRole, reload } =
    useDashboard();
  const { toast, notify } = useToast();
  const toggleTheme = () => setDark((current) => !current);
  
  const [language, setLanguage] = useState<Language>(() => {
  try {
    const saved = localStorage.getItem('gh-language');
    return saved === 'lg' || saved === 'sw' ? saved : 'en';
  } catch {
    return 'en';
  }
});

useEffect(() => {
  try {
    localStorage.setItem('gh-language', language);
  } catch {
    // Language remains available for this session.
  }
}, [language]);
 

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [page]);

  useEffect(() => {
    if (!useDepartmentApi) return;
    const controller = new AbortController();
    Promise.all([
      organisationsApi.loadDepartments(controller.signal),
      organisationsApi.loadDepartmentHeadCandidates(controller.signal),
    ])
      .then(([departmentRecords, candidates]) => {
        if (controller.signal.aborted) return;
        setApiDepartments(departmentRecords);
        setApiDepartmentUsers(candidates);
        setDepartmentApiError('');
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setDepartmentApiError(
            reason instanceof Error ? reason.message : 'Unable to load departments from the API.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setDepartmentApiLoading(false);
      });
    return () => controller.abort();
  }, [useDepartmentApi]);

  function navigate(name: string) {
    if (name === 'Procurement configuration') setProcurementSection('Catalogue');
    setPage(name);
    setSidebar(false);
  }

  async function saveDepartment(department: Department) {
    if (useDepartmentApi) {
      const exists = apiDepartments.some((item) => item.id === department.id);
      const saved = await organisationsApi.saveDepartment(department, exists);
      setApiDepartments((current) =>
        exists
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [...current, saved].sort((left, right) => left.name.localeCompare(right.name)),
      );
    } else {
      setDepartments((current) => {
        const exists = current.some((item) => item.id === department.id);
        return exists
          ? current.map((item) => (item.id === department.id ? department : item))
          : [...current, department];
      });
    }
    notify('Department saved successfully');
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
        <main ref={mainRef} className="w-full px-4 pt-7 pb-6">
          {page !== 'Support & activity' && page !== 'Users & Permissions' && page !== 'System settings' && page !== 'Reports' && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1>{page === 'Dashboard' ? 'Administrator dashboard' : page}</h1>

                <p>
                  {page === 'Dashboard'
                    ? 'Manage access, monitor activity and keep procurement workflows running.'
                    : page === 'Procurement configuration'
                      ? 'Maintain catalogue records, categories and registered suppliers.'
                      : page === 'Workflow configuration'
                        ? 'Define who approves each purchase, in which order and within what scope.'
                        : page === 'Support & activity'
                          ? 'Respond to staff challenges and review read-only system activity.'
                          : page === 'Organisations'
                            ? 'Manage campuses, departments, cost centre codes and accountable owners.'
                            : 'Manage your school administration workspace.'}
                </p>
              </div>
              {page !== 'Organisations' && page !== 'Support & activity' && page !== 'Reports' && (
                <button
                  className="primary-button inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={
                    page !== 'Procurement configuration' &&
                    page !== 'Workflow configuration' &&
                    (!data || loading || !data.users.length || !data.roles.length)
                  }
                  onClick={() =>
                    page === 'Procurement configuration'
                      ? setProcurementCreateRequest((request) => request + 1)
                      : page === 'Workflow configuration'
                        ? setWorkflowCreateRequest((request) => request + 1)
                        : setModal(true)
                  }
                >

                  {page === 'Procurement configuration' || page === 'Workflow configuration' ? (
                    <LuPlus size={18} aria-hidden="true" />
                  ) : (
                    <LuUserRoundPlus size={18} aria-hidden="true" />
                  )}
                  {page === 'Workflow configuration'
                    ? 'Add approval rule'
                    : page === 'Procurement configuration'
                      ? procurementSection === 'Categories'
                        ? 'Add category'
                        : procurementSection === 'Supplier management & registry'
                          ? 'Invite supplier'
                          : 'Add item'
                      : 'Assign a role'}
                </button>
              )}

                             {page === 'Personal settings' && (
                <PersonalSettingsPage
                  dark={dark}
                  onToggleTheme={() => setDark((previous) => !previous)}
                  language={language}
                  onLanguageChange={setLanguage}
                  currentUser={data?.users[0]}
                  onManageAccess={() => setModal(true)}
                />
              )}
            </div>
          )}
          {page === 'Reports' ? (
            <ReportsPage />
          ) : loading ? (
            <section className="card" role="status" aria-live="polite">
              <p>Loading workspace data...</p>
            </section>
          ) : error ? (
            <section className="card" role="alert">
              <h2>Unable to load workspace data</h2>
              <p className="my-4">{error}</p>
              <button type="button" className="primary-button" onClick={reload}>
                Try again
              </button>
            </section>
          ) : (
            data &&
            (page === 'Dashboard' ? (
              <DashboardPage data={data} days={days} onPeriodChange={setDays} navigate={navigate} />
            ) : page === 'Users & Permissions' ? (
              <UsersPermissionsPage onAssignRole={() => setModal(true)} />
            // ) : page === 'Notifications' ? (
            //   <NotificationsPage />
            ) : (
              <ModulePage
                key={page}
                page={page}
                data={data}
                dark={dark}
                navigate={navigate}
                toggleTheme={toggleTheme}
                departments={useDepartmentApi ? apiDepartments : departments}
                departmentUsers={useDepartmentApi ? apiDepartmentUsers : data.users}
                departmentApiLoading={departmentApiLoading}
                departmentApiError={departmentApiError}
                campuses={[
                  ...new Set([
                    ...data.workspaces.map((workspace) => workspace.name),
                    ...addedCampuses,
                  ]),
                ]}
                costCenters={costCenters}
                saveCostCenter={(costCenter) => {
                  setCostCenters((current) => {
                    const exists = current.some((item) => item.id === costCenter.id);

                    return exists
                      ? current.map((item) => (item.id === costCenter.id ? costCenter : item))
                      : [...current, costCenter];
                  });

                  notify('Cost centre saved successfully');
                }}
                addCampus={(campus) => setAddedCampuses((current) => [...current, campus])}
                procurementCreateRequest={procurementCreateRequest}
                onProcurementSectionChange={setProcurementSection}
                workflowCreateRequest={workflowCreateRequest}
                saveDepartment={saveDepartment}
                campusDetails={campusDetails}
                saveCampusDetails={(name, details) =>
                  setCampusDetails((current) => ({ ...current, [name]: details }))
                }
                onSupportReplySent={() => {
                  setPage('Support & activity');
                  notify('Response sent successfully');
                }}
                onSystemSettingsSaved={notify}
              />
            ))
          )}
          <footer>
            Greenhill Schools <span>Procurement Management System</span>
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
          <LuCircleCheck size={19} aria-hidden="true" />
          {toast}
        </div>
      )}
    </div>
  );
}
