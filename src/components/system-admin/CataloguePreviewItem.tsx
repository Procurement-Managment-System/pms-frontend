import { useState } from 'react';
import {
  LuChevronDown,
  LuLayers,
  LuLockKeyhole,
  LuPackage,
  LuPencil,
  LuTrash2,
  LuWrench,
} from 'react-icons/lu';
import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import {
  CatalogueAvailabilityEditor,
  CatalogueSchoolTypes,
  type CatalogueAssignment,
} from './CatalogueAvailabilityEditor.tsx';
import { SearchableSelect } from '../../design-system/ui/index.ts';

export type CataloguePreviewRow = {
  categories?: string[];
  additionalCategories?: string;
  item_id?: number;
  is_active?: boolean;
  category: string;
  name: string;
  type: string;
  description: string;
  code: string;
  unit?: string;
  /** Price per unit in UGX; requisition lines take it as their estimate. */
  unit_price?: string | number | null;
  school_types?: string[];
  availability?: CatalogueAssignment[];
  procurement_class?: 'academic' | 'non_academic' | 'shop_services' | '';
  classification_depends_on_use?: boolean;
  reviewer_category?: number | null;
  reviewer_category_name?: string | null;
  reviewer_category_label?: string | null;
  baseline?: {
    name: string;
    category: string;
    type: string;
    code: string;
    description: string;
    is_active: boolean;
  };
};

