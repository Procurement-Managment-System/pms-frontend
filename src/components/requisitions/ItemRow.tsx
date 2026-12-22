import { formatMoney } from '../../lib/format/index.ts';
import './itemRow.css';
import { useEffect } from 'react';
import { LuPackage, LuWrench, LuTrash2 } from 'react-icons/lu';
import type { LineKind, RequisitionItem } from '../../types';
import type { LookupOption } from '../../api/requisitions/LookupService.ts';
import { amountKeyFor } from '../../types/requisition.ts';
import { FormField } from './formPrimitives.tsx';
import { SearchableSelect, Textarea } from '../../design-system/index.ts';
import { catalogueRoutingFields } from '../../utils/catalogueRouting.ts';

const COPY = {
  goods: {
    title: 'Item',
    catalogueLabel: 'Item ',
    catalogueHint: 'Select an item',
    specLabel: 'Specification / Description',
    amountLabel: 'Quantity ',
    unitLabel: 'Unit of measure ',
    unitPlaceholder: 'e.g. each, box',
  },
  services: {
    title: 'Service',
    catalogueLabel: 'Service ',
    catalogueHint: 'Select a service',
    specLabel: 'Specifications / scope',
    amountLabel: 'Duration ',
    unitLabel: 'Duration unit ',
    unitPlaceholder: 'e.g. days, months',
  },
} as const;

interface ItemRowProps {
  item: RequisitionItem;
  index: number;
  /** This line's own kind (see `lineKind`), so a Goods & services request can mix them. */
  kind: LineKind;
  catalogue: LookupOption[];
  canRemove: boolean;
  destination?: 'school' | 'shop';
  catalogueWorkflow?: boolean;
  /** Set when the selected school or shop may not order this catalogue item. */
  unavailable?: string;
  getError: (field: string) => string | undefined;
  onChange: (id: string, patch: Partial<RequisitionItem>) => void;
  onRemove: (id: string) => void;
}

