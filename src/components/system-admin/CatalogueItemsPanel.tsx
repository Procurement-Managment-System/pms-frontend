import { adminConfigurationApi } from '../../api/settings/systemSettings.ts';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { LuArrowRight, LuPlus, LuX } from 'react-icons/lu';
import {
  catalogueItemsApi,
  type CatalogueItem,
  type CatalogueItemPayload,
} from '../../api/settings/systemSettings.ts';

interface Category {
  name: string;
  code: string;
}

interface ItemForm {
  name: string;
  code: string;
  description: string;
  type: CatalogueItemPayload['type'];
  is_active: boolean;
}

const emptyForm: ItemForm = {
  name: '',
  code: '',
  description: '',
  type: 'goods',
  is_active: true,
};

export function CatalogueItemsPanel({
  category,
  onClose,
  onItemCountChange,
}: {
  category: Category;
  onClose: () => void;
  onItemCountChange: (count: number) => void;
}) {
  const [items, setItems] = useState<CatalogueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editing, setEditing] = useState<CatalogueItem | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ItemForm>(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchItems = useCallback(
    () => catalogueItemsApi.listCatalogueItems(category.name),
    [category.name],
  );

  const refreshItems = useCallback(async () => {
    setError('');
    try {
      const loaded = await fetchItems();
      setItems(loaded);
      onItemCountChange(loaded.filter((item) => item.is_active).length);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load category items.');
    }
  }, [fetchItems, onItemCountChange]);

  useEffect(() => {
    let current = true;
    fetchItems()
      .then((loaded) => {
        if (!current) return;
        setItems(loaded);
        onItemCountChange(loaded.filter((item) => item.is_active).length);
      })
      .catch((reason: unknown) => {
        if (current)
          setError(reason instanceof Error ? reason.message : 'Unable to load category items.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [fetchItems, onItemCountChange]);

  async function startAdd() {
    let code: string;
    try {
      code = (await adminConfigurationApi.reserveCode('item')).code;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not generate a code.');
      return;
    }
    setEditing(null);
    setShowForm(true);
    setForm({ ...emptyForm, code });
    setError('');
    setSuccess('');
  }

  function startEdit(item: CatalogueItem) {
    setEditing(item);
    setShowForm(true);
    setForm({
      name: item.name,
      code: item.code,
      description: item.description,
      type: item.type,
      is_active: item.is_active,
    });
    setError('');
    setSuccess('');
  }

  async function saveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = form.name.trim();
    const code = form.code.trim();
    if (!name || !code) {
      setError('Name and code are required.');
      return;
    }
    if (
      items.some(
        (item) => item.id !== editing?.id && item.code.trim().toLowerCase() === code.toLowerCase(),
      )
    ) {
      setError('An item with this code already exists in the category.');
      return;
    }

    const payload: CatalogueItemPayload = {
      ...form,
      name,
      code,
      description: form.description.trim(),
      category: category.name,
    };
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (editing) await catalogueItemsApi.updateCatalogueItem(editing.id, payload);
      else await catalogueItemsApi.createCatalogueItem(payload);
      setSuccess(editing ? 'Catalogue item updated.' : 'Catalogue item added.');
      setEditing(null);
      setShowForm(false);
      setForm({ ...emptyForm, code });
      await refreshItems();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save catalogue item.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="sa-surface mt-5" aria-label={`Items in ${category.name}`}>
      <div className="sa-section-heading">
        <div>
          <h2>Items in {category.name}</h2>
          <small>
            {category.code} · {items.filter((item) => item.is_active).length} active items
          </small>
        </div>
        <div className="sa-actions">
          <button className="primary-button" type="button" onClick={startAdd}>
            <LuPlus />
            Add item
          </button>
          <button className="sa-button" type="button" aria-label="Close items" onClick={onClose}>
            <LuX />
          </button>
        </div>
      </div>

      {error && (
        <p className="sa-callout" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="sa-callout" role="status">
          {success}
        </p>
      )}

      {loading ? (
        <p role="status">Loading items…</p>
      ) : items.length ? (
        <div className="sa-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Type</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.code || '—'}</td>
                  <td>
                    <b>{item.name}</b>
                    {item.description && <small>{item.description}</small>}
                  </td>
                  <td>{item.type}</td>
                  <td>
                    <span className={`sa-badge ${item.is_active ? 'sa-good' : 'sa-danger'}`}>
                      <i />
                      {item.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <button className="text-button" type="button" onClick={() => startEdit(item)}>
                      Edit <LuArrowRight />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : !error ? (
        <div className="sa-empty">
          <h3>No items in this category yet</h3>
          <p>Add a catalogue item to make it available for requisitions.</p>
        </div>
      ) : null}

      {showForm && (
        <form className="sa-form-grid" onSubmit={(event) => void saveItem(event)}>
          <label>
            Name
            <input
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </label>
          <label>
            Code
            <input required value={form.code} readOnly />
          </label>
          <label>
            Type
            <select
              value={form.type}
              onChange={(event) =>
                setForm({ ...form, type: event.target.value as CatalogueItemPayload['type'] })
              }
            >
              <option value="goods">Goods</option>
              <option value="services">Services</option>
            </select>
          </label>
          <label>
            Status
            <select
              value={form.is_active ? 'active' : 'inactive'}
              onChange={(event) => setForm({ ...form, is_active: event.target.value === 'active' })}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
          <label className="sa-wide">
            Description
            <textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
          </label>
          <div className="sa-wide sa-actions justify-end">
            <button
              className="sa-button"
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditing(null);
                setForm(emptyForm);
              }}
            >
              Cancel
            </button>
            <button className="primary-button" type="submit" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save item' : 'Add item'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
