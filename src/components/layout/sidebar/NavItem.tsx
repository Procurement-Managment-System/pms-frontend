import type { IconType } from 'react-icons';
import { LuChevronDown } from 'react-icons/lu';
import { cx } from '../../../lib/cx.ts';

interface NavItemProps {
  label: string;
  icon?: IconType;
  current: boolean;
  onClick: () => void;
  /** Tooltip for the button; defaults to its label in either sidebar state. */
  title?: string;
  labelClassName?: string;
  labelTitle?: string;
  count?: number;
}

/** One sidebar destination. Shared by both sidebar looks. */
export function NavItem({
  label,
  icon: Icon,
  current,
  onClick,
  title,
  labelClassName,
  labelTitle,
  count,
}: NavItemProps) {
  return (
    <button
      type="button"
      title={title ?? label}
      aria-label={count !== undefined && count > 0 ? `${label} ${count}` : label}
      className={cx('nav-item', current && 'selected')}
      aria-current={current ? 'page' : undefined}
      onClick={onClick}
    >
      {Icon && <Icon size={20} aria-hidden="true" />}
      <span className={labelClassName} title={labelTitle}>
        {label}
      </span>
      {count !== undefined && count > 0 && (
        <>
          {' '}
          <small className="operational-nav-count">{count}</small>
        </>
      )}
    </button>
  );
}

/** The heading that folds a workspace sidebar group open and closed. */
export function NavGroupToggle({
  title,
  controls,
  open,
  onToggle,
}: {
  title: string;
  controls: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="nav-group-toggle"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
    >
      <span>{title}</span>
      <LuChevronDown className={open ? 'is-expanded' : ''} size={16} aria-hidden="true" />
    </button>
  );
}
