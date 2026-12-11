import type { ReactNode } from 'react';
import { LuInfo, LuPlus } from 'react-icons/lu';
import { Button, Drawer } from '../../../design-system/index.ts';
import { CataloguePreviewItem } from '../CataloguePreviewItem.tsx';
import type { CatalogueRow } from './types.ts';

/** Side panel with the full item form for one or more catalogue rows. */
export function CatalogueRowsDrawer({
  open,
  title,
  description,
  rows,
  onChange,
  onRemove,
  onAdd,
  onClose,
  footer,
  reviewerCategories = [],
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  /** Rows to show, with their position in the full list of rows. */
  rows: { row: CatalogueRow; index: number }[];
  onChange: (index: number, patch: Partial<CatalogueRow>) => void;
  onRemove: (index: number) => void;
  onAdd?: () => void;
  onClose: () => void;
  footer: ReactNode;
  reviewerCategories?: { id: number; name: string }[];
}) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      size="lg"
      title={title}
      description={description}
      footer={footer}
    >
      <div className="catalogue-admin-drawer-body">
        <p className="catalogue-admin-info">
          <LuInfo size={17} aria-hidden="true" />
          <span>
            <strong>Changes go to Finance before they are published.</strong>
            Requesters keep seeing the current catalogue until Finance approves.
          </span>
        </p>
        {rows.map(({ row, index }) => (
          <CataloguePreviewItem
            key={index}
            row={row}
            number={index + 1}
            onChange={(patch) => onChange(index, patch)}
            onRemove={() => onRemove(index)}
            startEditing
            reviewerCategories={reviewerCategories}
          />
        ))}
        {onAdd && (
          <Button
            variant="outline"
            size="sm"
            className="justify-self-start"
            iconStart={<LuPlus size={14} />}
            onClick={onAdd}
          >
            Add another item
          </Button>
        )}
      </div>
    </Drawer>
  );
}
