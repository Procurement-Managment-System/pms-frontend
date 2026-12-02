import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LuCircleCheck, LuPackage, LuTrash2, LuTriangleAlert, LuWrench, LuX } from 'react-icons/lu';
import { Badge } from '../../../design-system/index.ts';
import { catalogueCategories } from '../../../utils/catalogueCategories.ts';
import {
  availabilityLabel,
  isService,
  schoolTypeLabels,
  type CatalogueCategory,
  type CatalogueItem,
} from './types.ts';

export type CatalogueDeleteTarget =
  { kind: 'item'; item: CatalogueItem } | { kind: 'category'; category: CatalogueCategory };

const secondary =
  'inline-flex min-w-24 items-center justify-center gap-2 rounded-lg border border-line bg-panel px-5 py-2.5 text-sm font-semibold text-content hover:bg-surface disabled:opacity-50';
const red =
  'inline-flex min-w-30 items-center justify-center gap-2 rounded-lg bg-danger px-5 py-2.5 text-sm font-semibold text-white hover:bg-danger-hover disabled:cursor-not-allowed disabled:opacity-50';

const itemsText = (count: number) => (count === 1 ? '1 item' : `${count} items`);

/**
 * In-app confirmation before deleting a catalogue item or category, in the same style as the
 * supplier and purchase-request decision dialogs. It is rendered on document.body so the page's
 * card and heading rules do not restyle it; the theme is taken from where it was opened.
 */
export function CatalogueDeleteDialog({
  target,
  items,
  onCancel,
  onConfirm,
}: {
  target: CatalogueDeleteTarget;
  /** All catalogue items, to count what a category delete removes. */
  items: CatalogueItem[];
  onCancel: () => void;
  onConfirm: () => Promise<unknown>;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const [dark, setDark] = useState(false);
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const descriptionId = useId();

  useLayoutEffect(() => setDark(Boolean(anchor.current?.closest('.dark'))), []);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal?.();
  }, []);

  function cancel() {
    if (!busy) onCancel();
  }
  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  }

  let title: string;
  let description: string;
  let card: {
    service: boolean;
    name: string;
    subtitle: string;
    status: string;
    facts: [string, string][];
  };
  let warning: { title: string; text: string };
  if (target.kind === 'item') {
    const { item } = target;
    const service = isService(item.type);
    title = `Delete ${item.name}?`;
    description =
      'It comes off the catalogue straight away. Requests that already use it are kept.';
    card = {
      service,
      name: item.name,
      subtitle: [item.code, service ? 'Service' : 'Goods', item.unit].filter(Boolean).join(' · '),
      status: 'Published',
      facts: [
        ['Category', catalogueCategories(item).join(', ') || '—'],
        ['Unit', item.unit || '—'],
        ['Schools', schoolTypeLabels(item.school_types).join(', ')],
      ],
    };
    warning = {
      title: "This can't be undone",
      text: 'Requesters will no longer be able to pick this item when they create a request.',
    };
  } else {
    const { category } = target;
    const inCategory = items.filter((item) => catalogueCategories(item).includes(category.name));
    const removed = inCategory.filter((item) => catalogueCategories(item).length === 1).length;
    const service = isService(category.type);
    title = `Delete ${category.name}?`;
    description =
      'The category comes off the catalogue straight away. Requests that already use its items are kept.';
    card = {
      service,
      name: category.name,
      subtitle: `${service ? 'Services' : 'Goods'} category`,
      status: 'Active',
      facts: [
        ['Type', service ? 'Services' : 'Goods'],
        ['Items', itemsText(category.itemCount ?? inCategory.length)],
        ['Available at', availabilityLabel(category.availability)],
      ],
    };
    warning = removed
      ? {
          title: `${itemsText(removed)} will be deleted with it`,
          text: 'Items that are also in another category stay in that category.',
        }
      : {
          title: "This can't be undone",
          text: inCategory.length
            ? 'Its items are also in other categories and stay there.'
            : 'Requesters will no longer see this category when they create a request.',
        };
  }
  const Icon = card.service ? LuWrench : LuPackage;

  const dialog = (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        cancel();
      }}
      className={`department-head-approval-confirmation ${dark ? 'theme-dark dark' : 'theme-light'} m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto border-0 bg-transparent p-0 text-content backdrop:bg-slate-950/55`}
    >
      <div className="grid min-h-full place-items-center p-4">
        <section className="w-full max-w-150 rounded-2xl border border-line bg-panel p-5 text-content shadow-2xl sm:p-6">
          <header className="flex items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-xl font-bold" id={titleId}>
                {title}
              </h2>
              <p className="mb-0 mt-1 text-sm text-muted" id={descriptionId}>
                {description}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close"
              disabled={busy}
              onClick={cancel}
              className="rounded-md p-1 text-muted hover:bg-surface disabled:opacity-50"
            >
              <LuX size={16} aria-hidden="true" />
            </button>
          </header>
          <section
            className="mt-5 rounded-xl border border-line px-4"
            aria-label={`${card.name} summary`}
          >
            <div className="flex flex-wrap items-center gap-4 py-4">
              <span className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200">
                <Icon size={22} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-[1_1_10rem]">
                <p className="m-0 truncate text-base font-bold text-content">{card.name}</p>
                <p className="mb-0 mt-1 truncate text-xs text-muted">{card.subtitle}</p>
              </div>
              <span className="flex-none self-start">
                <Badge tone="success" icon={<LuCircleCheck size={12} />}>
                  {card.status}
                </Badge>
              </span>
            </div>
            <dl className="mb-0 grid grid-cols-1 gap-3 border-t border-line py-4 text-sm sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-0">
              {card.facts.map(([label, value], index) => (
                <div
                  key={label}
                  className={`min-w-0 ${index === 0 ? 'sm:pr-4' : index === 1 ? 'sm:border-l sm:border-line sm:px-4' : 'sm:border-l sm:border-line sm:pl-4'}`}
                >
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="mb-0 mt-1.5 break-words font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section
            className="mt-5 rounded-xl border border-danger-border bg-danger-bg p-4"
            aria-label="What deleting does"
          >
            <p className="m-0 flex items-center gap-2 text-sm font-semibold text-danger-text">
              <LuTriangleAlert size={16} aria-hidden="true" />
              {warning.title}
            </p>
            <p className="mb-0 mt-2 text-sm text-content">{warning.text}</p>
          </section>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" className={secondary} disabled={busy} onClick={cancel}>
              Cancel
            </button>
            <button type="button" className={red} disabled={busy} onClick={() => void confirm()}>
              <LuTrash2 size={16} aria-hidden="true" />
              {busy ? 'Deleting…' : target.kind === 'item' ? 'Delete item' : 'Delete category'}
            </button>
          </div>
        </section>
      </div>
    </dialog>
  );

  return (
    <>
      <span ref={anchor} hidden />
      {createPortal(dialog, document.body)}
    </>
  );
}
