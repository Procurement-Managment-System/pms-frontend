import { useEffect, useState } from 'react';
import {
  parseRecordKey,
  recordKey,
  type AuditRecordRef,
  type ComplianceRequirement,
} from '../../api/audit/auditor.ts';
import { AuditOverviewPage } from './AuditOverviewPage.tsx';
import { AuditRecordDetailPage, type RecordTab } from './AuditRecordDetailPage.tsx';
import { AuditReportsPage } from './AuditReportsPage.tsx';
import { AuditTrailPage } from './AuditTrailPage.tsx';
import { ComplianceReviewPage } from './ComplianceReviewPage.tsx';
import { ExceptionsPage } from './ExceptionsPage.tsx';
import { FinancialRecordsPage } from './FinancialRecordsPage.tsx';
import { FindingFormPage, type FindingPrefill } from './FindingFormPage.tsx';
import { FindingsPage } from './FindingsPage.tsx';
import { FlagExceptionDialog } from './FlagExceptionDialog.tsx';
import { ProcurementRecordsPage } from './ProcurementRecordsPage.tsx';
import { SHELL_NAVIGATE_EVENT } from './auditorPages.ts';

const PAGE_TITLES: Record<string, string> = {
  'Audit overview': 'Audit overview',
  'Procurement records': 'Procurement records',
  'Financial records': 'Financial records',
  'Audit trail': 'Audit trail',
  'Compliance review': 'Compliance review',
  'Audit exceptions': 'Exceptions',
  'Audit findings': 'Findings',
  'Audit reports': 'Audit reports',
};

type RecordRef = Pick<AuditRecordRef, 'type' | 'id'>;

const RECORD_TABS: RecordTab[] = [
  'summary',
  'approvals',
  'financial',
  'documents',
  'compliance',
  'trail',
];

function recordFromAddress(): { record: RecordRef; tab: RecordTab } | null {
  const params = new URLSearchParams(window.location.search);
  const record = parseRecordKey(params.get('record'));
  if (!record) return null;
  const tab = params.get('tab') as RecordTab | null;
  return { record, tab: tab && RECORD_TABS.includes(tab) ? tab : 'summary' };
}

function writeAddress(record: RecordRef | null, tab: RecordTab | null, mode: 'push' | 'replace') {
  const url = new URL(window.location.href);
  if (record) url.searchParams.set('record', recordKey(record));
  else url.searchParams.delete('record');
  if (record && tab && tab !== 'summary') url.searchParams.set('tab', tab);
  else url.searchParams.delete('tab');
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (next === `${window.location.pathname}${window.location.search}${window.location.hash}`)
    return;
  window.history[mode === 'push' ? 'pushState' : 'replaceState'](window.history.state, '', next);
}

/**
 * Internal Auditor workspace. Procurement data is read-only; the only changes an auditor makes
 * are their own compliance results, exceptions, findings and reports.
 *
 * An open record lives in the address (`?record=requisition-1048&tab=approvals`), so Back,
 * refresh and shared links return to it.
 */
