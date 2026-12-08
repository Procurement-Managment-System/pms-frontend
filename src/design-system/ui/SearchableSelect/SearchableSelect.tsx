import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { LuCheck, LuSearch } from 'react-icons/lu';
import { cx } from '../../../lib/cx.ts';

/** Lists with more options than this open a search panel instead of the browser's own list. */
export const SEARCH_THRESHOLD = 8;

export interface SearchableSelectProps extends ComponentPropsWithRef<'select'> {
  /** Keep this select native even on screens that enable searching for every dropdown. */
  enableSearch?: boolean;
  /** Lists longer than this get the search panel. Default 8. */
  searchThreshold?: number;
  searchPlaceholder?: string;
}

interface PanelOption {
  index: number;
  value: string;
  label: string;
  disabled: boolean;
  /** Stays visible whatever is typed, e.g. "Other". Set with `data-pinned` on the <option>. */
  pinned: boolean;
  placeholder: boolean;
  text: string;
}

interface PanelPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().trim();

function readOptions(select: HTMLSelectElement): PanelOption[] {
  return Array.from(select.options).map((option, index) => ({
    index,
    value: option.value,
    label: option.label || option.text,
    disabled: option.disabled,
    pinned: option.dataset.pinned !== undefined,
    placeholder: option.value === '' && index === 0,
    // `data-search` adds words that are not in the label, such as an item code.
    text: normalize(`${option.label || option.text} ${option.dataset.search ?? ''}`),
  }));
}

/** Options that count towards "long": not the empty first placeholder. */
export function countChoices(select: HTMLSelectElement) {
  return readOptions(select).filter((option) => !option.placeholder).length;
}

export function filterOptions(options: PanelOption[], query: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return options;
  return options.filter((option) => option.pinned || (!option.placeholder && words.every((word) => option.text.includes(word))));
}

function setRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') ref(value);
  else if (ref) (ref as { current: T | null }).current = value;
}

