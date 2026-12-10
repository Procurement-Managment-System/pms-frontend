import { useMemo, useState } from 'react';
import { LuPlus, LuRefreshCw, LuSend } from 'react-icons/lu';
import {
  Button,
  IconButton,
  PageHeader,
  Tabs,
  Toast,
  ToastRegion,
} from '../../../design-system/index.ts';
import { catalogueCategories } from '../../../utils/catalogueCategories.ts';
import { CatalogueCategoriesTab } from './CatalogueCategoriesTab.tsx';
import { CatalogueImportMenu } from './CatalogueImportMenu.tsx';
import { CatalogueImportReview } from './CatalogueImportReview.tsx';
import { CatalogueItemsTab } from './CatalogueItemsTab.tsx';
import { CatalogueRowsDrawer } from './CatalogueRowsDrawer.tsx';
import { CatalogueSubmissionsTab } from './CatalogueSubmissionsTab.tsx';
import { ReviewerCategoriesTab } from './ReviewerCategoriesTab.tsx';
import {
  checkRow,
  pendingItemIds,
  type CatalogueCategory,
  type CatalogueItem,
  type CatalogueRow,
  type CatalogueSubmission,
  type ReviewerCategoryOption,
} from './types.ts';
import './catalogueAdmin.css';

type Tab = 'items' | 'categories' | 'reviewer-categories' | 'submissions';
const ALL = 'all';

export interface CatalogueAdminWorkspaceProps {
  items: CatalogueItem[];
  categories: CatalogueCategory[];
  reviewerCategories?: ReviewerCategoryOption[];
  submissions: CatalogueSubmission[];
  loading: boolean;
  busy: boolean;
  /** Rows being prepared for Finance: a manual entry, an edit, an upload or a correction. */
  rows: CatalogueRow[];
  fileName?: string;
  revisionOf?: number;
  importReport: string[];
  updateExisting: boolean;
  error: string;
  notice: string;
  canDelete: boolean;
  onDismissError: () => void;
  onDismissNotice: () => void;
  onRefresh: () => void;
  onUpdateExisting: (value: boolean) => void;
  onFile: (file: File, updateExisting?: boolean) => void;
  onAddItem: (category?: string) => void;
  onEditItem: (item: CatalogueItem) => void;
  onDeleteItem: (item: CatalogueItem) => void;
  onAddCategory?: () => void;
  onEditCategory?: (name: string) => void;
  onDeleteCategory: (name: string) => void;
  onCorrect: (submission: CatalogueSubmission) => void;
  onDownload: (submission: CatalogueSubmission) => void;
  onRowsChange: (update: (rows: CatalogueRow[]) => CatalogueRow[]) => void;
  onNewRow: () => CatalogueRow;
  onCancelRows: () => void;
  onSend: () => void;
}

