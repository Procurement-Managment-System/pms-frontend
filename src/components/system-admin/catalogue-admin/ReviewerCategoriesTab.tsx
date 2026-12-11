import { useState } from 'react';
import { LuPencil, LuPlus } from 'react-icons/lu';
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
type SharedDepartment = Choice & {
  reviewer_staff: number[];
  reviewer_names: Record<number, string>;
};
const structure = '/api/organisation-structure/';

export function ReviewerCategoriesTab() {
  const categories = useApiCollection<Category>(`${structure}reviewer-categories/`);
  const departments = useApiCollection<SharedDepartment>(`${structure}shared-departments/`);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Category | null>(null);
  const selectedDepartment = departments.records.find((department) => department.id === draft?.department);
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
            header: 'Department reviewers',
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
                disabled={categories.busy || departments.loading}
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
              const { name, department } = draft;
              if (await categories.save(draft, { name, department })) setDraft(null);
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
                  setDraft({ ...draft, department: Number(event.target.value) });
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
            <section className="grid gap-2 rounded-lg border border-line bg-table p-4">
              <h3 className="font-semibold">Reviewers from this department</h3>
              <p className="m-0 text-sm text-muted">
                Everyone with the Reviewer role in this shared department can review this category.
                Manage the department’s reviewer staff under Organisation &amp; users → Organisations.
              </p>
              {selectedDepartment?.reviewer_staff.length ? (
                <ul className="m-0 grid gap-1 pl-5 text-sm">
                  {selectedDepartment.reviewer_staff.map((id) => (
                    <li key={id}>{selectedDepartment.reviewer_names[id] ?? `Staff #${id}`}</li>
                  ))}
                </ul>
              ) : draft.department > 0 ? (
                <p className="m-0 text-sm text-muted">No reviewer staff are assigned to this department yet.</p>
              ) : null}
            </section>
          </form>
        </Drawer>
      )}
    </div>
  );
}