/** Sets the select's value as if the person picked it, so React's onChange runs with a real event. */
function chooseValue(select: HTMLSelectElement, value: string) {
  if (select.value === value) return;
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
  setter?.call(select, value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

/** The page container that carries the theme's colours, so the panel matches light and dark mode. */
function panelHost(select: HTMLSelectElement) {
  return (
    select.closest('dialog') ??
    select.closest<HTMLElement>('.app, .department-head-screen, [class*="theme-"]') ??
    document.body
  );
}

/** The select's visible label without the option text a wrapping <label> also contains. */
function fieldLabel(select: HTMLSelectElement) {
  const aria = select.getAttribute('aria-label');
  if (aria) return aria;
  const label = select.labels?.[0];
  if (!label) return 'options';
  const copy = label.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('select, option, small, [role="alert"]').forEach((node) => node.remove());
  return copy.textContent?.replace(/\s+/g, ' ').replace(/\*/g, '').trim() || 'options';
}

function measure(select: HTMLSelectElement, host: HTMLElement): PanelPosition {
  const rect = select.getBoundingClientRect();
  // A transformed host (such as a centred dialog) makes "fixed" relative to itself, not the window.
  const offset = host !== document.body && getComputedStyle(host).transform !== 'none' ? host.getBoundingClientRect() : { left: 0, top: 0 };
  const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
  const width = Math.min(Math.max(rect.width, 260), viewportWidth - 16);
  const left = Math.min(Math.max(8, rect.left), viewportWidth - width - 8) - offset.left;
  const below = window.innerHeight - rect.bottom - 12;
  const above = rect.top - 12;
  if (below < 240 && above > below) {
    return { left, width, bottom: window.innerHeight - rect.top + 4 + offset.top, maxHeight: Math.min(360, above) };
  }
  return { left, width, top: rect.bottom + 4 - offset.top, maxHeight: Math.min(360, below) };
}

/**
 * A drop-in for <select>. Short lists behave exactly like the browser's own select.
 * Long lists (more than `searchThreshold` options) open a panel with a search box when clicked
 * or when a key is pressed on them, so a person can type to find an option.
 * The select itself stays on the page: its look, value, form validation and onChange are unchanged.
 * On touch screens the phone's own picker is kept.
 */
export function SearchableSelect({
  enableSearch = true,
  searchThreshold = SEARCH_THRESHOLD,
  searchPlaceholder = 'Type to search…',
  ref,
  onMouseDown,
  onKeyDown,
  ...props
}: SearchableSelectProps) {
  const selectRef = useRef<HTMLSelectElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<PanelOption[]>([]);
  const [active, setActive] = useState(-1);
  const [position, setPosition] = useState<PanelPosition | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const id = useId();
  const listId = `${id}-list`;
  const searchable = !props.multiple && !(Number(props.size) > 1);
  const visible = open ? filterOptions(options, query) : [];
  const matchCount = visible.filter((option) => !option.pinned && !option.placeholder).length;

  const attach = useCallback((node: HTMLSelectElement | null) => {
    selectRef.current = node;
    setRef(ref, node);
  }, [ref]);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    setQuery('');
    if (refocus) selectRef.current?.focus();
  }, []);

  function isLong(select: HTMLSelectElement) {
    const appShell = select.closest<HTMLElement>('.app.app-shell');
    const useSearchEverywhere = ['system-admin', 'cfo', 'budget-holder'].includes(appShell?.dataset.role ?? '');
    const threshold = useSearchEverywhere ? 0 : searchThreshold;
    return (useSearchEverywhere || enableSearch) && searchable && !select.disabled && countChoices(select) > threshold;
  }

  function openPanel(select: HTMLSelectElement, initialQuery = '') {
    const all = readOptions(select);
    const nextHost = panelHost(select);
    const shown = filterOptions(all, initialQuery);
    const current = shown.findIndex((option) => option.value === select.value && !option.disabled);
    setOptions(all);
    setQuery(initialQuery);
    setActive(current >= 0 && !initialQuery ? current : shown.findIndex((option) => !option.disabled));
    setHost(nextHost);
    setPosition(measure(select, nextHost));
    setOpen(true);
  }

  function handleMouseDown(event: ReactMouseEvent<HTMLSelectElement>) {
    onMouseDown?.(event);
    const select = event.currentTarget;
    if (event.defaultPrevented || event.button !== 0 || !isLong(select)) return;
    if (window.matchMedia?.('(pointer: coarse)').matches) return;
    event.preventDefault();
    select.focus();
    if (open) close();
    else openPanel(select);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLSelectElement>) {
    onKeyDown?.(event);
    const select = event.currentTarget;
    if (event.defaultPrevented || open || !isLong(select)) return;
    const printable = event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (printable || ['ArrowDown', 'ArrowUp', 'Enter', ' ', 'F4'].includes(event.key)) {
      event.preventDefault();
      openPanel(select, printable ? event.key : '');
    }
  }

  function choose(option: PanelOption | undefined) {
    const select = selectRef.current;
    if (!option || option.disabled || !select) return;
    close();
    chooseValue(select, option.value);
  }

  function moveActive(step: number, from = active) {
    if (!visible.length) return;
    let next = from;
    for (let count = 0; count < visible.length; count += 1) {
      next = (next + step + visible.length) % visible.length;
      if (!visible[next]?.disabled) break;
    }
    setActive(next);
  }

  function handleSearchKey(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') { event.preventDefault(); moveActive(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); moveActive(-1); }
    else if (event.key === 'Home') { event.preventDefault(); moveActive(1, -1); }
    else if (event.key === 'End') { event.preventDefault(); moveActive(-1, visible.length); }
    else if (event.key === 'Enter') { event.preventDefault(); choose(visible[active]); }
    else if (event.key === 'Escape') {
      // Stop a surrounding dialog from closing too.
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      close();
    }
  }

  useLayoutEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open || active < 0) return;
    const item = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    item?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || selectRef.current?.contains(target)) return;
      close(false);
    };
    const reposition = (event: Event) => {
      if (event.type === 'scroll' && panelRef.current?.contains(event.target as Node)) return;
      const select = selectRef.current;
      if (select && host) setPosition(measure(select, host));
    };
    document.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open, host, close]);

  const label = open && selectRef.current ? fieldLabel(selectRef.current) : 'options';

  return (
    <>
      <select
        {...props}
        ref={attach}
        onMouseDown={handleMouseDown}
        onKeyDown={handleKeyDown}
        aria-expanded={open || undefined}
        aria-controls={open ? listId : props['aria-controls']}
      />
      {open && host && position && createPortal(
        <div
          ref={panelRef}
          data-searchable-select-panel=""
          className="fixed z-[2147483000] flex flex-col overflow-hidden rounded-lg border border-line bg-panel text-left text-sm text-content shadow-xl"
          // height: auto overrides page rules such as `.app > div { height: 100% }` that would stretch the panel.
          style={{ left: position.left, width: position.width, top: position.top, bottom: position.bottom, maxHeight: position.maxHeight, height: 'auto' }}
        >
          <div className="relative border-b border-line p-2">
            <LuSearch aria-hidden="true" size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              ref={inputRef}
              data-ds=""
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={active >= 0 && visible[active] ? `${id}-option-${visible[active]!.index}` : undefined}
              aria-label={`Search ${label}`}
              placeholder={searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(event) => {
                const next = event.target.value;
                setQuery(next);
                const shown = filterOptions(options, next);
                const firstMatch = shown.findIndex((option) => !option.disabled && !option.pinned && !option.placeholder);
                setActive(firstMatch >= 0 ? firstMatch : shown.findIndex((option) => !option.disabled));
              }}
              onKeyDown={handleSearchKey}
              className="h-9 w-full rounded-md border border-line bg-surface pl-8 pr-3 text-sm text-content outline-none placeholder:text-muted focus:border-accent"
            />
          </div>
          <ul ref={listRef} id={listId} role="listbox" aria-label={label} className="m-0 min-h-0 flex-initial list-none overflow-y-auto p-1">
            {visible.map((option, row) => {
              const selected = option.value === selectRef.current?.value;
              return (
                <li
                  key={option.index}
                  id={`${id}-option-${option.index}`}
                  data-index={row}
                  role="option"
                  aria-selected={selected}
                  aria-disabled={option.disabled || undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => { if (!option.disabled) setActive(row); }}
                  onClick={() => choose(option)}
                  className={cx(
                    'flex cursor-pointer items-center gap-2 rounded-md px-3 py-2',
                    row === active && 'bg-accent/10',
                    option.disabled && 'cursor-not-allowed opacity-50',
                    option.placeholder && 'text-muted',
                    option.pinned && query && 'border-t border-line',
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {selected && <LuCheck aria-hidden="true" size={15} className="shrink-0 text-accent" />}
                </li>
              );
            })}
          </ul>
          {query && matchCount === 0 && <p className="m-0 border-t border-line px-3 py-2 text-xs text-muted">No matches for “{query}”.</p>}
          <p className="sr-only" role="status" aria-live="polite">{query ? `${matchCount} result${matchCount === 1 ? '' : 's'}` : ''}</p>
        </div>,
        host,
      )}
    </>
  );
}
