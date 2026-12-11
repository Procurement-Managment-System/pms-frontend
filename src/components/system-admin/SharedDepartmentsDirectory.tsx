import { useId, useState } from 'react';
import { LuPencil, LuPlus, LuX } from 'react-icons/lu';
import {
  Button,
  Drawer,
  IconButton,
  Input,
  ListTable,
  SearchableSelect,
  SearchInput,
  TableToolbar,
} from '../../design-system/index.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';

type Person = { id: number; name: string };
type Department = {
  id: number;
  name: string;
  code: string;
  head: number | null;
  head_name: string | null;
  reviewer_staff: number[];
  reviewer_names: Record<number, string>;
};
const structure = '/api/organisation-structure/';

export function SharedDepartmentsDirectory({ onSaved }: { onSaved?: () => void }) {
  const departments = useApiCollection<Department>(`${structure}shared-departments/`);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Department | null>(null);
  const candidates = useApiCollection<Person>(
    `${structure}department-reviewer-candidates/`,
    draft !== null,
  );
  const form = useId();
  const rows = departments.records.filter((entry) =>
    `${entry.name} ${entry.code}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const close = () => {
    if (!departments.busy) setDraft(null);
  };
  const staff = candidates.loading || candidates.error ? [] : candidates.records;

  return (
    <>
      <ListTable
        label="Shared departments"
        title="Shared departments"
        countLabel={`${rows.length} ${rows.length === 1 ? 'department' : 'departments'}`}
        rows={rows}
        rowKey={(row) => row.id}
        loading={departments.loading}
        error={draft ? undefined : departments.error}
        onRetry={departments.reload}
        empty={{
          title: query.trim() ? 'No matching shared departments' : 'No shared departments yet',
        }}
        pageResetKey={query}
        hideSinglePageFooter
        toolbar={
          <TableToolbar
            search={
              <SearchInput
                value={query}
                onValueChange={setQuery}
                placeholder="Find a shared department"
                aria-label="Find a shared department"
              />
            }
            filters={
              <Button
                iconStart={<LuPlus />}
                onClick={() => {
                  departments.setError('');
                  setDraft({
                    id: 0,
                    name: '',
                    code: '',
                    head: null,
                    head_name: null,
                    reviewer_staff: [],
                    reviewer_names: {},
                  });
                }}
              >
                Add department
              </Button>
            }
          />
        }
        columns={[
          {
            key: 'name',
            header: 'Department',
            align: 'start',
            cell: (row) => (
              <div className="grid gap-1">
                <strong>{row.name}</strong>
                <span className="text-muted">{row.code}</span>
              </div>
            ),
          },
          {
            key: 'head',
            header: 'Department head',
            align: 'start',
            cell: (row) => row.head_name || 'Unassigned',
          },
          {
            key: 'reviewers',
            header: 'Reviewer staff',
            align: 'start',
            cell: (row) =>
              row.reviewer_staff
                .map((id) => row.reviewer_names[id])
                .filter(Boolean)
                .join(', ') || 'Unassigned',
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'end',
            cell: (row) => (
              <IconButton
                icon={<LuPencil />}
                size="sm"
                aria-label={`Edit shared department ${row.name}`}
                onClick={() => {
                  departments.setError('');
                  setDraft(row);
                }}
              />
            ),
          },
        ]}
      />
      {draft && (
        <Drawer
          open
          title={draft.id ? 'Edit shared department' : 'Add shared department'}
          onClose={close}
          footer={
            <>
              <Button variant="outline" disabled={departments.busy} onClick={close}>
                Cancel
              </Button>
              <Button
                type="submit"
                form={form}
                disabled={departments.busy || candidates.loading || Boolean(candidates.error)}
              >
                Save department
              </Button>
            </>
          }
        >
          <form
            id={form}
            className="grid gap-4 p-5"
            onSubmit={async (event) => {
              event.preventDefault();
              const current = departments.records.find((entry) => entry.id === draft.id);
              const { name, head, reviewer_staff } = draft;
              if (
                await departments.save(draft, {
                  name,
                  ...(head !== current?.head ? { head } : {}),
                  ...(reviewer_staff !== current?.reviewer_staff ? { reviewer_staff } : {}),
                })
              ) {
                setDraft(null);
                onSaved?.();
              }
            }}
          >
            <ApiFeedback {...departments} />
            <ApiFeedback {...candidates} />
            <label className="grid gap-1">
              Department name
              <Input
                required
                maxLength={120}
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              />
            </label>
            <label className="grid gap-1">
              Department head
              <SearchableSelect
                value={draft.head ?? ''}
                disabled={departments.busy || candidates.loading || Boolean(candidates.error)}
                onChange={(event) =>
                  setDraft({ ...draft, head: Number(event.target.value) || null })
                }
              >
                <option value="">Unassigned</option>
                {draft.head && !staff.some((person) => person.id === draft.head) && (
                  <option value={draft.head} disabled>
                    {draft.head_name ?? 'Current department head'}
                  </option>
                )}
                {staff.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </SearchableSelect>
            </label>
            <fieldset className="grid gap-2">
              <legend className="mb-2 font-semibold">Reviewer staff</legend>
              {draft.reviewer_staff.map((id) => {
                const name =
                  staff.find((person) => person.id === id)?.name ??
                  draft.reviewer_names[id] ??
                  `Staff #${id}`;
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between rounded-control border border-line px-3"
                  >
                    {name}
                    <IconButton
                      size="sm"
                      icon={<LuX />}
                      aria-label={`Remove ${name}`}
                      disabled={departments.busy}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          reviewer_staff: draft.reviewer_staff.filter((person) => person !== id),
                        })
                      }
                    />
                  </div>
                );
              })}
              <SearchableSelect
                aria-label="Add reviewer staff"
                value=""
                disabled={departments.busy || candidates.loading || Boolean(candidates.error)}
                onChange={(event) => {
                  const id = Number(event.target.value);
                  if (id) setDraft({ ...draft, reviewer_staff: [...draft.reviewer_staff, id] });
                }}
              >
                <option value="">Add staff</option>
                {staff
                  .filter((person) => !draft.reviewer_staff.includes(person.id))
                  .map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
              </SearchableSelect>
            </fieldset>
          </form>
        </Drawer>
      )}
    </>
  );
}
