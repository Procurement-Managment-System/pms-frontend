export interface PanelOption {
  index: number;
  value: string;
  label: string;
  disabled: boolean;
  /** Stays visible whatever is typed, e.g. "Other". Set with `data-pinned` on the <option>. */
  pinned: boolean;
  placeholder: boolean;
  text: string;
}

export const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().trim();

export function readOptions(select: HTMLSelectElement): PanelOption[] {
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
