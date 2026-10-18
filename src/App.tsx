import { emptyDashboard } from './data/emptyDashboard';
import { request } from './api/client';
import { useApiCollection } from './hooks/useApiCollection';
import { useEffect, useState } from 'react';
import { LuCircleCheck, LuPlus } from 'react-icons/lu';
import { AppShell } from './components/layout/AppShell';
import { navigationForAccess } from './config/navigation';
import { DashboardPage } from './pages/DashboardPage';
import { DepartmentHeadWorkspace } from './pages/DepartmentHeadWorkspace';
import { ModulePage } from './pages/ModulePage';
import UsersPermissionsPage from './pages/Users&Permissions';
import { CreateRequisitionModal } from './components/Requisitions/CreateRequisitionModal';
import { PersonalSettingsPage } from './pages/PersonalSettings';
import { useDashboard } from './hooks/useDashboard';
import { useToast } from './hooks/useToast';
import type { CostCenter, Department, User } from './types';
import type { CampusDetails } from './pages/OrganisationsPage';
import { organisationsApi } from './api/organisations';
import { SupplierOnboarding } from './pages/SupplierOnboardingPage';
import { NonCatalogueRequestPage } from './components/purchase/NonCatalogueRequestPage';
import DraftsPage from './pages/DraftsPage';
import { saveDraftSnapshot } from './data/draftStorage';
type Language = 'en' | 'lg' | 'sw';

export default function App() {
  const supplierOnboarding = new URLSearchParams(window.location.search).has('supplierOnboarding');

  if (supplierOnboarding) return <SupplierOnboarding />;

  if (window.location.pathname.startsWith('/non-catalogue-request')) {
    return <NonCatalogueRequestPage />;
  }

  if (window.location.pathname.startsWith('/department-head')) {
    return <DepartmentHeadWorkspace />;
  }

  return <AdminApp />;
}