/** System Administrator view of the catalogue: items, categories and Finance submissions. */
export function CatalogueAdminWorkspace(props: CatalogueAdminWorkspaceProps) {
  const { items, categories, submissions, loading, busy, rows, reviewerCategories = [] } = props;
  const [tab, setTab] = useState<Tab>('items');
  const [category, setCategory] = useState(ALL);
  const pendingIds = useMemo(() => pendingItemIds(submissions), [submissions]);
  const itemCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items)
      for (const name of catalogueCategories(item)) counts.set(name, (counts.get(name) ?? 0) + 1);
    return counts;
  }, [items]);
  const categoryNames = useMemo(
    () =>
      [...new Set([...categories.map((entry) => entry.name), ...itemCounts.keys()])].sort((a, b) =>
        a.localeCompare(b),
      ),
    [categories, itemCounts],
  );
  const returned = submissions.filter((submission) => submission.status === 'Returned').length;
  const reviewing = Boolean(props.fileName) || props.revisionOf !== undefined;
  const changeRow = (index: number, patch: Partial<CatalogueRow>) =>
    props.onRowsChange((current) =>
      current.map((row, position) => (position === index ? { ...row, ...patch } : row)),
    );
  const removeRow = (index: number) =>
    props.onRowsChange((current) => current.filter((_, position) => position !== index));
  const addRow = () => props.onRowsChange((current) => [...current, props.onNewRow()]);
  const showItems = (name: string) => {
    setCategory(name);
    setTab('items');
  };
  const editing = rows.length === 1 && rows[0].item_id ? rows[0] : undefined;

  const toasts = (
    <ToastRegion>
      {props.error && (
        <Toast tone="error" duration={null} onDismiss={props.onDismissError}>
          {props.error}
        </Toast>
      )}
      {props.notice && (
        <Toast tone="success" duration={6000} onDismiss={props.onDismissNotice}>
          {props.notice}
        </Toast>
      )}
    </ToastRegion>
  );
  const datalist = (
    <datalist id="catalogue-category-options">
      {categoryNames.map((name) => (
        <option key={name} value={name} />
      ))}
    </datalist>
  );

  if (reviewing) {
    return (
      <>
        {datalist}
        <CatalogueImportReview
          sourceName={props.fileName ?? 'Manual entry'}
          revisionOf={props.revisionOf}
          rows={rows}
          importReport={props.importReport}
          updateExisting={props.fileName ? props.updateExisting : undefined}
          busy={busy}
          onUpdateExisting={props.fileName ? props.onUpdateExisting : undefined}
          onChange={changeRow}
          onRemove={removeRow}
          onAdd={addRow}
          onCancel={props.onCancelRows}
          onSend={props.onSend}
        />
        {toasts}
      </>
    );
  }

  return (
    <section className="catalogue-admin" aria-label="Catalogue and categories">
      {datalist}
      <PageHeader
        title="Catalogue & categories"
        description="What requesters can choose from. Changes are published after Finance approval."
        actions={
          <div className="catalogue-admin-header-actions">
            <Button
              disabled={busy}
              iconStart={<LuPlus size={16} />}
              onClick={() => props.onAddItem(category === ALL ? undefined : category)}
            >
              Add item
            </Button>
            {props.onAddCategory && (
              <Button
                variant="outline"
                disabled={busy}
                iconStart={<LuPlus size={16} />}
                onClick={props.onAddCategory}
              >
                Add category
              </Button>
            )}
            <CatalogueImportMenu
              busy={busy}
              updateExisting={props.updateExisting}
              onUpdateExisting={props.onUpdateExisting}
              onFile={(file) => props.onFile(file)}
            />
            <IconButton
              variant="outline"
              aria-label="Refresh catalogue"
              title="Refresh catalogue"
              icon={<LuRefreshCw />}
              loading={loading || busy}
              onClick={props.onRefresh}
            />
          </div>
        }
      />
      <div className="catalogue-admin-tabs">
        <Tabs
          label="Catalogue sections"
          value={tab}
          onValueChange={(value) => setTab(value as Tab)}
          items={[
            {
              value: 'items',
              label: 'Approved catalogue',
              count: items.length,
              content: (
                <CatalogueItemsTab
                  items={items}
                  categoryNames={categoryNames}
                  reviewerCategories={reviewerCategories}
                  pendingIds={pendingIds}
                  category={category}
                  loading={loading}
                  busy={busy}
                  onCategory={setCategory}
                  onEdit={props.onEditItem}
                  onDelete={props.canDelete ? props.onDeleteItem : undefined}
                />
              ),
            },
            {
              value: 'categories',
              label: 'Approved categories',
              count: categories.length,
              content: (
                <CatalogueCategoriesTab
                  categories={categories}
                  itemCounts={itemCounts}
                  loading={loading}
                  busy={busy}
                  onShowItems={showItems}
                  onEdit={props.onEditCategory}
                  onDelete={props.canDelete ? props.onDeleteCategory : undefined}
                />
              ),
            },
            {
              value: 'reviewer-categories',
              label: 'Reviewer categories',
              content: tab === 'reviewer-categories' ? <ReviewerCategoriesTab /> : null,
            },
            {
              value: 'submissions',
              label: (
                <>
                  Submissions
                  {returned > 0 && (
                    <span className="catalogue-admin-flag">{returned} returned</span>
                  )}
                </>
              ),
              count: submissions.length,
              content: (
                <CatalogueSubmissionsTab
                  submissions={submissions}
                  loading={loading}
                  busy={busy}
                  onCorrect={props.onCorrect}
                  onDownload={props.onDownload}
                />
              ),
            },
          ]}
        />
      </div>
      <CatalogueRowsDrawer
        open={rows.length > 0}
        title={editing ? 'Edit item' : rows.length > 1 ? 'New items' : 'Add item'}
        description={
          editing
            ? `${editing.code} · ${editing.name}`
            : 'New items are published after Finance approves them.'
        }
        rows={rows.map((row, index) => ({ row, index }))}
        reviewerCategories={reviewerCategories}
        onChange={changeRow}
        onRemove={removeRow}
        onAdd={editing ? undefined : addRow}
        onClose={props.onCancelRows}
        footer={
          <>
            <Button variant="outline" onClick={props.onCancelRows}>
              Cancel
            </Button>
            <Button
              disabled={busy || rows.some((row) => checkRow(row).blocking)}
              loading={busy}
              iconStart={<LuSend size={15} />}
              onClick={props.onSend}
            >
              {editing ? 'Send change to Finance' : 'Send to Finance'}
            </Button>
          </>
        }
      />
      {toasts}
    </section>
  );
}