export function CataloguePreviewItem({
  row,
  number,
  onChange,
  onRemove,
  startEditing,
  reviewerCategories = [],
}: {
  row: CataloguePreviewRow;
  number: number;
  onChange: (patch: Partial<CataloguePreviewRow>) => void;
  onRemove: () => void;
  /** Open with the fields showing; by default only rows without a name start open. */
  startEditing?: boolean;
  reviewerCategories?: { id: number; name: string }[];
}) {
  const [editing, setEditing] = useState(startEditing ?? !row.name);
  const names = catalogueCategories(row);
  const Icon = row.type === 'services' ? LuWrench : LuPackage;
  const inputClass = 'w-full min-w-0 rounded-lg border border-line bg-surface px-3 py-2 text-sm';
  return (
    <article className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex items-start gap-3 border-b border-line bg-accent/5 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
          <Icon size={21} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span>#{number}</span>
            <span className="rounded-full border border-line bg-surface px-2 py-0.5">
              {row.type === 'services' ? 'Service' : 'Goods'}
            </span>
            {row.item_id && <span>Edit</span>}
            {row.is_active === false && <span>Deactivate on approval</span>}
            {row.classification_depends_on_use ? (
              <span className="rounded-full border border-line bg-surface px-2 py-0.5">Depends on use</span>
            ) : row.procurement_class ? (
              <span className="rounded-full border border-line bg-surface px-2 py-0.5">
                {row.procurement_class === 'academic' ? 'Academic' : row.procurement_class === 'non_academic' ? 'Non-academic' : 'Shop services'}
              </span>
            ) : (
              <span className="rounded-full border border-line bg-accent/5 px-2 py-0.5 text-accent">Unclassified</span>
            )}
            {row.reviewer_category_name && (
              <span className="rounded-full border border-line bg-surface px-2 py-0.5">Reviewer: {row.reviewer_category_name}</span>
            )}
            {!row.reviewer_category_name && row.reviewer_category_label && (
              <span className="rounded-full border border-line bg-accent/5 px-2 py-0.5 text-accent">
                Reviewer category to map: {row.reviewer_category_label}
              </span>
            )}
          </div>
          <h4 className="mt-1 break-words text-base font-semibold">
            {row.name || 'New category or item'}
          </h4>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="shrink-0 rounded-lg p-2 text-muted hover:bg-accent/10 hover:text-accent"
          aria-label={`Remove ${row.name || `entry ${number}`}`}
          title="Remove from this submission"
        >
          <LuTrash2 size={16} />
        </button>
      </div>
      <div className="grid gap-3 p-4">
        {row.unit && <span className="text-sm text-muted">Unit: {row.unit}</span>}
        <span className="text-xs text-muted">
          {row.school_types?.length
            ? row.school_types.map((type) => type[0].toUpperCase() + type.slice(1)).join(' · ')
            : 'All schools'}
        </span>
        <div className="flex items-start gap-2">
          <LuLayers size={15} className="mt-1 shrink-0 text-muted" aria-hidden="true" />
          <div className="flex min-w-0 flex-wrap gap-1.5" aria-label="Categories">
            {names.slice(0, 4).map((name) => (
              <span
                key={name}
                className="max-w-full break-words rounded-lg bg-accent/10 px-2 py-1 text-xs font-medium text-accent"
              >
                {name}
              </span>
            ))}
            {!names.length && <span className="text-sm text-muted">Choose a category</span>}
            {names.length > 4 && (
              <details className="min-w-0 text-xs text-muted">
                <summary className="cursor-pointer py-1">+{names.length - 4} more</summary>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {names.slice(4).map((name) => (
                    <span
                      key={name}
                      className="break-words rounded-lg bg-accent/10 px-2 py-1 text-accent"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </details>
            )}
          </div>
        </div>
        {row.description && !editing && (
          <details className="min-w-0 text-sm text-muted">
            <summary className="flex cursor-pointer items-center gap-1.5">
              <LuChevronDown size={13} aria-hidden="true" />
              Source & description
            </summary>
            <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-accent/5 p-3 text-xs leading-relaxed">
              {row.description}
            </p>
          </details>
        )}
        <button
          type="button"
          className="flex w-fit items-center gap-1.5 text-sm font-medium text-accent"
          aria-expanded={editing}
          aria-controls={`catalogue-entry-${number}`}
          onClick={() => setEditing(!editing)}
        >
          <LuPencil size={14} aria-hidden="true" />
          {editing ? 'Done editing' : 'Edit details'}
        </button>
        {editing && (
          <div
            id={`catalogue-entry-${number}`}
            className="grid min-w-0 gap-3 border-t border-line pt-3 sm:grid-cols-2"
          >
            <label className="grid min-w-0 gap-1 text-sm">
              Unit of measure
              <input
                className={inputClass}
                value={row.unit ?? ''}
                maxLength={50}
                placeholder="e.g. Box, kg, Day"
                onChange={(event) => onChange({ unit: event.target.value })}
              />
            </label>
            <label className="grid min-w-0 gap-1 text-sm">
              Unit price (UGX)
              <input
                className={inputClass}
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={row.unit_price ?? ''}
                placeholder="e.g. 25000"
                onChange={(event) => onChange({ unit_price: event.target.value })}
              />
            </label>
            <CatalogueSchoolTypes
              value={row.school_types ?? []}
              onChange={(school_types) => onChange({ school_types })}
            />
            <CatalogueAvailabilityEditor
              value={row.availability ?? []}
              onChange={(availability) => onChange({ availability })}
            />
            <label className="grid min-w-0 gap-1 text-sm">
              Procurement classification
              <SearchableSelect
                className={inputClass}
                aria-label={`Procurement classification for ${row.name || `entry ${number}`}`}
                value={row.classification_depends_on_use ? 'depends_on_use' : row.procurement_class ?? ''}
                onChange={(event) => onChange(event.target.value === 'depends_on_use'
                  ? { procurement_class: '', classification_depends_on_use: true }
                  : { procurement_class: event.target.value as CataloguePreviewRow['procurement_class'], classification_depends_on_use: false })}
              >
                <option value="">Choose a classification</option>
                <option value="academic">Academic</option>
                <option value="non_academic">Non-academic</option>
                <option value="shop_services">Shop services</option>
                <option value="depends_on_use">Depends on how it is used</option>
              </SearchableSelect>
              {row.classification_depends_on_use && (
                <span className="text-xs text-muted">The requester will choose the purpose on the request line.</span>
              )}
            </label>
            <label className="grid min-w-0 gap-1 text-sm">
              Reviewer category
              <SearchableSelect
                className={inputClass}
                aria-label={`Reviewer category for ${row.name || `entry ${number}`}`}
                value={row.reviewer_category ?? ''}
                onChange={(event) => {
                  const id = event.target.value ? Number(event.target.value) : null;
                  const selected = reviewerCategories.find((candidate) => candidate.id === id);
                  onChange({
                    reviewer_category: id,
                    reviewer_category_name: selected?.name ?? null,
                    reviewer_category_label: '',
                  });
                }}
              >
                <option value="">Choose a reviewer category</option>
                {reviewerCategories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </SearchableSelect>
            </label>
            <label className="grid min-w-0 gap-1 text-sm">
              Item name
              <input
                className={inputClass}
                value={row.name}
                maxLength={200}
                placeholder="Leave blank for category only"
                onChange={(event) => onChange({ name: event.target.value })}
              />
            </label>
            <label className="grid min-w-0 gap-1 text-sm">
              Category
              <input
                className={inputClass}
                list="catalogue-category-options"
                value={row.category}
                maxLength={100}
                onChange={(event) =>
                  onChange({
                    category: event.target.value,
                    categories: [
                      event.target.value,
                      ...names.filter((name) => name !== row.category),
                    ],
                  })
                }
              />
            </label>
            <label className="grid min-w-0 gap-1 text-sm">
              Type
              <SearchableSelect
                className={inputClass}
                value={row.type}
                onChange={(event) => onChange({ type: event.target.value })}
              >
                <option value="goods">Goods</option>
                <option value="services">Services</option>
              </SearchableSelect>
            </label>
            <label className="grid min-w-0 gap-1 text-sm">
              Other categories · one per line
              <textarea
                className={inputClass}
                rows={2}
                value={
                  row.additionalCategories ??
                  names.filter((name) => name !== row.category).join('\n')
                }
                onChange={(event) =>
                  onChange({
                    additionalCategories: event.target.value,
                    categories: [
                      row.category,
                      ...event.target.value
                        .split('\n')
                        .map((name) => name.trim())
                        .filter(Boolean),
                    ],
                  })
                }
              />
            </label>
            <label className="grid min-w-0 gap-1 text-sm sm:col-span-2">
              Description & source
              <textarea
                className={inputClass}
                rows={3}
                maxLength={10000}
                value={row.description}
                onChange={(event) => onChange({ description: event.target.value })}
              />
            </label>
            {row.item_id && (
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={row.is_active === false}
                  onChange={(event) => onChange({ is_active: !event.target.checked })}
                />
                Make inactive after approval
              </label>
            )}
          </div>
        )}
        {row.code && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs text-muted">
            <span>Item code</span>
            <output
              aria-label="Item code"
              className="flex items-center gap-1.5 font-mono font-semibold text-accent"
            >
              <LuLockKeyhole size={12} aria-hidden="true" />
              {row.code}
            </output>
            {!row.item_id && <span>Provisional</span>}
          </div>
        )}
      </div>
    </article>
  );
}
