import { useEffect, useId, useRef, useState } from 'react';
import { LuEllipsisVertical } from 'react-icons/lu';
import { IconButton } from '../../design-system/ui/index.ts';

export interface RowAction {
  label: string;
  onSelect: () => void;
}

/** A small "more actions" menu for one table row. Escape or a click outside closes it. */
export function RowActionsMenu({ label, actions }: { label: string; actions: RowAction[] }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    firstItem.current?.focus();
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={root} className="row-actions-menu relative inline-flex">
      <IconButton icon={<LuEllipsisVertical size={16} />} aria-label={label} aria-haspopup="menu" aria-expanded={open}
        aria-controls={open ? menuId : undefined} onClick={() => setOpen((value) => !value)} />
      {open && (
        <ul id={menuId} role="menu" aria-label={label}
          className="absolute right-0 top-full z-20 m-0 mt-1 min-w-32 list-none rounded-lg border border-line bg-panel p-1 shadow-lg">
          {actions.map((action, index) => (
            <li key={action.label} role="none">
              <button ref={index === 0 ? firstItem : undefined} type="button" role="menuitem"
                className="w-full rounded-md px-3 py-2 text-left text-xs font-semibold text-content hover:bg-surface focus-visible:bg-surface"
                onClick={() => { setOpen(false); action.onSelect(); }}>
                {action.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
