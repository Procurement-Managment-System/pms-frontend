import './itemRow.css';
import { LuPackage, LuWrench, LuTrash2 } from 'react-icons/lu';
import type { RequestKind, RequisitionItem } from '../../types';
import type { LookupOption } from '../../api/requisitions/LookupService.ts';
import { amountKeyFor } from '../../types/requisition.ts';
import { formatUGX, labelClass } from '../../config/requisitions/formConfig.ts';
import { FormField } from './formPrimitives.tsx';

const COPY = {
  goods: {
    title: 'Item',
    catalogueLabel: 'Item ',
    catalogueHint: 'Select an item',
    specLabel: 'Specification / Description',
    amountLabel: 'Quantity ',
    unitLabel: 'Unit of measure ',
    unitPlaceholder: 'e.g. each, box',
    priceLabel: 'Estimated unit price (UGX) ',
  },
  services: {
    title: 'Service',
    catalogueLabel: 'Service ',
    catalogueHint: 'Select a service',
    specLabel: 'Specifications / scope',
    amountLabel: 'Duration ',
    unitLabel: 'Duration unit ',
    unitPlaceholder: 'e.g. days, months',
    priceLabel: 'Estimated cost per unit (UGX) ',
  },
} as const;

interface ItemRowProps {
  item: RequisitionItem;
  index: number;
  kind: RequestKind;
  catalogue: LookupOption[];
  lineTotal: number;
  canRemove: boolean;
  getError: (field: string) => string | undefined;
  onChange: (id: string, patch: Partial<RequisitionItem>) => void;
  onRemove: (id: string) => void;
}

export function ItemRow({
  item,
  index,
  kind,
  catalogue,
  lineTotal,
  canRemove,
  getError,
  onChange,
  onRemove,
}: ItemRowProps) {
  const copy = COPY[kind === 'services' ? 'services' : 'goods'];
  const amountKey = amountKeyFor(kind);
  const errorFor = (field: string) => getError(`items.${item.id}.${field}`);
  const idFor = (field: string) => `item-${item.id}-${field}`;

  const selectCatalogueItem = (value: string) => {
    if (value === 'other') {
      onChange(item.id, { catalogueItemId: null, isCustom: true, name: '' });
      return;
    }
    const chosen = catalogue.find((option) => String(option.id) === value);
    onChange(item.id, {
      catalogueItemId: chosen?.id ?? null,
      isCustom: false,
      name: chosen?.name ?? '',
    });
  };

  return (
    <div className="requisition-line">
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

      <div className="requisition-line-body">
        <div className="requisition-line-details">
          <FormField id={idFor('name')} label={copy.catalogueLabel} error={errorFor('name')}>
            {(control) => (
              <select
                {...control}
                value={item.isCustom ? 'other' : (item.catalogueItemId ?? '')}
                onChange={(e) => selectCatalogueItem(e.target.value)}
              >
                <option value="">{copy.catalogueHint}</option>
                {catalogue.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                    {option.category ? ` · ${option.category}` : ''}
                  </option>
                ))}
                <option value="other">Other (not in catalogue)</option>
              </select>
            )}
          </FormField>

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
                onChange={(e) => onChange(item.id, { unit: e.target.value })}
                placeholder={copy.unitPlaceholder}
              />
            )}
          </FormField>

          <FormField id={idFor('unitPrice')} label={copy.priceLabel} error={errorFor('unitPrice')}>
            {(control) => (
              <input
                {...control}
                type="number"
                min={0}
                step={1}
                value={item.unitPrice || ''}
                onChange={(e) =>
                  onChange(item.id, { unitPrice: Math.max(0, Number(e.target.value) || 0) })
                }
              />
            )}
          </FormField>

          <div className="requisition-line-total">
            <div className={labelClass}>Total</div>
            <div className="mt-1.5 min-h-10 rounded-lg bg-slate-100 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:bg-[#282E43] dark:text-white">
              {formatUGX(lineTotal)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
