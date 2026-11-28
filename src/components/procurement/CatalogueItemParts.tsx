import {
  LuCheck,
  LuPackage,
  LuShoppingCart,
  LuTrash2,
  LuTrendingUp,
  LuWrench,
} from 'react-icons/lu';
import { Badge, Button } from '../../design-system/index.ts';
import type { CatalogueBrowserItem } from './CatalogueBrowser.tsx';

/** Shared item pieces used by both the catalogue list and board. */
export function CatalogueItemActions({
  item,
  quantity,
  busy,
  onRequest,
  onRemove,
  onDelete,
}: {
  item: CatalogueBrowserItem;
  quantity: number;
  busy: boolean;
  onRequest: (item: CatalogueBrowserItem) => void;
  onRemove?: (item: CatalogueBrowserItem) => void;
  onDelete?: (item: CatalogueBrowserItem) => void;
}) {
  return (
    <div className="catalogue-browser-actions">
      {quantity > 0 && onRemove && (
        <Button
          variant="ghost"
          size="sm"
          className="catalogue-browser-icon-button"
          aria-label={`Remove ${item.name} from cart`}
          title="Remove from requisition"
          onClick={() => onRemove(item)}
        >
          <LuTrash2 size={15} aria-hidden="true" />
        </Button>
      )}
      <Button
        variant={quantity ? 'secondary' : 'outline'}
        size="sm"
        className="catalogue-browser-request"
        disabled={busy}
        aria-label={`${quantity ? 'Add another' : 'Request'} ${item.name}`}
        iconStart={quantity ? <LuCheck size={15} /> : <LuShoppingCart size={15} />}
        onClick={() => onRequest(item)}
      >
        {quantity ? 'Add another' : 'Request'}
      </Button>
      {onDelete && (
        <Button
          variant="ghost"
          size="sm"
          className="catalogue-browser-icon-button catalogue-browser-delete"
          disabled={busy}
          aria-label={`Delete ${item.name}`}
          title="Delete from catalogue"
          onClick={() => onDelete(item)}
        >
          <LuTrash2 size={15} aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}

export function UsageBadge({ usage }: { usage?: CatalogueBrowserItem['usage'] }) {
  if (usage === 'High')
    return (
      <Badge tone="brand" icon={<LuTrendingUp size={12} />}>
        High usage
      </Badge>
    );
  return usage === 'Low' ? <Badge>Low usage</Badge> : null;
}

export function TypeIcon({ type, size }: { type: CatalogueBrowserItem['type']; size: number }) {
  const Icon = type === 'Service' ? LuWrench : LuPackage;
  return <Icon size={size} aria-hidden="true" />;
}

export function TypeLabel({ type }: { type: CatalogueBrowserItem['type'] }) {
  return (
    <span className="catalogue-browser-type">
      <TypeIcon type={type} size={15} /> {type}
    </span>
  );
}

/** Usage badge, a bar relative to the most-requested item, and the 90-day request count. */
export function DemandMeter({
  usage,
  requests,
  maxRequests,
}: {
  usage?: CatalogueBrowserItem['usage'];
  requests: number;
  maxRequests: number;
}) {
  return (
    <div className="catalogue-browser-demand">
      <UsageBadge usage={usage} />
      <svg className="catalogue-browser-meter" aria-hidden="true" preserveAspectRatio="none">
        <rect width="100%" height="100%" rx="2" className="catalogue-browser-meter-track" />
        <rect
          width={`${Math.round((requests / Math.max(1, maxRequests)) * 100)}%`}
          height="100%"
          rx="2"
          className="catalogue-browser-meter-value"
        />
      </svg>
      <span className="catalogue-browser-caption">
        {requests} {requests === 1 ? 'request' : 'requests'} · 90 days
      </span>
    </div>
  );
}
