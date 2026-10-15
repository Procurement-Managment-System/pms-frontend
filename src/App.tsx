import { useApiCollection } from './hooks/useApiCollection';
import { useEffect, useState } from 'react';
import { LuCircleCheck, LuPlus, LuUserRoundPlus } from 'react-icons/lu';
import { AppShell } from './components/layout/AppShell';
import { navigationForAccess } from './config/navigation';
import { AssignRoleDialog } from './components/users/AssignRoleDialog';
import { DashboardPage } from './pages/DashboardPage';
import { ModulePage } from './pages/ModulePage';
import UsersPermissionsPage from './pages/Users&Permissions';
// import NotificationsPage from './pages/NotificationsPage';
import { PersonalSettingsPage } from './pages/PersonalSettings';
import { useDashboard } from './hooks/useDashboard';
import { useToast } from './hooks/useToast';
import type { CostCenter, Department, User } from './types';
import type { CampusDetails } from './pages/OrganisationsPage';
import { organisationsApi } from './api/organisations';
<<<<<<< HEAD
import { SupplierOnboarding } from './pages/SupplierOnboardingPage';
=======
import { isApiConfigured } from './api/client';
 type Language = 'en' | 'lg' | 'sw';
>>>>>>> 6d240f08cc035c85223c148bfb9632b49c79fa93