export function ItemRow({
  item,
  index,
  kind,
  catalogue,
  canRemove,
  getError,
  onChange,
  onRemove,
  destination = 'school',
  catalogueWorkflow = false,
  unavailable,
}: ItemRowProps) {
  const copy = COPY[kind === 'services' ? 'services' : 'goods'];
  const amountKey = amountKeyFor(kind);
  const errorFor = (field: string) => getError(`items.${item.id}.${field}`);
  const idFor = (field: string) => `item-${item.id}-${field}`;
  // The catalogue sends ids as text and saved lines as numbers, so compare them as text; otherwise
  // the unit stays editable and a typed unit that differs from the budget's loses the price.
  const selectedOption = item.catalogueItemId == null
    ? undefined
    : catalogue.find((option) => String(option.id) === String(item.catalogueItemId));
  const catalogueUnit = selectedOption?.unit;
  // Like the unit, a catalogue item's price comes from the catalogue.
  const cataloguePrice = Number(selectedOption?.unit_price) || 0;
  const details = selectedOption ? catalogueRoutingFields(selectedOption) : item.catalogue;
  useEffect(() => {
    if (!item.isCustom && catalogueUnit && item.unit !== catalogueUnit) {
      onChange(item.id, { unit: catalogueUnit });
    }
  }, [item.id, item.isCustom, item.unit, catalogueUnit, onChange]);
  useEffect(() => {
    if (!item.isCustom && cataloguePrice > 0 && item.unitPrice !== cataloguePrice) {
      onChange(item.id, { unitPrice: cataloguePrice });
    }
  }, [item.id, item.isCustom, item.unitPrice, cataloguePrice, onChange]);

  const selectCatalogueItem = (value: string) => {
    if (value === 'other') {
      onChange(item.id, { catalogueItemId: null, isCustom: true, name: '', catalogue: undefined });
      return;
    }
    const chosen = catalogue.find((option) => String(option.id) === value);
    onChange(item.id, {
      catalogueItemId: chosen?.id ?? null,
      isCustom: false,
      name: chosen?.name ?? '',
      unit: chosen?.unit ?? '',
      catalogue: chosen ? catalogueRoutingFields(chosen) : undefined,
      purpose: '', requestedClassification: '',
    });
  };

  return (
    <div className="requisition-line" data-catalogue-item={item.catalogueItemId ?? undefined}>
      <div className="requisition-line-heading">
        <div className="requisition-line-title">
          <span className="requisition-line-icon" aria-hidden="true">
            {kind === 'services' ? <LuWrench size={19} /> : <LuPackage size={19} />}
          </span>
          <strong>
            {copy.title} {String(index + 1).padStart(2, '0')}
          </strong>
          <span className="requisition-line-kind">{kind === 'services' ? 'Service' : 'Goods'}</span>
        </div>
        <button
          type="button"
          onClick={() => onRemove(item.id)}
          disabled={!canRemove}
          aria-label={`Remove ${copy.title.toLowerCase()} ${index + 1}`}
          className="requisition-line-remove"
        >
          <LuTrash2 size={15} aria-hidden="true" />
          <span>Remove</span>
        </button>
      </div>

      {unavailable && (
        <p role="alert" className="m-0 mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
          {unavailable}
        </p>
      )}

      <div className="requisition-line-body">
        <div className="requisition-line-details">
          <FormField id={idFor('name')} label={copy.catalogueLabel} error={errorFor('name')}>
            {(control) => (
              <SearchableSelect
                {...control}
                value={item.isCustom ? 'other' : (item.catalogueItemId ?? '')}
                onChange={(e) => selectCatalogueItem(e.target.value)}
              >
                <option value="">{copy.catalogueHint}</option>
                {catalogue.map((option) => (
                  <option key={option.id} value={option.id} data-search={[option.code, ...(option.categories ?? [])].filter(Boolean).join(' ')}>
                    {option.name}
                    {option.category ? ` · ${option.category}` : ''}
                  </option>
                ))}
                <option value="other" data-pinned="">Other (not in catalogue)</option>
              </SearchableSelect>
            )}
          </FormField>

          {!item.isCustom && details?.classification_depends_on_use && !catalogueWorkflow && (
            <p className="text-sm text-muted">
              Describe where and how this will be used in the specification below.
            </p>
          )}
          {!item.isCustom && details?.classification_depends_on_use && catalogueWorkflow && (
            <>
              <FormField id={idFor('purpose')} label="Intended use" error={errorFor('purpose')}>
                {(control) => <Textarea {...control} rows={2} maxLength={10000}
                  value={item.purpose ?? ''} placeholder="Where and how will this be used?"
                  onChange={(event) => onChange(item.id, { purpose: event.target.value })} />}
              </FormField>
              <FormField id={idFor('classification')} label="Classification for this use" error={errorFor('requestedClassification')}>
                {(control) => <SearchableSelect {...control} value={item.requestedClassification ?? ''}
                  onChange={(event) => onChange(item.id, { requestedClassification: event.target.value as RequisitionItem['requestedClassification'] })}>
                  <option value="">Choose a classification</option>
                  {destination === 'shop' ? <option value="shop_services">Shop services</option> : <>
                    <option value="academic">Academic</option>
                    <option value="non_academic">Non-academic</option>
                  </>}
                </SearchableSelect>}
              </FormField>
            </>
          )}

          {item.isCustom && (
            <FormField
              id={idFor('custom-name')}
              label={`${copy.title} name`}
              error={errorFor('name')}
            >
              {(control) => (
                <input
                  {...control}
                  value={item.name}
                  onChange={(event) => onChange(item.id, { name: event.target.value })}
                  placeholder={`Enter ${copy.title.toLowerCase()} name`}
                  maxLength={200}
                />
              )}
            </FormField>
          )}

          <FormField
            id={idFor('specification')}
            label={copy.specLabel}
            error={errorFor('specification')}
          >
            {(control) => (
              <textarea
                {...control}
                className={`${control.className} min-h-10 resize-y`}
                rows={2}
                maxLength={1000}
                value={item.specification}
                onChange={(e) => onChange(item.id, { specification: e.target.value })}
                placeholder="Describe the required specification"
              />
            )}
          </FormField>
        </div>
        <div className="requisition-line-pricing">
          <FormField id={idFor(amountKey)} label={copy.amountLabel} error={errorFor(amountKey)}>
            {(control) => (
              <input
                {...control}
                type="number"
                min={1}
                step={1}
                value={item[amountKey] || ''}
                onChange={(e) =>
                  onChange(item.id, {
                    [amountKey]: Number(e.target.value),
                  } as Partial<RequisitionItem>)
                }
                onBlur={() =>
                  item[amountKey] < 1 &&
                  onChange(item.id, { [amountKey]: 1 } as Partial<RequisitionItem>)
                }
              />
            )}
          </FormField>

          <FormField id={idFor('unit')} label={copy.unitLabel} error={errorFor('unit')}>
            {(control) => (
              <input
                {...control}
                maxLength={40}
                value={item.unit}
                readOnly={!item.isCustom && Boolean(catalogueUnit)}
                onChange={(e) => onChange(item.id, { unit: e.target.value })}
                placeholder={copy.unitPlaceholder}
              />
            )}
          </FormField>

          {!item.isCustom && item.catalogueItemId != null && (
            <FormField id={idFor('unit-price')} label="Unit price (UGX)">
              {(control) => (
                <input
                  {...control}
                  readOnly
                  value={item.unitPrice > 0 ? formatMoney(item.unitPrice) : 'Not set in the catalogue'}
                  aria-describedby={idFor('line-total')}
                />
              )}
            </FormField>
          )}
          {!item.isCustom && item.unitPrice > 0 && (
            <p id={idFor('line-total')} className="m-0 self-end text-sm text-muted">
              Line total: <strong className="text-content">{formatMoney(item.unitPrice * Number(item[amountKey] || 0))}</strong>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
