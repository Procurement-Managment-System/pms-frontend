import type { CataloguePreviewRow } from '../CataloguePreviewItem.tsx';
import type { CatalogueAssignment } from '../CatalogueAvailabilityEditor.tsx';
import { catalogueCategories } from '../../../utils/catalogueCategories.ts';

export type CatalogueRow = CataloguePreviewRow;
export type CatalogueItem = CatalogueRow & { id: number; updated_at?: string };
export type ReviewerCategoryOption = { id: number; name: string; reviewers?: number[] };
export type CatalogueCategory = {
  id: string;
  name: string;
  type: string;
  status: string;
  code?: string;
  description?: string;
  itemCount?: number;
  school_types?: string[];
  availability?: CatalogueAssignment[];
  reviewer_category?: number | null;
  reviewer_category_name?: string | null;
};
export type CatalogueSubmission = {
  id: number;
  status: string;
  rows: CatalogueRow[];
  source_name: string;
  submitted_by: string;
  reviewed_by: string | null;
  review_note: string;
  can_review: boolean;
  has_file: boolean;
  revision_of?: number | null;
  created_at?: string;
  reviewed_at?: string | null;
};

export const isService = (type: string | undefined) =>
  (type ?? '').toLocaleLowerCase().startsWith('serv');

const schoolLabel = (type: string) => type.charAt(0).toLocaleUpperCase() + type.slice(1);
/** School types as labels; an empty list means every school. */
export const schoolTypeLabels = (types: string[] | undefined) =>
  types?.length ? types.map(schoolLabel) : ['All schools'];

/** "Kibuli · Science; Buwaate", or "All schools" when unrestricted. */
export function availabilityLabel(scopes: CatalogueAssignment[] | undefined) {
  if (!scopes?.length) return 'All schools';
  return scopes
    .map(
      (scope) =>
        `${scope.school_name || 'School-specific'}${scope.department_name ? ` · ${scope.department_name}` : ''}`,
    )
    .join('; ');
}

/** Item ids that have an edit waiting in a pending Finance submission. */
export function pendingItemIds(submissions: CatalogueSubmission[]) {
  return new Set(
    submissions
      .filter((submission) => submission.status === 'Pending')
      .flatMap((submission) => submission.rows.map((row) => row.item_id))
      .filter((id): id is number => typeof id === 'number'),
  );
}

export function submissionSize(rows: CatalogueRow[]) {
  const items = rows.filter((row) => row.name.trim()).length;
  const categories = new Set(rows.flatMap(catalogueCategories)).size;
  const itemText = items === 1 ? '1 item' : `${items} items`;
  if (!categories) return itemText;
  return `${itemText} · ${categories === 1 ? '1 category' : `${categories} categories`}`;
}

/** What a row in an upload or manual entry will do, and whether it can be sent. */
export type RowCheck = {
  tone: 'danger' | 'warning' | 'brand' | 'info';
  label: string;
  blocking: boolean;
  kind: 'problem' | 'warning' | 'update' | 'new';
};

export function checkRow(row: CatalogueRow): RowCheck {
  if (!row.category.trim())
    return { tone: 'danger', label: 'Category is missing', blocking: true, kind: 'problem' };
  if (row.name.trim() && !row.unit?.trim())
    return { tone: 'warning', label: 'No unit · optional', blocking: false, kind: 'warning' };
  if (row.name.trim() && !row.procurement_class && !row.classification_depends_on_use)
    return { tone: 'danger', label: 'Choose a procurement classification', blocking: true, kind: 'problem' };
  if (row.name.trim() && !row.reviewer_category)
    return {
      tone: 'warning',
      label: row.reviewer_category_label
        ? `Reviewer category to map: ${row.reviewer_category_label}`
        : 'Reviewer category not configured',
      blocking: false,
      kind: 'warning',
    };
  if (row.item_id)
    return {
      tone: 'brand',
      label: row.is_active === false ? `Hides ${row.code}` : `Updates ${row.code}`,
      blocking: false,
      kind: 'update',
    };
  if (!row.name.trim())
    return { tone: 'info', label: 'Category only', blocking: false, kind: 'new' };
  return {
    tone: 'info',
    label: catalogueCategories(row).length > 1 ? 'New item · shared' : 'New item',
    blocking: false,
    kind: 'new',
  };
}
