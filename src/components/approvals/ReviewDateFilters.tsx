type Props = {
  from: string;
  to: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
};

/** Submitted-date range for the request review lists. */
export function ReviewDateFilters({ from, to, onFromChange, onToChange }: Props) {
  return (
    <div className="frr-advanced-filters" id="frr-advanced-filters">
      <label>
        Submitted from
        <input
          type="date"
          value={from}
          max={to || undefined}
          onChange={(event) => onFromChange(event.target.value)}
        />
      </label>
      <label>
        Submitted to
        <input
          type="date"
          value={to}
          min={from || undefined}
          onChange={(event) => onToChange(event.target.value)}
        />
      </label>
      {(from || to) && (
        <button
          type="button"
          onClick={() => {
            onFromChange('');
            onToChange('');
          }}
        >
          Clear dates
        </button>
      )}
    </div>
  );
}
