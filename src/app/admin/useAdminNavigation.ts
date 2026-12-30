import { useEffect, useState } from 'react';
import type { AccessProfile } from '../../access/roleProfiles.ts';
import { can, roleProfileOptions } from '../../access/roleProfiles.ts';
import type { useRolePreview } from '../../access/useRolePreview.ts';
import { normalizeConfigurationPage } from '../../data/system-admin/navigation.ts';
import type { SourcingDraftRoute } from '../../pages/SourcingDraftsPage.tsx';
import { logout } from '../../services/logout.ts';
import { pageForPath, pathForPage } from '../routes/pagePaths.ts';

export interface AdminNavigationOptions {
  access: AccessProfile;
  rolePreview: ReturnType<typeof useRolePreview>;
  /** Refreshes the admin dashboard data (called when opening Dashboard). */
  reload: () => void;
  notify: (message: string, type?: 'success' | 'error') => void;
  /** Closes the sidebar on small screens after navigating. */
  closeSidebar: () => void;
}

/**
 * The main app's navigation (moved unchanged from AdminApp in Phase 3c-2): which page is shown,
 * which request, delivery or sourcing draft is open, Back/Forward handling, keeping the address
 * in step with the page (Phase 3b), and the functions pages call to move around.
 */
export function useAdminNavigation({
  access,
  rolePreview,
  reload,
  notify,
  closeSidebar,
}: AdminNavigationOptions) {
  const isBoard = access.id === 'board-member';
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(() => {
    if (!isBoard && !access.pages.includes('Requests')) return null;
    const value = new URLSearchParams(window.location.search).get('requestId');
    return value && /^\d+$/.test(value) ? Number(value) : null;
  });
  const [selectedDeliveryRequisitionId, setSelectedDeliveryRequisitionId] = useState<number | null>(
    () => {
      if (!access.pages.includes('Requests')) return null;
      const value = new URLSearchParams(window.location.search).get('deliveryRequisitionId');
      return value && /^\d+$/.test(value) ? Number(value) : null;
    },
  );
  const [page, setPage] = useState(() => {
    const requisitionPath = /^\/requisitions\/(?:new|\d+\/edit)$/.test(window.location.pathname);
    if (requisitionPath && can(access, 'createRequisition')) return 'Create Requisition';
    const hasRequest =
      new URLSearchParams(window.location.search).has('requestId') ||
      new URLSearchParams(window.location.search).has('deliveryRequisitionId');
    if (hasRequest && access.pages.includes('Requests')) return 'Requests';
    if (window.location.pathname === '/drafts' && access.pages.includes('My Drafts'))
      return 'My Drafts';
    // Phase 3b: every page has its own address (src/app/routes/pagePaths.ts).
    if (window.location.pathname !== '/') {
      const pathPage = pageForPath(window.location.pathname, access.pages, access.landingPage);
      if (pathPage) return pathPage;
    }
    const historyPage = window.history.state?.appPage;
    if (typeof historyPage === 'string' && access.pages.includes(historyPage)) return historyPage;
    return access.landingPage;
  });

  const [approvalRequestId, setApprovalRequestId] = useState<number | null>(null);
  const [configurationChangeId, setConfigurationChangeId] = useState<string | null>(null);
  const [sourcingDraftId, setSourcingDraftId] = useState<number | null>(null);
  const [sourcingDraftRoute, setSourcingDraftRoute] = useState<SourcingDraftRoute | null>(null);
  const [procurementSection, setProcurementSection] = useState('Catalogue');
  const [procurementWorkflowStage, setProcurementWorkflowStage] = useState<string | null>(null);
  /** The requisition a stage link was opened for, so Bid Evaluation opens that one. */
  const [procurementRequisitionId, setProcurementRequisitionId] = useState<number | null>(null);

  useEffect(() => {
    const handleHistoryNavigation = () => {
      const params = new URLSearchParams(window.location.search);
      const value = params.get('requestId');
      const canViewRequests = access.pages.includes('Requests');
      setSelectedRequestId((canViewRequests || isBoard) && value && /^\d+$/.test(value) ? Number(value) : null);
      const deliveryValue = params.get('deliveryRequisitionId');
      setSelectedDeliveryRequisitionId(
        canViewRequests && deliveryValue && /^\d+$/.test(deliveryValue)
          ? Number(deliveryValue)
          : null,
      );
      if (
        /^\/requisitions\/(?:new|\d+\/edit)$/.test(window.location.pathname) &&
        can(access, 'createRequisition')
      )
        setPage('Create Requisition');
      else if (window.location.pathname === '/drafts' && access.pages.includes('My Drafts'))
        setPage('My Drafts');
      else if ((value || deliveryValue) && canViewRequests) setPage('Requests');
      else if ((value || deliveryValue) && !isBoard) setPage(access.landingPage);
      else if (
        window.location.pathname !== '/' &&
        pageForPath(window.location.pathname, access.pages, access.landingPage)
      )
        setPage(pageForPath(window.location.pathname, access.pages, access.landingPage) as string);
      else if (typeof window.history.state?.appPage === 'string') {
        const destination = normalizeConfigurationPage(window.history.state.appPage as string);
        setPage(access.pages.includes(destination) ? destination : access.landingPage);
      } else setPage(access.landingPage);
      setSourcingDraftId(
        typeof window.history.state?.sourcingDraftId === 'number'
          ? window.history.state.sourcingDraftId
          : null,
      );
    };
    window.addEventListener('popstate', handleHistoryNavigation);
    return () => window.removeEventListener('popstate', handleHistoryNavigation);
  }, [access, isBoard]);

  // An address this role can't open shows the landing page (as before Phase 3b); make the
  // address bar match what is shown. Runs once, on first load.
  useEffect(() => {
    const path = window.location.pathname;
    const handledElsewhere =
      path === '/' || path === '/drafts' || /^\/requisitions\/(?:new|\d+\/edit)$/.test(path);
    if (handledElsewhere || pageForPath(path, access.pages, access.landingPage)) return;
    const shown = page === access.landingPage ? '/' : (pathForPage(page) ?? '/');
    window.history.replaceState(
      window.history.state,
      '',
      `${shown}${window.location.search}${window.location.hash}`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first load only
  }, []);

  function selectPreviewRole(roleId: (typeof roleProfileOptions)[number]['id']) {
    const nextProfile = roleProfileOptions.find((profile) => profile.id === roleId);
    if (!nextProfile) return;
    rolePreview.selectRole(roleId);
    setPage(nextProfile.landingPage);
    setSelectedRequestId(null);
    setSelectedDeliveryRequisitionId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('requestId');
    url.searchParams.delete('deliveryRequisitionId');
    url.searchParams.delete('contractId');
    if (url.searchParams.has('previewRole')) url.searchParams.set('previewRole', roleId);
    // The new role may not have the current page: start it at its landing page.
    url.pathname = '/';
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  }

  function navigate(name: string) {
    if (name === 'Create Requisition' && can(access, 'createRequisition')) {
      openNewRequisition();
      return;
    }
    const quotationShortcut = name === 'Requisitions:Quotations';
    const destination = normalizeConfigurationPage(quotationShortcut ? 'Requisitions' : name);
    if (destination === 'Log out') {
      void logout().catch((error: unknown) => {
        notify(
          error instanceof Error ? error.message : 'Unable to sign out. Please try again.',
          'error',
        );
      });
      return;
    }
    if (
      !access.pages.includes(destination) &&
      !(destination === 'Other request' && can(access, 'createRequisition'))
    )
      return;
    if (
      access.id === 'contract-officer' &&
      destination === page &&
      new URLSearchParams(window.location.search).has('contractId')
    ) {
      const contractUrl = new URL(window.location.href);
      contractUrl.searchParams.delete('contractId');
      window.history.pushState(
        { appPage: destination },
        '',
        contractUrl.pathname + contractUrl.search,
      );
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
    const nextSourcingDraftId = destination === 'Sourcing & RFQs' ? sourcingDraftId : null;
    const alreadyThere =
      destination === page &&
      pageForPath(window.location.pathname, access.pages, access.landingPage) === destination;
    if (!alreadyThere) {
      // Phase 3b: the page's own address, so refresh keeps the page and links can be shared.
      const nextPath = pathForPage(destination) ?? '/';
      window.history.pushState(
        { appPage: destination, sourcingDraftId: nextSourcingDraftId },
        '',
        access.id === 'contract-officer' &&
          new URLSearchParams(window.location.search).has('contractPreview')
          ? `${nextPath}?contractPreview=${new URLSearchParams(window.location.search).get('contractPreview') === 'off' ? 'off' : 'on'}`
          : nextPath,
      );
    }
    if (destination !== 'Sourcing & RFQs') setSourcingDraftId(null);
    if (destination === 'My Drafts' && page !== 'Sourcing & RFQs') setSourcingDraftRoute(null);
    setProcurementWorkflowStage(quotationShortcut ? 'Quotations' : null);
    setProcurementRequisitionId(null);
    if (destination === 'Procurement configuration') setProcurementSection('Catalogue');
    if (destination === 'Dashboard') reload();
    if (selectedRequestId !== null) {
      const url = new URL(window.location.href);
      url.searchParams.delete('requestId');
      url.searchParams.delete('deliveryRequisitionId');
      window.history.replaceState(
        { ...window.history.state, appPage: destination },
        '',
        `${url.pathname}${url.search}${url.hash}`,
      );
      setSelectedRequestId(null);
    }
    if (selectedDeliveryRequisitionId !== null) {
      const url = new URL(window.location.href);
      url.searchParams.delete('deliveryRequisitionId');
      window.history.replaceState(
        { ...window.history.state, appPage: destination },
        '',
        `${url.pathname}${url.search}${url.hash}`,
      );
      setSelectedDeliveryRequisitionId(null);
    }
    setPage(destination);
    closeSidebar();
  }

  function openConfigurationChange(id: string) {
    setConfigurationChangeId(id);
    navigate('Configuration approvals');
  }

  function navigateProcurementStage(stage: string, requisitionId?: number) {
    const destinations: Record<string, string> = {
      Requisition: 'Requisitions',
      Method: 'Requisitions',
      Sourcing: 'Sourcing & RFQs',
      Quotations: 'Supplier Quotations',
      Evaluation: 'Supplier Evaluation',
      Committee: 'Bid Evaluation',
      Award: 'Bid Evaluation',
      Direct: 'Purchase Orders',
      Review: 'Bid Evaluation',
      PO: 'Purchase Orders',
      Delivery: 'Purchase Order Tracking',
      GRN: 'Deliveries',
    };
    const destination = destinations[stage];
    if (!destination) return;
    navigate(destination);
    // Bid Evaluation hosts the committee and the award; open the matching tab directly.
    if (['Award', 'Committee', 'Review', 'Direct'].includes(stage)) {
      setProcurementWorkflowStage(stage);
      setProcurementRequisitionId(requisitionId ?? null);
    }
  }

  function openRequest(id: number) {
    window.history.replaceState({ appPage: page }, '', window.location.href);
    const url = new URL(window.location.href);
    url.searchParams.set('requestId', String(id));
    url.searchParams.delete('deliveryRequisitionId');
    window.history.pushState(
      { requestDetails: true, appPage: isBoard ? page : 'Requests' },
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    setSelectedDeliveryRequisitionId(null);
    setSelectedRequestId(id);
  }

  function openBudgetApprovalRequest(id: number) {
    if (access.id !== 'budget-holder') {
      openRequest(id);
      return;
    }
    setSelectedRequestId(null);
    setSelectedDeliveryRequisitionId(null);
    setApprovalRequestId(id);
    navigate('Approval queue');
  }

  function openNewRequisition() {
    window.history.replaceState({ appPage: page }, '', window.location.href);
    window.history.pushState({ requisitionPage: true, appPage: page }, '', '/requisitions/new');
    setPage('Create Requisition');
    closeSidebar();
  }

  function openDraft(draftId: number, entry?: 'review') {
    window.history.replaceState({ appPage: page }, '', window.location.href);
    window.history.pushState(
      { requisitionPage: true, appPage: page },
      '',
      `/requisitions/${draftId}/edit${entry === 'review' ? '?step=review' : ''}`,
    );
    setPage('Create Requisition');
  }

  function openReturnedRequisition(requisitionId: number) {
    window.history.replaceState({ appPage: page }, '', window.location.href);
    window.history.pushState(
      { requisitionPage: true, appPage: page },
      '',
      `/requisitions/${requisitionId}/edit`,
    );
    setPage('Create Requisition');
  }

  function closeRequisitionPage() {
    if (/^\/requisitions\/(?:new|\d+\/edit)$/.test(window.location.pathname)) {
      if (window.history.state?.requisitionPage) window.history.back();
      else navigate('My Drafts');
    }
  }

  function openDelivery(requisitionId: number) {
    if (access.id === 'store-manager') {
      navigate('Goods Received Notes');
      return;
    }
    window.history.replaceState({ appPage: page }, '', window.location.href);
    const url = new URL(window.location.href);
    url.searchParams.delete('requestId');
    url.searchParams.set('deliveryRequisitionId', String(requisitionId));
    window.history.pushState(
      { deliveryDetails: true, appPage: 'Requests' },
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    setSelectedRequestId(null);
    setSelectedDeliveryRequisitionId(requisitionId);
    setPage('Requests');
    closeSidebar();
  }

  function returnToRequests() {
    if (window.history.state?.requestDetails || window.history.state?.deliveryDetails) {
      window.history.back();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('requestId');
    url.searchParams.delete('deliveryRequisitionId');
    window.history.replaceState(
      { ...window.history.state, appPage: isBoard ? page : 'Requests' },
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    setSelectedRequestId(null);
    setSelectedDeliveryRequisitionId(null);
  }

  return {
    selectedRequestId,
    setSelectedRequestId,
    selectedDeliveryRequisitionId,
    setSelectedDeliveryRequisitionId,
    page,
    setPage,
    approvalRequestId,
    setApprovalRequestId,
    configurationChangeId,
    setConfigurationChangeId,
    sourcingDraftId,
    setSourcingDraftId,
    sourcingDraftRoute,
    setSourcingDraftRoute,
    procurementSection,
    setProcurementSection,
    procurementWorkflowStage,
    setProcurementWorkflowStage,
    procurementRequisitionId,
    selectPreviewRole,
    navigate,
    openConfigurationChange,
    navigateProcurementStage,
    openRequest,
    openBudgetApprovalRequest,
    openNewRequisition,
    openDraft,
    openReturnedRequisition,
    closeRequisitionPage,
    openDelivery,
    returnToRequests,
  };
}
