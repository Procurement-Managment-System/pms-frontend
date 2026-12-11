import { useState } from 'react';
import { LuPencil, LuPlus, LuX } from 'react-icons/lu';
import {
  Button,
  Drawer,
  IconButton,
  Input,
  ListTable,
  SearchInput,
  Select,
  TableToolbar,
} from '../../../design-system/index.ts';
import { useApiCollection } from '../../../hooks/useApiCollection.ts';
import { ApiFeedback } from '../../ui/ApiFeedback.tsx';

type Choice = { id: number; name: string };
type Category = Choice & {
  department: number;
  reviewers: number[];
  reviewer_names?: Record<number, string>;
};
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
    <div className="reviewer-categories-list">
      <ListTable
        label="Reviewer categories"
        title="Reviewer categories"
        countLabel={`${rows.length} ${rows.length === 1 ? 'category' : 'categories'}`}
        rows={rows}
        rowKey={(row) => row.id}
        loading={categories.loading}
        error={draft ? undefined : categories.error || departments.error}
        onRetry={() => {
          categories.reload();
          departments.reload();
        }}
        pageResetKey={query}
        hideSinglePageFooter
        empty={{
          title: query.trim() ? 'No matching reviewer categories' : 'No reviewer categories yet',
        }}
        toolbar={
          <TableToolbar
            search={
              <SearchInput
                value={query}
                onValueChange={setQuery}
                aria-label="Find a reviewer category"
                placeholder="Find a reviewer category"
              />
            }
            filters={
              <Button
                iconStart={<LuPlus />}
                onClick={() => {
                  categories.setError('');
                  setDraft({ id: 0, name: '', department: 0, reviewers: [] });
                }}
              >
                Add reviewer category
              </Button>
            }
          />
        }
        columns={[
          {
            key: 'name',
            header: 'Category',
            align: 'start',
            cell: (row) => <strong>{row.name}</strong>,
          },
          {
            key: 'department',
            header: 'Shared department',
            align: 'start',
            cell: (row) =>
              departments.records.find((department) => department.id === row.department)?.name ??
              '—',
          },
          {
            key: 'reviewers',
            header: 'Reviewers',
            align: 'start',
            cell: (row) =>
              row.reviewers.map((id) => row.reviewer_names?.[id] ?? `Staff #${id}`).join(', ') ||
              'Unassigned',
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'end',
            cell: (row) => (
              <IconButton
                size="sm"
                icon={<LuPencil />}
                onClick={() => {
                  categories.setError('');
                  setDraft(row);
                }}
                aria-label={`Edit ${row.name}`}
              />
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
              <h3 className="reviewer-category-reviewer-heading font-semibold">Reviewers</h3>
              <p className="text-sm text-muted">Reviewers cover all schools and shops.</p>
              {draft.department > 0 && <ApiFeedback {...candidates} />}
              {draft.reviewers.map((id) => {
                const name =
                  available.find((person) => person.id === id)?.name ?? draft.reviewer_names?.[id];
                return (
                  <div key={id} className="reviewer-category-person">
                    <span>
                      {name ??
                        (candidates.loading
                          ? `Staff #${id}`
                          : `Staff #${id} · Eligibility unavailable`)}
                    </span>
                    <IconButton
                      size="sm"
                      icon={<LuX />}
                      aria-label={`Remove ${name ?? `staff #${id}`}`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          reviewers: draft.reviewers.filter((reviewer) => reviewer !== id),
                        })
                      }
                    />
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
    </div>
  );
}
