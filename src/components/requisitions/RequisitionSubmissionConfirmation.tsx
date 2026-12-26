import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  LuArrowLeft,
  LuCalendarDays,
  LuCheck,
  LuClock,
  LuCopy,
  LuFileText,
  LuGauge,
  LuPackage,
  LuPlus,
  LuTag,
} from 'react-icons/lu';
import { Badge, Button, InlineAlert } from '../../design-system/index.ts';
import { formatDate } from '../../lib/format/index.ts';
import { requestCode } from '../../utils/recordCodes.ts';

export type SubmittedItem = { name: string; amount: number; unit: string };

const itemLine = ({ name, amount, unit }: SubmittedItem) =>
  [name.trim() || 'Unnamed item', amount ? `${amount} ${unit}`.trim() : '']
    .filter(Boolean)
    .join(' · ');

/** "Abacus · 10 Each", or "Abacus, Chalk and 2 more" when there are several. */
function itemsSummary(items: SubmittedItem[], itemCount: number) {
  if (!items.length) return itemCount === 1 ? '1 item' : `${itemCount} items`;
  if (items.length === 1) return itemLine(items[0]);
  const names = items.slice(0, 2).map((item) => item.name.trim() || 'Unnamed item');
  const more = items.length - names.length;
  return more ? `${names.join(', ')} and ${more} more` : names.join(' and ');
}

function Fact({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-start gap-3 bg-panel p-4">
      <span className="grid size-9 flex-none place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200">
        {icon}
      </span>
      <div className="min-w-0">
        <dt>{label}</dt>
        <dd className="font-semibold text-content">{value}</dd>
      </div>
    </div>
  );
}

/** One confirmation for standard, catalogue-prefilled and saved-draft submissions. */
export function RequisitionSubmissionConfirmation({
  requestId,
  title,
  itemCount,
  category,
  items = [],
  requiredDate,
  emergency = false,
  routingWarnings = [],
  onView,
  onCreateAnother,
  onBack,
  backLabel = 'Back to requests',
}: {
  requestId: number;
  title: string;
  itemCount: number;
  category: string;
  /** What was requested, for the Items summary. */
  items?: SubmittedItem[];
  /** The "needed by" date, as entered (YYYY-MM-DD). */
  requiredDate?: string;
  emergency?: boolean;
  /** Non-blocking staffing warnings reported by the pre-submission routing check. */
  routingWarnings?: string[];
  onView?: () => void;
  onCreateAnother: () => void;
  onBack: () => void;
  backLabel?: string;
}) {
  const code = requestId ? requestCode(requestId) : '';
  const [copied, setCopied] = useState(false);
  const confirmationRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The form's submit button may leave the workspace scrolled to its footer.
    // Start on the confirmation instead of keeping that old scroll position.
    confirmationRef.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' });
    headingRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      // Copying is a convenience; the code stays visible to select by hand.
    }
  }

  const name = title.trim();
  return (
    <div className="requisition-success-page">
      <section
        ref={confirmationRef}
        className="requisition-form-card requisition-success"
        aria-label="Submission confirmation"
      >
        <span className="requisition-success-icon" aria-hidden="true">
          <LuCheck size={34} strokeWidth={2.5} />
        </span>
        <h1 ref={headingRef} tabIndex={-1} className="requisition-success-title">Requisition submitted</h1>
        <p className="requisition-success-message">
          {routingWarnings.length
            ? name
              ? `“${name}” has been submitted successfully.`
              : 'Your requisition has been submitted successfully.'
            : name
              ? `“${name}” is on its way for approval.`
              : 'Your requisition is on its way for approval.'}{' '}
          We’ll notify you when its status changes.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          {code && (
            <button
              type="button"
              className="requisition-success-code"
              onClick={() => void copyCode()}
              aria-label={copied ? `${code} copied` : `Copy ${code}`}
              title="Copy the requisition number"
            >
              {code}
              {copied ? (
                <LuCheck size={15} aria-hidden="true" />
              ) : (
                <LuCopy size={15} aria-hidden="true" />
              )}
            </button>
          )}
          <Badge tone="warning" icon={<LuClock size={12} />}>
            Pending approval
          </Badge>
        </div>
        {routingWarnings.length > 0 && (
          <InlineAlert tone="warning" className="mt-4 w-full text-left">
            <strong>Staffing warnings from the routing check</strong>
            <p>The request was accepted. Staff may still need to be assigned before it can progress.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {routingWarnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          </InlineAlert>
        )}
        <dl className="requisition-success-facts">
          <Fact
            icon={<LuTag size={17} aria-hidden="true" />}
            label="Category"
            value={category || '—'}
          />
          <Fact
            icon={<LuPackage size={17} aria-hidden="true" />}
            label={itemCount === 1 ? 'Item' : `Items (${itemCount})`}
            value={itemsSummary(items, itemCount)}
          />
          <Fact
            icon={<LuCalendarDays size={17} aria-hidden="true" />}
            label="Needed by"
            value={requiredDate ? formatDate(requiredDate) : 'Not set'}
          />
          <Fact
            icon={<LuGauge size={17} aria-hidden="true" />}
            label="Urgency"
            value={emergency ? 'Emergency' : 'Normal'}
          />
        </dl>
        <div className="requisition-success-actions">
          {onView && (
            <Button onClick={onView} iconStart={<LuFileText size={16} />}>
              View requisition
            </Button>
          )}
          <Button variant="outline" onClick={onCreateAnother} iconStart={<LuPlus size={16} />}>
            Create another
          </Button>
          <Button variant="ghost" onClick={onBack} iconStart={<LuArrowLeft size={16} />}>
            {backLabel}
          </Button>
        </div>
      </section>
    </div>
  );
}
