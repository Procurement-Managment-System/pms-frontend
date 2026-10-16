import { request } from './api/client';
import { useApiCollection } from './hooks/useApiCollection';
import { useEffect, useState } from 'react';
import { LuCircleCheck, LuPlus, LuUserRoundPlus } from 'react-icons/lu';
import { AppShell } from './components/layout/AppShell';
import { navigationForAccess } from './config/navigation';
import { AssignRoleDialog } from './components/users/AssignRoleDialog';
import { DashboardPage } from './pages/DashboardPage';
import { DepartmentHeadWorkspace } from './pages/DepartmentHeadWorkspace';
import { ModulePage } from './pages/ModulePage';
import UsersPermissionsPage from './pages/Users&Permissions';
// import NotificationsPage from './pages/NotificationsPage';
import { PersonalSettingsPage } from './pages/PersonalSettings';
import { useDashboard } from './hooks/useDashboard';
import { useToast } from './hooks/useToast';
import type { CostCenter, Department, User } from './types';
import type { CampusDetails } from './pages/OrganisationsPage';
import { organisationsApi } from './api/organisations';
import { SupplierOnboarding } from './pages/SupplierOnboardingPage';
type Language = 'en' | 'lg' | 'sw';

export default function App() {
  const supplierOnboarding = new URLSearchParams(
    window.location.search,
  ).has('supplierOnboarding');

  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [sessionError, setSessionError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (supplierOnboarding) return;

    const controller = new AbortController();

    setAuthenticated(null);
    setSessionError('');

    request<{ authenticated: boolean }>('/auth/session/', {
      signal: controller.signal,
    })
      .then((session) => {
        if (!controller.signal.aborted) {
          setAuthenticated(session.authenticated);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setSessionError(
            error instanceof Error
              ? error.message
              : 'Unable to check your session.',
          );
        }
      });

    const onSessionExpired = () => setAuthenticated(false);
    window.addEventListener('greenhill:session-expired', onSessionExpired);

    return () => {
      controller.abort();
      window.removeEventListener(
        'greenhill:session-expired',
        onSessionExpired,
      );
    };
  }, [supplierOnboarding, attempt]);

  if (supplierOnboarding) return <SupplierOnboarding />;

  if (sessionError) {
    return (
      <main className="p-8">
        <h1>Unable to connect to PMS</h1>
        <p>{sessionError}</p>
        <button
          className="primary-button"
          onClick={() => setAttempt((value) => value + 1)}
        >
          Try again
        </button>
      </main>
    );
  }

  if (authenticated === null) {
    return <main className="p-8">Checking your session...</main>;
  }

  if (!authenticated) {
    const authPortalUrl =
      import.meta.env.VITE_AUTH_PORTAL_URL?.trim() ||
      'https://greenhill-auth-frontend2.onrender.com';

    return (
      <main className="p-8">
        <h1>Green Hill Procurement</h1>
        <p>Continue to Green Hill sign-in to access your workspace.</p>
        <a className="primary-button" href={authPortalUrl}>
          Continue to Green Hill
        </a>
      </main>
    );
  }

  if (window.location.pathname.startsWith('/department-head')) {
    return <DepartmentHeadWorkspace />;
  }

  return <AdminApp />;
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
        if (name === 'Log out') {
      void request('/auth/logout/', { method: 'POST' })
        .then(() => {
          window.location.reload();
        })
        .catch((error: unknown) => {
          notify(
            error instanceof Error
              ? error.message
              : 'Unable to sign out. Please try again.',
          );
        });
      return;
    }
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
          page !== 'Users & Permissions' &&
          page !== 'System settings' &&
          page !== 'Personal settings' && (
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
          ) : page === 'Personal settings' ? (
            <PersonalSettingsPage
              dark={dark}
              onToggleTheme={toggleTheme}
              language={language}
              onLanguageChange={setLanguage}
              currentUser={data.users[0]}
              onManageAccess={() => setModal(true)}
            />
          ) : page === 'Users & Permissions' ? (
            <UsersPermissionsPage key={staffRevision} onAssignRole={() => setModal(true)} />
          ) : (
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
              onSystemSettingsSaved={notify}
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
  );
}
