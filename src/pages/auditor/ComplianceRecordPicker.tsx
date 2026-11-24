import { useState } from 'react';
import { LuChevronRight, LuFileText } from 'react-icons/lu';
import { auditorApi, recordTypeLabel, type AuditRecordRef } from '../../api/audit/auditor.ts';
import { DashboardPanel, SearchInput } from '../../design-system/index.ts';
import { AuditorFrame } from './auditorShared.tsx';
import { useAuditResource } from './auditorHelpers.ts';

export function RecordPicker({
  onSelect,
}: {
  onSelect: (record: Pick<AuditRecordRef, 'type' | 'id'>) => void;
}) {
  const [search, setSearch] = useState('');
  const records = useAuditResource(
    (signal) => auditorApi.records({ search: search.trim(), page: 1, page_size: 8 }, signal),
    [search.trim()],
    'procurement records',
  );
  return (
    <AuditorFrame
      title="Compliance review"
      description="Choose a record to check against the applicable requirements."
    >
      <DashboardPanel title="Choose a record">
        <SearchInput
          value={search}
          onValueChange={setSearch}
          placeholder="Search by reference, item or supplier…"
          aria-label="Search records to review"
        />
        <div className="auditor-list mt-4">
          {records.error ? (
            <p className="auditor-empty">{records.error}</p>
          ) : records.loading ? (
            <p className="auditor-empty" role="status">
              Loading records…
            </p>
          ) : records.data?.results.length ? (
            records.data.results.map((item) => (
              <button
                key={`${item.type}-${item.id}`}
                type="button"
                className="auditor-list-row"
                onClick={() => onSelect(item)}
              >
                <span className="auditor-icon">
                  <LuFileText aria-hidden="true" />
                </span>
                <span>
                  <strong>
                    {item.reference} · {item.title}
                  </strong>
                  <small>
                    {recordTypeLabel(item.type)}
                    {item.school ? ` · ${item.school}` : ''}
                  </small>
                </span>
                <LuChevronRight aria-hidden="true" />
              </button>
            ))
          ) : (
            <p className="auditor-empty">No records match this search.</p>
          )}
        </div>
      </DashboardPanel>
    </AuditorFrame>
  );
}