export function AuditorWorkspace({
  page,
  navigate,
  notify,
}: {
  page: string;
  navigate: (page: string) => void;
  notify: (message: string) => void;
}) {
  const [opened, setOpened] = useState(recordFromAddress);
  const [complianceRecord, setComplianceRecord] = useState<RecordRef | null>(null);
  const [findingForm, setFindingForm] = useState<{
    id: number | null;
    prefill?: FindingPrefill;
  } | null>(null);
  const [flagging, setFlagging] = useState<{
    record: AuditRecordRef | null;
    search: string;
    key: number;
  } | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const sync = () => setOpened(recordFromAddress());
    const backToList = () => {
      writeAddress(null, null, 'replace');
      setOpened(null);
      setFindingForm(null);
    };
    window.addEventListener('popstate', sync);
    window.addEventListener(SHELL_NAVIGATE_EVENT, backToList);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener(SHELL_NAVIGATE_EVENT, backToList);
    };
  }, []);

  // A different page never keeps another page's open record or form.
  const [shownPage, setShownPage] = useState(page);
  if (shownPage !== page) {
    setShownPage(page);
    setOpened(recordFromAddress());
    if (page !== 'Audit findings') setFindingForm(null);
  }

  const openRecord = (record: RecordRef, tab: RecordTab = 'summary') => {
    writeAddress(record, tab, 'push');
    setOpened({ record, tab });
    window.scrollTo?.({ top: 0 });
  };
  const closeRecord = () => {
    writeAddress(null, null, 'push');
    setOpened(null);
  };
  const flagException = (record: AuditRecordRef | null, search = '') =>
    setFlagging({ record, search, key: Date.now() });
  const recordFinding = (prefill: FindingPrefill) => {
    writeAddress(null, null, 'replace');
    setOpened(null);
    setFindingForm({ id: null, prefill });
    navigate('Audit findings');
  };
  const raiseFromCompliance = (record: AuditRecordRef, failed: ComplianceRequirement[]) =>
    recordFinding({
      records: [record],
      title: failed.length === 1 ? `${failed[0].requirement} – not met` : undefined,
      condition: failed
        .map(
          (item) =>
            `${item.requirement}${item.policy_reference ? ` (${item.policy_reference})` : ''}: ${item.note || 'not met'}`,
        )
        .join('\n'),
    });

  let content;
  if (opened) {
    content = (
      <AuditRecordDetailPage
        key={recordKey(opened.record)}
        record={opened.record}
        initialTab={opened.tab}
        backLabel={PAGE_TITLES[page] ?? 'Back'}
        onBack={closeRecord}
        onOpenRecord={(record) => openRecord(record)}
        onTabChange={(tab) => writeAddress(opened.record, tab, 'replace')}
        onFlagException={(record) => flagException(record)}
        onRecordFinding={(record) => recordFinding({ records: [record] })}
        onOpenCompliance={(record) => {
          setComplianceRecord(record);
          writeAddress(null, null, 'replace');
          setOpened(null);
          navigate('Compliance review');
        }}
      />
    );
  } else if (page === 'Audit findings' && findingForm) {
    content = (
      <FindingFormPage
        key={findingForm.id ?? 'new'}
        findingId={findingForm.id}
        prefill={findingForm.prefill}
        onCancel={() => setFindingForm(null)}
        onSaved={(message) => {
          setFindingForm(null);
          setRevision((value) => value + 1);
          notify(message);
        }}
      />
    );
  } else if (page === 'Procurement records') {
    content = <ProcurementRecordsPage onOpenRecord={openRecord} />;
  } else if (page === 'Financial records') {
    content = <FinancialRecordsPage onOpenRecord={(record) => openRecord(record, 'financial')} />;
  } else if (page === 'Audit trail') {
    content = <AuditTrailPage onFlagException={(search) => flagException(null, search)} />;
  } else if (page === 'Compliance review') {
    content = (
      <ComplianceReviewPage
        record={complianceRecord}
        onSelectRecord={setComplianceRecord}
        onClearRecord={() => setComplianceRecord(null)}
        onOpenRecord={(record) => openRecord(record)}
        onRaiseFinding={raiseFromCompliance}
        onSaved={notify}
      />
    );
  } else if (page === 'Audit exceptions') {
    content = (
      <ExceptionsPage
        revision={revision}
        onFlagException={() => flagException(null)}
        onOpenRecord={openRecord}
      />
    );
  } else if (page === 'Audit findings') {
    content = (
      <FindingsPage
        revision={revision}
        onNewFinding={() => setFindingForm({ id: null })}
        onOpenFinding={(id) => setFindingForm({ id })}
      />
    );
  } else if (page === 'Audit reports') {
    content = <AuditReportsPage onNotify={notify} />;
  } else {
    content = <AuditOverviewPage navigate={navigate} />;
  }

  return (
    <>
      {content}
      {flagging && (
        <FlagExceptionDialog
          key={flagging.key}
          open
          record={flagging.record}
          initialSearch={flagging.search}
          onClose={() => setFlagging(null)}
          onFlagged={(reference) => {
            setFlagging(null);
            setRevision((value) => value + 1);
            notify(`${reference} flagged for investigation`);
          }}
        />
      )}
    </>
  );
}
