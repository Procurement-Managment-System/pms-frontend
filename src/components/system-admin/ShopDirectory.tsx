import { useId, useState, type FormEvent } from 'react';
import { LuPencil, LuPlus } from 'react-icons/lu';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import {
  Button,
  Checkbox,
  DataTable,
  Dialog,
  IconButton,
  Input,
  SearchableSelect,
} from '../../design-system/index.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import {
  campusDirectoryEndpoint,
  type CampusFilter,
  type CampusOption,
} from './CampusAndSectionSettings.tsx';
import { useOrganisationPagination } from './useOrganisationPagination.ts';
import { OrganisationApproversDrawer } from './OrganisationApproversDrawer.tsx';

type Shop = {
  id: number;
  name: string;
  physical_campus: number | null;
  reviewers?: number[];
  services_approver_name?: string | null;
};
type Staff = { id: number; full_name: string; is_active: boolean; roles: string[] };

export function ShopDirectory({ campusFilter = null }: { campusFilter?: CampusFilter }) {
  const shops = useApiCollection<Shop>('/api/organisation-structure/shops/');
  const campuses = useApiCollection<CampusOption>(campusDirectoryEndpoint);
  const staff = useApiCollection<Staff>('/api/users/');
  const staffById = new Map(staff.records.map((user) => [user.id, user.full_name]));
  const page = useOrganisationPagination(
    shops.records.filter(
      (shop) =>
        campusFilter === null ||
        shop.physical_campus === (campusFilter === 'unassigned' ? null : campusFilter),
    ),
  );
  const formId = useId();
  const [editing, setEditing] = useState<Partial<Shop> | null>(null);
  const [approvalShop, setApprovalShop] = useState<Shop | null>(null);

  function openShop(shop: Partial<Shop>) {
    shops.setError('');
    setEditing(shop);
  }

  async function saveShop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const form = new FormData(event.currentTarget);
    const saved = await shops.save({
      id: editing.id,
      name: String(form.get('name') || '').trim(),
      physical_campus: editing.physical_campus ?? null,
      ...(editing.reviewers ? { reviewers: editing.reviewers } : {}),
    });
    if (saved) setEditing(null);
  }

  return (
    <>
      <DataTable
        label="Shops"
        framed={false}
        loading={shops.loading}
        error={editing ? '' : shops.error}
        onRetry={shops.reload}
        rows={page.rows}
        pagination={page.pagination}
        rowKey={(shop) => shop.id}
        toolbar={
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              iconStart={<LuPlus />}
              onClick={() =>
                openShop({ physical_campus: typeof campusFilter === 'number' ? campusFilter : null })
              }
            >
              Add shop
            </Button>
          </div>
        }
        columns={[
          {
            key: 'name',
            header: 'Shop',
            align: 'start',
            cell: (shop) => <strong>{shop.name}</strong>,
          },
          {
            key: 'campus',
            header: 'Campus',
            cell: (shop) =>
              campuses.records.find((campus) => campus.id === shop.physical_campus)?.name ||
              (shop.physical_campus ? '—' : 'Unassigned'),
          },
          {
            key: 'reviewers',
            header: 'Reviewers',
            cell: (shop) =>
              shop.reviewers
                ?.map((id) => staffById.get(id))
                .filter(Boolean)
                .join(', ') || 'Unassigned',
          },
          {
            key: 'approver',
            header: 'Shop services approver',
            align: 'start',
            cell: (shop) => shop.services_approver_name || 'Unassigned',
          },
          {
            key: 'actions',
            header: 'Actions',
            cell: (shop) => (
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setApprovalShop(shop)}
                  aria-label={`Manage approvers for ${shop.name}`}
                >
                  Approvers
                </Button>
                <IconButton
                  title="Edit shop"
                  aria-label={`Edit shop ${shop.name}`}
                  icon={<LuPencil />}
                  size="sm"
                  onClick={() => openShop(shop)}
                />
              </div>
            ),
          },
        ]}
        empty={{ title: 'No shops registered' }}
      />
      {approvalShop && (
        <OrganisationApproversDrawer
          target={{ id: approvalShop.id, name: approvalShop.name, kind: 'shops' }}
          onClose={() => setApprovalShop(null)}
          onSaved={shops.reload}
        />
      )}
      <Dialog
        open={editing !== null}
        onClose={() => {
          if (!shops.busy) setEditing(null);
        }}
        title={editing?.id ? 'Edit shop' : 'Register shop'}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={shops.busy}
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
            <Button type="submit" form={formId} disabled={shops.busy}>
              Save shop
            </Button>
          </>
        }
      >
        {editing && (
          <form id={formId} onSubmit={saveShop} className="grid gap-4">
            <label className="grid gap-1">
              Shop name
              <Input name="name" required maxLength={120} defaultValue={editing.name} />
            </label>
            <label className="grid gap-1">
              Campus
              <SearchableSelect
                value={editing.physical_campus ?? ''}
                onChange={(event) =>
                  setEditing({
                    ...editing,
                    physical_campus: Number(event.target.value) || null,
                  })
                }
                disabled={campuses.loading || Boolean(campuses.error)}
              >
                <option value="">Unassigned</option>
                {campuses.records.map((campus) => (
                  <option key={campus.id} value={campus.id}>
                    {campus.name}
                  </option>
                ))}
              </SearchableSelect>
            </label>
            <fieldset className="rounded-control border border-line p-3">
              <legend className="px-1 font-semibold">Shop reviewers</legend>
              <ApiFeedback {...staff} />
              <div className="grid max-h-52 gap-2 overflow-auto sm:grid-cols-2">
                {staff.records
                  .filter(
                    (user) =>
                      user.is_active &&
                      !(user.roles ?? []).some((role) =>
                        /^(supplier|store manager|auditor|internal auditor)$/i.test(role),
                      ),
                  )
                  .map((user) => (
                    <label key={user.id} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={editing.reviewers?.includes(user.id) ?? false}
                        onChange={(event) => {
                          const reviewers = editing.reviewers ?? [];
                          setEditing({
                            ...editing,
                            reviewers: event.target.checked
                              ? [...reviewers, user.id]
                              : reviewers.filter((id) => id !== user.id),
                          });
                        }}
                      />
                      {user.full_name}
                    </label>
                  ))}
              </div>
            </fieldset>
            <ApiFeedback {...campuses} />
            {shops.error && <p role="alert">{shops.error}</p>}
          </form>
        )}
      </Dialog>
    </>
  );
}
