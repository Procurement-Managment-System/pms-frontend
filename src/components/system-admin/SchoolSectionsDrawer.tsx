import { useState, type FormEvent } from 'react';
import { LuPencil } from 'react-icons/lu';
import { Button, Drawer, IconButton, Input, Select } from '../../design-system/index.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import type { CampusOption, Section } from './CampusAndSectionSettings.tsx';

function SectionList({
  sections,
  onEdit,
  parent = null,
}: {
  sections: Section[];
  onEdit: (section: Section) => void;
  parent?: number | null;
}) {
  const children = sections.filter((section) => section.parent === parent);
  if (!children.length) return null;
  return (
    <ul className="my-2 divide-y divide-line rounded-control border border-line">
      {children.map((section) => (
        <li key={section.id}>
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            {section.name}
            <IconButton
              size="sm"
              icon={<LuPencil />}
              aria-label={`Edit section ${section.name}`}
              onClick={() => onEdit(section)}
            />
          </div>
          <div className="ms-3">
            <SectionList sections={sections} parent={section.id} onEdit={onEdit} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SchoolSectionsDrawer({
  school,
  onClose,
  onSaved,
}: {
  school: CampusOption;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const sections = useApiCollection<Section>('/api/organisation-structure/sections/');
  const [draft, setDraft] = useState<Partial<Section> | null>(null);
  const ownSections = sections.records.filter((section) => section.school === school.id);

  async function saveSection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const saved = await sections.save({
      ...(draft?.id ? { id: draft.id } : {}),
      name: String(data.get('name') || ''),
      school: school.id,
      parent: Number(data.get('parent')) || null,
    });
    if (saved) {
      setDraft(null);
      onSaved?.();
    }
  }

  function canParent(candidate: Section) {
    const byId = new Map(ownSections.map((section) => [section.id, section]));
    let current: Section | undefined = candidate;
    while (current) {
      if (current.id === draft?.id) return false;
      current = current.parent ? byId.get(current.parent) : undefined;
    }
    return true;
  }

  function close() {
    if (sections.busy) return;
    onClose();
  }

  return (
    <Drawer
      open
      title={`Manage sections — ${school.name}`}
      onClose={close}
      footer={<Button disabled={sections.busy} onClick={close}>Done</Button>}
    >
      <section aria-label={`Sections for ${school.name}`} className="grid gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 text-base font-semibold">Sections</h3>
          <Button
            type="button"
            variant="secondary"
            aria-expanded={draft !== null}
            aria-label={draft ? 'Cancel section edit' : `Add section to ${school.name}`}
            disabled={sections.loading || sections.busy}
            onClick={() => {
              sections.setError('');
              setDraft(draft ? null : {});
            }}
          >
            {draft ? 'Cancel edit' : 'Add section'}
          </Button>
        </div>
        <ApiFeedback {...sections} />
        <SectionList
          sections={ownSections}
          onEdit={(section) => {
            sections.setError('');
            setDraft(section);
          }}
        />
        {!ownSections.length && !sections.loading && !sections.error && (
          <p className="my-2 text-sm text-muted">No sections configured.</p>
        )}
        {draft && (
          <form
            className="mt-3 flex flex-wrap items-end gap-3"
            key={draft.id ?? 'new'}
            onSubmit={(event) => void saveSection(event)}
          >
            <label className="grid gap-1">
              Section name <Input name="name" required maxLength={120} defaultValue={draft.name} />
            </label>
            {ownSections.length > 0 && (
              <label className="grid gap-1">
                Parent section
                <Select name="parent" defaultValue={draft.parent ?? ''}>
                  <option value="">None</option>
                  {ownSections.filter(canParent).map((section) => (
                    <option key={section.id} value={section.id}>{section.name}</option>
                  ))}
                </Select>
              </label>
            )}
            <Button type="submit" disabled={sections.busy}>Save section</Button>
          </form>
        )}
      </section>
    </Drawer>
  );
}
