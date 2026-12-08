import { useState } from 'react';
import { LuChevronRight, LuDownload, LuFileText } from 'react-icons/lu';
import type { RequestFile, RequestLink } from '../../api/audit/workspace.ts';
import { Badge, Button } from '../../design-system/index.ts';
import { formatDate } from '../../lib/format/index.ts';
import { AuditNotice } from './auditorShared.tsx';
import { statusTone } from './auditorHelpers.ts';
import { downloadFile } from './issueFormatting.ts';

const LINK_LABELS: Record<string, string> = {
  rfq: 'RFQ',
  quote: 'Quote',
  purchase_order: 'Purchase order',
  goods_receipt: 'Goods received',
  sage_sync: 'SAGE sync',
  invoice: 'Invoice',
  payment: 'Payment',
};

/** A request's files, each with a download button. */
export function FileList({ files }: { files: RequestFile[] }) {
  const [error, setError] = useState('');
  if (!files.length) return <p className="auditor-text-muted m-0">No files.</p>;
  const download = async (file: RequestFile) => {
    setError('');
    try {
      await downloadFile(file.download_url, file.name);
    } catch {
      setError(`${file.name} could not be downloaded.`);
    }
  };
  return (
    <>
      {error && <AuditNotice>{error}</AuditNotice>}
      <ul className="auditor-rows">
        {files.map((file) => (
          <li key={`${file.source}-${file.id}`}>
            <span className="auditor-rows__icon">
              <LuFileText aria-hidden="true" />
            </span>
            <span className="auditor-rows__text">
              <strong>{file.name}</strong>
              <small>{file.uploaded_at ? formatDate(file.uploaded_at) : ''}</small>
            </span>
            <Button
              size="sm"
              variant="outline"
              iconStart={<LuDownload aria-hidden="true" />}
              onClick={() => void download(file)}
            >
              Download
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Records linked to a request (RFQ, order, invoice…). */
export function LinkList({ links }: { links: RequestLink[] }) {
  if (!links.length) return <p className="auditor-text-muted m-0">Nothing linked yet.</p>;
  return (
    <ul className="auditor-rows">
      {links.map((link) => (
        <li key={`${link.type}-${link.id}`}>
          <span className="auditor-rows__icon">
            <LuFileText aria-hidden="true" />
          </span>
          <span className="auditor-rows__text">
            <strong>{link.reference}</strong>
            <small>{LINK_LABELS[link.type] ?? link.type}</small>
          </span>
          <Badge tone={statusTone(link.status)}>{link.status}</Badge>
          <LuChevronRight className="text-muted" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}
