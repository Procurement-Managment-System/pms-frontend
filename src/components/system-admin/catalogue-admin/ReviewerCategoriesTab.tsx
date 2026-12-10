import { useState } from 'react';
import {
  Button,
  Drawer,
  Input,
  ListTable,
  SearchInput,
  Select,
} from '../../../design-system/index.ts';
import { useApiCollection } from '../../../hooks/useApiCollection.ts';
import { ApiFeedback } from '../../ui/ApiFeedback.tsx';

type Choice = { id: number; name: string };
type Category = Choice & { department: number; reviewers: number[] };
const structure = '/api/organisation-structure/';

export function ReviewerCategoriesTab() {
  const categories = useApiCollection<Category>(`${structure}reviewer-categories/`);
  const departments = useApiCollection<Choice>('/api/requisition-lookups/departments/');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Category | null>(null);
  const candidates = useApiCollection<Choice>(
    `${structure}reviewer-candidates/?department=${draft?.department ?? 0}`,
    Boolean(draft?.department),
  );
  const available = candidates.loading || candidates.error ? [] : candidates.records;
  const close = () => {
    if (!categories.busy) setDraft(null);
  };
  const rows = categories.records.filter((category) =>
    category.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <>
      <ApiFeedback {...categories} />
      <ListTable
        label="Reviewer categories"
        title="Reviewer categories"
        countLabel={`${rows.length} ${rows.length === 1 ? 'category' : 'categories'}`}
        rows={rows}
        rowKey={(row) => row.id}
        loading={categories.loading}
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchInput
              value={query}
              onValueChange={setQuery}
              aria-label="Find a reviewer category"
              placeholder="Find a reviewer category"
            />
            <Button onClick={() => setDraft({ id: 0, name: '', department: 0, reviewers: [] })}>
              Add reviewer category
            </Button>
          </div>
        }
        columns={[
          { key: 'name', header: 'Category', cell: (row) => row.name },
          {
            key: 'department',
            header: 'Shared department',
            cell: (row) =>
              departments.records.find((department) => department.id === row.department)?.name ??
              '—',
          },
          { key: 'reviewers', header: 'Reviewers', cell: (row) => row.reviewers.length },
          {
            key: 'actions',
            header: 'Actions',
            align: 'end',
            cell: (row) => (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setDraft(row)}
                aria-label={`Edit ${row.name}`}
              >
                Edit
              </Button>
            ),
          },
        ]}
      />
      {draft && (
        <Drawer
          open
          onClose={close}
          title={draft.id ? 'Edit reviewer category' : 'Add reviewer category'}
          footer={
            <>
              <Button variant="outline" onClick={close}>
                Cancel
              </Button>
              <Button
                type="submit"
                form="reviewer-category-form"
                disabled={categories.busy || candidates.loading}
              >
                Save category
              </Button>
            </>
          }
        >
          <form
            id="reviewer-category-form"
            className="grid gap-4 p-5"
            onSubmit={async (event) => {
              event.preventDefault();
              const { name, department, reviewers } = draft;
              if (await categories.save(draft, { name, department, reviewers })) setDraft(null);
            }}
          >
            <ApiFeedback {...categories} />
            <ApiFeedback {...departments} />
            <label className="grid gap-1">
              Category name
              <Input
                required
                maxLength={100}
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              />
            </label>
            <label className="grid gap-1">
              Shared department
              <Select
                required
                value={draft.department || ''}
                onChange={(event) => {
                  setDraft({ ...draft, department: Number(event.target.value), reviewers: [] });
                }}
              >
                <option value="">Choose a department</option>
                {departments.records.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </Select>
            </label>
            <section className="grid gap-2">
              <h3 className="font-semibold">Reviewers</h3>
              <p className="text-sm text-muted">Reviewers cover all schools and shops.</p>
              {draft.department > 0 && <ApiFeedback {...candidates} />}
              {draft.reviewers.map((id) => {
                const name = available.find((person) => person.id === id)?.name;
                return (
                  <div key={id} className="flex items-center justify-between gap-2">
                    <span>
                      {name ??
                        (candidates.loading
                          ? `Staff #${id}`
                          : `Staff #${id} · Eligibility unavailable`)}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          reviewers: draft.reviewers.filter((reviewer) => reviewer !== id),
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                );
              })}
              <label className="grid gap-1">
                Add reviewer
                <Select
                  value=""
                  disabled={!draft.department || candidates.loading || Boolean(candidates.error)}
                  onChange={(event) => {
                    const id = Number(event.target.value);
                    if (id) {
                      setDraft({ ...draft, reviewers: [...draft.reviewers, id] });
                    }
                  }}
                >
                  <option value="">Select an eligible reviewer</option>
                  {available
                    .filter((person) => !draft.reviewers.includes(person.id))
                    .map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                </Select>
              </label>
            </section>
          </form>
        </Drawer>
      )}
    </>
  );
}
