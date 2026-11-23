import { useState } from 'react';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import { SearchableSelect } from '../../design-system/ui/index.ts';

export interface RecordField {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'checkbox' | 'textarea';
  required?: boolean;
  nullable?: boolean;
  options?: { value: string; label: string }[];
}
type RecordData = { id: number | string; [key: string]: unknown };
export function ApiRecords({
  title,
  path,
  fields,
  defaults = {},
  canCreate = true,
}: {
  title: string;
  path: string;
  fields: RecordField[];
  defaults?: Record<string, unknown>;
  canCreate?: boolean;
}) {
  const api = useApiCollection<RecordData>(path);
  const [draft, setDraft] = useState<RecordData | null>(null);
  return (
    <section className="card detail-card">
      <div className="card-heading">
        <h2>{title}</h2>
        {canCreate && (
          <button className="primary-button" onClick={() => setDraft({ ...defaults, id: '' })}>
            Add {title.toLowerCase()}
          </button>
        )}
      </div>
      <ApiFeedback {...api} />
      {!api.loading && !api.records.length && <p>No records have been configured.</p>}
      <div className="api-record-list">
        {api.records.map((record) => (
          <article key={record.id}>
            <div>
              <strong>
                {String(record.name ?? record.label ?? record.title ?? `Record ${record.id}`)}
              </strong>
              {'value' in record && <p>Value: {String(record.value ?? '')}</p>}
              <p>
                {fields
                  .filter((field) => !['name', 'label', 'description', 'value'].includes(field.key))
                  .map(
                    (field) =>
                      `${field.label}: ${field.options?.find((item) => item.value === String(record[field.key]))?.label ?? String(record[field.key] ?? '')}`,
                  )
                  .join(' · ')}
              </p>
            </div>
            <button
              className="text-button"
              disabled={record.is_editable === false}
              onClick={() => setDraft({ ...record, ...(record.is_secret ? { value: '' } : {}) })}
            >
              Edit
            </button>
          </article>
        ))}
      </div>
      {draft && (
        <div
          className="dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !api.busy) setDraft(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="record-editor-title"
            className="item-dialog"
          >
            <h2 id="record-editor-title">
              {draft.id ? 'Edit' : 'Add'} {title.toLowerCase()}
            </h2>
            <ApiFeedback {...api} />
            <form
              className="api-record-form"
              onSubmit={async (event) => {
                event.preventDefault();
                const payload = Object.fromEntries(
                  fields.map((field) => [
                    field.key,
                    field.nullable && !draft[field.key]
                      ? null
                      : field.type === 'number'
                        ? draft[field.key] === ''
                          ? null
                          : Number(draft[field.key])
                        : field.type === 'checkbox'
                          ? Boolean(draft[field.key])
                          : (draft[field.key] ?? ''),
                  ]),
                );
                const saved = await api.save(draft, { ...defaults, ...payload });
                if (saved) setDraft(null);
              }}
            >
              {fields.map((field) => (
                <label key={field.key}>
                  {field.label}
                  {field.options ? (
                    <SearchableSelect
                      required={field.required}
                      value={String(draft[field.key] ?? '')}
                      onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })}
                    >
                      <option value="">Select {field.label.toLowerCase()}</option>
                      {field.options.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </SearchableSelect>
                  ) : field.type === 'textarea' ? (
                    <textarea
                      required={field.required}
                      value={String(draft[field.key] ?? '')}
                      onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })}
                    />
                  ) : (
                    <input
                      type={field.type ?? 'text'}
                      required={field.required}
                      checked={field.type === 'checkbox' ? Boolean(draft[field.key]) : undefined}
                      value={field.type === 'checkbox' ? undefined : String(draft[field.key] ?? '')}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          [field.key]:
                            field.type === 'checkbox' ? event.target.checked : event.target.value,
                        })
                      }
                    />
                  )}
                </label>
              ))}
              <div className="dialog-actions">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={api.busy}
                  onClick={() => setDraft(null)}
                >
                  Cancel
                </button>
                <button className="primary-button" disabled={api.busy}>
                  Save changes
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