export default function App() {
  return new URLSearchParams(window.location.search).has('supplierOnboarding') ? (
    <SupplierOnboarding />
  ) : (
    <AdminApp />
  );
}
function AdminApp() {
  const staffApi = useApiCollection<{
    id: number;
    name: string;
    email: string;
    roles: string[];
    status: string;
    initials: string;
  }>('/api/frontend/staff/');
  const assignUsers: User[] = staffApi.records.map((item) => ({
    id: String(item.id),
    name: item.name,
    email: item.email,
    role: item.roles.join(' + '),
    status:
      item.status === 'Active' ? 'Active' : item.status === 'Pending' ? 'Pending' : 'Inactive',
    initials: item.initials,
    time: '',
    color: 'purple',
  }));
  const [staffRevision, setStaffRevision] = useState(0);
  const [page, setPage] = useState('Dashboard');
  const [dark, setDark] = useState(true);
  const [sidebar, setSidebar] = useState(false);
  const [modal, setModal] = useState(false);
  const [procurementCreateRequest, setProcurementCreateRequest] = useState(0);
  const [workflowCreateRequest, setWorkflowCreateRequest] = useState(0);
  const [procurementSection, setProcurementSection] = useState('Catalogue');
  const [apiDepartments, setApiDepartments] = useState<Department[]>([]);
  const [apiDepartmentUsers, setApiDepartmentUsers] = useState<User[]>([]);
  const [departmentApiLoading, setDepartmentApiLoading] = useState(true);
  const [departmentApiError, setDepartmentApiError] = useState('');
  const costCenterApi = useApiCollection<CostCenter>('/api/frontend/cost-centers/');
  const campusApi = useApiCollection<CampusDetails & { id: string; name: string }>(
    '/api/frontend/campuses/',
  );
  const costCenters = costCenterApi.records.map((item) => ({
    ...item,
    ownerId: item.ownerId ?? '',
  }));
  const campusDetails: Record<string, CampusDetails> = Object.fromEntries(
    campusApi.records.map((item) => [item.name, { ...item, ownerId: item.ownerId ?? '' }]),
  );
  const { data, loading, error, days, setDays, setWorkspaceId, setRange, assignRole, reload } =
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
    const controller = new AbortController();
    let candidatesController: AbortController | null = null;
    const refreshCandidates = (event: Event) => {
      if ((event as CustomEvent<{ path: string }>).detail?.path !== '/api/frontend/staff/') return;
      candidatesController?.abort();
      const pending = new AbortController();
      candidatesController = pending;
      organisationsApi
        .loadDepartmentHeadCandidates(pending.signal)
        .then((records) => {
          if (!pending.signal.aborted) setApiDepartmentUsers(records);
        })
        .catch((reason: unknown) => {
          if (!pending.signal.aborted)
            setDepartmentApiError(
              reason instanceof Error ? reason.message : 'Unable to refresh department owners.',
            );
        });
    };
    window.addEventListener('greenhill:records-changed', refreshCandidates);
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
    return () => {
      controller.abort();
      candidatesController?.abort();
      window.removeEventListener('greenhill:records-changed', refreshCandidates);
    };
  }, []);

  const navigationItems = navigationForAccess(data?.profile.allowedPages);
  const canManageUsers = navigationItems.some((item) => item.label === 'Users & Permissions');

  function navigate(name: string) {
    const commonPages = ['Dashboard', 'Personal settings', 'Notifications', 'Log out'];
    if (!commonPages.includes(name) && !navigationItems.some((item) => item.label === name)) return;
    if (name === 'Procurement configuration') setProcurementSection('Catalogue');
    if (name === 'Dashboard') reload();
    setPage(name);
    setSidebar(false);
  }

  async function saveDepartment(department: Department) {
    const exists = apiDepartments.some((item) => item.id === department.id);
    const saved = await organisationsApi.saveDepartment(department, exists);
    setApiDepartments((current) =>
      exists
        ? current.map((item) => (item.id === saved.id ? saved : item))
        : [...current, saved].sort((left, right) => left.name.localeCompare(right.name)),
    );
    notify('Department saved successfully');
  }

  return (
<<<<<<< HEAD
    <AppShell
      dark={dark}
      sidebar={{ page, dark, sidebar, navigate, setSidebar, toggleTheme, items: navigationItems }}
      header={{
        data,
        navigate,
        openSidebar: () => setSidebar(true),
        action: canManageUsers ? (
          <button
            className="primary-button shell-header-action"
            disabled={!data || !assignUsers.length || !data.roles.length}
            onClick={() => setModal(true)}
          >
            <LuUserRoundPlus size={12} />
            Assign a role
          </button>
        ) : undefined,
      }}
      overlays={
        <>
          {modal && data && (
            <AssignRoleDialog
              users={assignUsers}
              roles={data.roles}
              onClose={() => setModal(false)}
              onAssign={async (userId, roleId) => {
                await assignRole(userId, roleId);
                staffApi.reload();
                setStaffRevision((value) => value + 1);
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
        </>
      }
    >
      <main className={`w-full px-4 pt-7 pb-6 ${page === 'Dashboard' ? '' : 'uniform-page'}`}>
        {page !== 'Dashboard' &&
          page !== 'Support & activity' &&
          page !== 'Users & Permissions' && (
=======
    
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
          {page !== 'Support & activity' && page !== 'Users & Permissions' && page !== 'System settings' && (
>>>>>>> 6d240f08cc035c85223c148bfb9632b49c79fa93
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

              {page !== 'Organisations' && page !== 'Support & activity' && (
                <button
                  className="primary-button inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={
                    page !== 'Procurement configuration' &&
                    page !== 'Workflow configuration' &&
                    (!data || !apiDepartmentUsers.length || !data.roles.length)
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
        {loading && !data ? (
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
            <DashboardPage
              data={data}
              days={days}
              onPeriodChange={setDays}
              onRangeChange={setRange}
              navigate={navigate}
              onWorkspaceChange={setWorkspaceId}
            />
          ) : page === 'Users & Permissions' ? (
            <UsersPermissionsPage key={staffRevision} onAssignRole={() => setModal(true)} />
          ) : (
<<<<<<< HEAD
            <ModulePage
              key={page}
              page={page}
              data={data}
              dark={dark}
              navigate={navigate}
              toggleTheme={toggleTheme}
              departments={apiDepartments}
              departmentUsers={apiDepartmentUsers}
              departmentApiLoading={
                departmentApiLoading || campusApi.loading || costCenterApi.loading
              }
              departmentApiError={departmentApiError || campusApi.error || costCenterApi.error}
              campuses={campusApi.records.map((item) => item.name)}
              costCenters={costCenters}
              saveCostCenter={async (costCenter) => {
                const saved = await costCenterApi.save(costCenter, {
                  ...costCenter,
                  ownerId: costCenter.ownerId || null,
                });
                if (!saved)
                  throw new Error(
                    'Cost centre could not be saved. Check its code, department and owner.',
                  );
                notify('Cost centre saved successfully');
              }}
              addCampus={() => campusApi.reload()}
              procurementCreateRequest={procurementCreateRequest}
              onProcurementSectionChange={setProcurementSection}
              workflowCreateRequest={workflowCreateRequest}
              saveDepartment={saveDepartment}
              campusDetails={campusDetails}
              saveCampusDetails={async (name, details) => {
                const id = campusApi.records.find((item) => item.name === name)?.id;
                const saved = await campusApi.save(
                  { ...details, name, id },
                  { ...details, name, ownerId: details.ownerId || null },
                );
                if (!saved) throw new Error('Campus could not be saved. Check its code and owner.');
                notify('Campus saved successfully');
              }}
              onSupportReplySent={() => {
                setPage('Support & activity');
                notify('Response sent successfully');
              }}
            />
          ))
        )}
        <footer>
          Greenhill Schools <span>Procurement Management System</span>
        </footer>
      </main>
    </AppShell>
=======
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
>>>>>>> 6d240f08cc035c85223c148bfb9632b49c79fa93
  );
}