function AssignRoleDialog({
  users,
  roles,
  onClose,
  onAssign,
}: {
  users: unknown[];
  roles: unknown[];
  onClose: () => void;
  onAssign: (userId: string, roleId: string) => Promise<void>;
}) {
  const asRecord = (value: unknown): Record<string, unknown> =>
    value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const [userId, setUserId] = useState(() => String(asRecord(users[0]).id ?? ''));
  const [roleId, setRoleId] = useState(() => String(asRecord(roles[0]).id ?? ''));

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="card" role="dialog" aria-modal="true" aria-labelledby="assign-role-title">
        <h2 id="assign-role-title">Assign a role</h2>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void onAssign(userId, roleId);
          }}
        >
          <label>
            User
            <select value={userId} onChange={(event) => setUserId(event.target.value)} required>
              {users.map((user, index) => {
                const record = asRecord(user);
                const id = String(record.id ?? '');
                const label = record.fullName ?? record.name ?? record.email ?? id;
                return <option key={id || index} value={id}>{String(label)}</option>;
              })}
            </select>
          </label>
          <label>
            Role
            <select value={roleId} onChange={(event) => setRoleId(event.target.value)} required>
              {roles.map((role, index) => {
                const record = asRecord(role);
                const id = String(record.id ?? '');
                return <option key={id || index} value={id}>{String(record.name ?? record.label ?? id)}</option>;
              })}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button" disabled={!userId || !roleId}>Assign role</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function AdminApp() {
  const [page, setPage] = useState(() =>
    window.location.pathname === '/drafts' ? 'My Drafts' : 'Dashboard',
  );
  const [dark, setDark] = useState(true);
  const [sidebar, setSidebar] = useState(false);
  const [modal, setModal] = useState(false);
  const [requisitionModalOpen, setRequisitionModalOpen] = useState(false);
  const [procurementCreateRequest, setProcurementCreateRequest] = useState(0);
  const [workflowCreateRequest, setWorkflowCreateRequest] = useState(0);
  const [procurementSection, setProcurementSection] = useState('Catalogue');
  const [apiDepartments, setApiDepartments] = useState<Department[]>([]);
  const [apiDepartmentUsers, setApiDepartmentUsers] = useState<User[]>([]);
  const [departmentApiLoading, setDepartmentApiLoading] = useState(true);
  const [departmentApiError, setDepartmentApiError] = useState('');
  const costCenterApi = useApiCollection<CostCenter>('/api/frontend/cost-centers/');
  const staffApi = useApiCollection<User>('/api/frontend/staff/');
  const assignUsers = staffApi.records;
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
  const {
    data: loadedData,
    loading,
    error,
    days,
    setDays,
    setWorkspaceId,
    setRange,
    reload,
  } = useDashboard();
  const data = loadedData ?? emptyDashboard;
  const { toast, notify } = useToast();
  const toggleTheme = () => setDark((current) => !current);

  useEffect(() => {
    const restoreRoute = () =>
      setPage(window.location.pathname === '/drafts' ? 'My Drafts' : 'Dashboard');
    window.addEventListener('popstate', restoreRoute);
    return () => window.removeEventListener('popstate', restoreRoute);
  }, []);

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

  const navigationItems = navigationForAccess();

  async function assignRole(userId: string, roleId: string) {
    await request('/api/frontend/roles/assign/', {
      method: 'POST',
      body: JSON.stringify({ userId, roleId }),
    });
  }

  function navigate(name: string) {
    if (name === 'Log out') {
      void request('/auth/logout/', { method: 'POST' })
        .then(() => {
          window.location.assign(
            import.meta.env.VITE_AUTH_PORTAL_URL?.trim() ||
              'https://greenhill-auth-frontend2.onrender.com',
          );
        })
        .catch((error: unknown) => {
          notify(error instanceof Error ? error.message : 'Unable to sign out. Please try again.');
        });
      return;
    }
    const commonPages = ['Dashboard', 'My Drafts', 'Personal settings', 'Notifications', 'Log out'];
    if (!commonPages.includes(name) && !navigationItems.some((item) => item.label === name)) return;
    if (name === 'Procurement configuration') setProcurementSection('Catalogue');
    if (name === 'Dashboard') reload();
    if (name === 'My Drafts') window.history.pushState(null, '', '/drafts');
    else if (window.location.pathname === '/drafts') window.history.pushState(null, '', '/');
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
      sidebar={{
        page,
        dark,
        sidebar,
        navigate,
        setSidebar,
        toggleTheme,
        items: navigationItems,
      }}
      header={{
        data,
        navigate,
        openSidebar: () => setSidebar(true),
        action: (
          <button
            type="button"
            className="primary-button whitespace-nowrap !px-4 !py-2 !text-[9px]"
            onClick={() => setRequisitionModalOpen(true)}
          >
            Create request
          </button>
        ),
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
                setModal(false);
                notify('Role assigned successfully');
              }}
            />
          )}
          {requisitionModalOpen && (
            <CreateRequisitionModal
              onClose={() => setRequisitionModalOpen(false)}
              onDraftSaved={async (form, draftId) => {
                const ownerKey = `${data.profile.name}:${data.profile.initials}`;
                await saveDraftSnapshot(ownerKey, draftId, form);
                notify('Draft saved successfully');
                setRequisitionModalOpen(false);
                navigate('My Drafts');
              }}
            />
          )}
          feature/requisitions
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
          page !== 'Personal settings' &&
          page !== 'Notifications' && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1>{page}</h1>
                <p>
                  {page === 'Procurement configuration'
                    ? 'Maintain catalogue records, categories and registered suppliers.'
                    : page === 'Workflow configuration'
                      ? 'Define who approves each purchase, in which order and within what scope.'
                      : page === 'Organisations'
                        ? 'Manage campuses, departments, cost centre codes and accountable owners.'
                        : 'Manage your school administration workspace.'}
                </p>
              </div>

              {(page === 'Procurement configuration' || page === 'Workflow configuration') && (
                <button
                  className="primary-button inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={
                    page !== 'Procurement configuration' &&
                    page !== 'Workflow configuration' &&
                    !data
                  }
                  onClick={() =>
                    page === 'Procurement configuration'
                      ? setProcurementCreateRequest((request) => request + 1)
                      : page === 'Workflow configuration'
                        ? setWorkflowCreateRequest((request) => request + 1)
                        : undefined
                  }
                >
                  {page === 'Procurement configuration' || page === 'Workflow configuration' ? (
                    <LuPlus size={18} aria-hidden="true" />
                  ) : (
                    <LuPlus size={18} aria-hidden="true" />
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
        {(loading || error) && (
          <section className="card mb-4" role="status">
            <p>
              {loading
                ? 'Loading live workspace data...'
                : `Live data unavailable: ${error} No records are displayed until the connection is restored.`}
            </p>
            {error && (
              <button type="button" className="primary-button" onClick={reload}>
                Retry connection
              </button>
            )}
          </section>
        )}
        {page === 'Dashboard' ? (
          <DashboardPage
            data={data}
            days={days}
            onPeriodChange={setDays}
            onRangeChange={setRange}
            navigate={navigate}
            onWorkspaceChange={setWorkspaceId}
          />
        ) : page === 'My Drafts' ? (
          <DraftsPage ownerKey={`${data.profile.name}:${data.profile.initials}`} />
        ) : page === 'Personal settings' ? (
          <PersonalSettingsPage
            dark={dark}
            onToggleTheme={toggleTheme}
            language={language}
            onLanguageChange={setLanguage}
            currentUser={{ fullName: data.profile.name }}
            onManageAccess={() =>
              window.location.assign(
                import.meta.env.VITE_AUTH_PORTAL_URL?.trim() ||
                  'https://greenhill-auth-frontend2.onrender.com',
              )
            }
          />
        ) : page === 'Users & Permissions' ? (
          <UsersPermissionsPage onAssignRole={() => setModal(true)} />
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
        )}
        <footer>
          Greenhill Schools <span>Procurement Management System</span>
        </footer>
      </main>
    </AppShell>
  );
}
