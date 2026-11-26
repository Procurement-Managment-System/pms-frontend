import { useContext } from 'react';
import { LuSearch, LuX } from 'react-icons/lu';
import { FieldContext } from '../FormField/index.ts';
import { Input, type InputProps } from '../Input/index.ts';
import { cx } from '../../../lib/cx.ts';

export interface SearchInputProps extends Omit<
  InputProps,
  'type' | 'value' | 'onChange' | 'iconStart' | 'iconEnd'
> {
  value: string;
  onValueChange: (value: string) => void;
  /** Read by screen readers when there is no visible label. Defaults to "Search". */
  'aria-label'?: string;
}

/** A search box with a search icon and a clear button. */
export function SearchInput({
  value,
  onValueChange,
  placeholder = 'Search…',
  onKeyDown,
  ...props
}: SearchInputProps) {
  const { className, ...inputProps } = props;
  const insideField = useContext(FieldContext) !== null;
  return (
    <Input
      type="search"
      role="searchbox"
      aria-label={props['aria-label'] ?? (insideField || props.id ? undefined : 'Search')}
      className={cx('module-search-frame', className)}
      placeholder={placeholder}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && value) {
          event.preventDefault();
          onValueChange('');
        }
        onKeyDown?.(event);
      }}
      iconStart={<LuSearch />}
      iconEnd={
        value ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onValueChange('')}
            className="-mr-1 inline-flex rounded-sm p-1 text-muted hover:text-content focus-visible:outline-2 focus-visible:outline-brand-500"
          >
            <LuX aria-hidden="true" />
          </button>
        ) : undefined
      }
      {...inputProps}
    />
  );
}
