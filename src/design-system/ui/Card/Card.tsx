import type { ComponentPropsWithRef, ElementType, ReactNode } from 'react';
import { cx } from '../../../lib/cx.ts';

export type CardPadding = 'none' | 'sm' | 'md';

export type CardProps = {
  /** Which element to render: section (default when it has its own heading), article or div. */
  as?: 'div' | 'section' | 'article';
  /** md is 24px (default), sm 16px, none for cards that hold a full-width table. */
  padding?: CardPadding;
  /** Add a soft shadow. Cards have a border either way. */
  raised?: boolean;
  className?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithRef<'div'>, 'children' | 'className'>;

const paddings: Record<CardPadding, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
};

/**
 * A plain bordered container on the panel colour. It never sets its own outer margin:
 * the parent spaces cards with gap. Panel (with a title and actions) comes in Phase 4.
 */
export function Card({
  as = 'div',
  padding = 'md',
  raised = false,
  className,
  children,
  ...rest
}: CardProps) {
  const Element = as as ElementType;
  return (
    <Element
      className={cx(
        'min-w-0 rounded-card border border-line bg-panel text-content',
        paddings[padding],
        raised && 'shadow-card',
        className,
      )}
      {...rest}
    >
      {children}
    </Element>
  );
}
