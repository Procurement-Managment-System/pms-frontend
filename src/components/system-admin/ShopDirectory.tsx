import { useId, useState, type FormEvent } from 'react';
import { LuPencil, LuPlus } from 'react-icons/lu';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import {
  Button,
  DataTable,
  Dialog,
  IconButton,
  SearchableSelect,
} from '../../design-system/index.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import { campusDirectoryEndpoint, type CampusOption } from './CampusAndSectionSettings.tsx';
import { useOrganisationPagination } from './useOrganisationPagination.ts';

type Shop = { id: number; name: string; physical_campus: number | null };

export function ShopDirectory() {
  const shops = useApiCollection<Shop>('/api/organisation-structure/shops/');
  const campuses = useApiCollection<CampusOption>(campusDirectoryEndpoint);
  const page = useOrganisationPagination(shops.records);
  const formId = useId();
  const [editing, setEditing] = useState<Partial<Shop> | null>(null);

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
          <Button
            type="button"
            variant="outline"
            iconStart={<LuPlus />}
            onClick={() => openShop({})}
          >
            Register shop
          </Button>
        }
        columns={[
          { key: 'name', header: 'Shop', cell: (shop) => <strong>{shop.name}</strong> },
          {
            key: 'campus',
            header: 'Campus',
            cell: (shop) =>
              campuses.records.find((campus) => campus.id === shop.physical_campus)?.name ||
              (shop.physical_campus ? '—' : 'Unassigned'),
          },
          {
            key: 'actions',
            header: 'Actions',
            cell: (shop) => (
              <IconButton
                title="Edit shop"
                aria-label={`Edit shop ${shop.name}`}
                icon={<LuPencil />}
                size="sm"
                onClick={() => openShop(shop)}
              />
            ),
          },
        ]}
        empty={{ title: 'No shops registered' }}
      />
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
              <input
                name="name"
                required
                maxLength={120}
                defaultValue={editing.name}
                className="rounded-lg border border-line px-3 py-2"
              />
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
            <ApiFeedback {...campuses} />
            {shops.error && <p role="alert">{shops.error}</p>}
          </form>
        )}
      </Dialog>
    </>
  );
}
