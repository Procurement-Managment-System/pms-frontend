import { useRef } from 'react';
import { LuChevronDown, LuDownload, LuUpload } from 'react-icons/lu';
import { Switch } from '../../../design-system/index.ts';

const TEMPLATE =
  'data:text/csv;charset=utf-8,Category%2CItem%2CUnit%2CType%2CCategories%2CSchool%20types%2CDescription%2CSchool%2CDepartment%0A';

/** Import actions in one menu: upload a file, download the template, and the matching option. */
export function CatalogueImportMenu({
  busy,
  updateExisting,
  onUpdateExisting,
  onFile,
}: {
  busy: boolean;
  updateExisting: boolean;
  onUpdateExisting: (value: boolean) => void;
  onFile: (file: File) => void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={menu} className="catalogue-admin-menu">
      <summary className="catalogue-admin-menu-button">
        <LuUpload size={16} aria-hidden="true" /> Import
        <LuChevronDown size={15} aria-hidden="true" />
      </summary>
      <div className="catalogue-admin-menu-panel">
        <label className="catalogue-admin-menu-item" data-disabled={busy || undefined}>
          <LuUpload size={16} aria-hidden="true" />
          <span>
            <strong>Upload a file</strong>
            Excel, CSV, Word or PDF · up to 10 MB and 2,000 rows
          </span>
          <input
            className="sr-only"
            type="file"
            accept=".csv,.xlsx,.docx,.pdf"
            disabled={busy}
            onChange={(event) => {
              const upload = event.target.files?.[0];
              event.target.value = '';
              if (!upload) return;
              if (menu.current) menu.current.open = false;
              onFile(upload);
            }}
          />
        </label>
        <a className="catalogue-admin-menu-item" download="catalogue-headers.csv" href={TEMPLATE}>
          <LuDownload size={16} aria-hidden="true" />
          <span>
            <strong>Download template</strong>
            Category and Item are required. Leave Item blank to add a category only.
          </span>
        </a>
        <Switch
          className="catalogue-admin-menu-switch"
          checked={updateExisting}
          disabled={busy}
          onCheckedChange={onUpdateExisting}
          label="Update matching items"
          description="Rows that match a published item change it instead of being skipped."
        />
      </div>
    </details>
  );
}
