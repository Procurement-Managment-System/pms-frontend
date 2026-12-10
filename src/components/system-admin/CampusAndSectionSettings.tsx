import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { LuPencil, LuTrash2 } from 'react-icons/lu';
import { ApiError, request } from '../../api/client.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import {
  Badge,
  Button,
  DataTable,
  Dialog,
  IconButton,
  Input,
  Select,
} from '../../design-system/index.ts';
import { useOrganisationPagination } from './useOrganisationPagination.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import { OrganisationApproversDrawer } from './OrganisationApproversDrawer.tsx';

export const campusDirectoryEndpoint = '/api/organisation-structure/physical-campuses/';
export type CampusOption = { id: number; name: string };
type School = CampusOption & {
  campusId: number | null;
  code: string;
  owner: string;
  address: string;
  status: string;
};
type Section = CampusOption & { school: number; parent: number | null };

function SectionList({ sections, parent = null }: { sections: Section[]; parent?: number | null }) {
  const children = sections.filter((section) => section.parent === parent);
  if (!children.length) return null;
  return (
    <ul className="my-2 space-y-1 border-l border-line pl-4">
      {children.map((section) => (
        <li key={section.id}>
          {section.name}
          <SectionList sections={sections} parent={section.id} />
        </li>
      ))}
    </ul>
  );
}

export function CampusAndSectionSettings({
  schools,
  onEditSchool,
  onSchoolDeleted,
}: {
  schools: School[];
  onEditSchool?: (id: number) => void;
  onSchoolDeleted?: () => void;
}) {
  const campuses = useApiCollection<CampusOption>(campusDirectoryEndpoint);
  const sections = useApiCollection<Section>('/api/organisation-structure/sections/');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [addingSection, setAddingSection] = useState(false);
  const [schoolToDelete, setSchoolToDelete] = useState<School | null>(null);
  const [approvalSchool, setApprovalSchool] = useState<School | null>(null);
  const [deletedSchools, setDeletedSchools] = useState<number[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [canDeactivate, setCanDeactivate] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const page = useOrganisationPagination(
    schools.filter((school) => !deletedSchools.includes(school.id)),
  );
  const selected = schools.find((school) => school.id === selectedId);
  const sectionPanel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (selectedId !== null) sectionPanel.current?.focus();
  }, [selectedId]);
  const ownSections = sections.records.filter((section) => section.school === selectedId);

  function openSections(school: School) {
    if (selectedId === school.id) {
      sectionPanel.current?.focus();
      return;
    }
    setSelectedId(school.id);
    setAddingSection(false);
  }

  async function addCampus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await campuses.save({ name: String(new FormData(form).get('name') || '') })) form.reset();
  }

  async function addSection(event: FormEvent<HTMLFormElement>, school: number) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const saved = await sections.save({
      name: String(data.get('name') || ''),
      school,
      parent: Number(data.get('parent')) || null,
    });
    if (saved) setAddingSection(false);
  }

  function closeDelete() {
    setDeleteError('');
    setCanDeactivate(false);
    setSchoolToDelete(null);
  }

  function removeSchoolFromDirectory(id: number) {
    setDeletedSchools((ids) => ids.includes(id) ? ids : [...ids, id]);
    if (selectedId === id) setSelectedId(null);
    closeDelete();
    onSchoolDeleted?.();
  }

  async function deleteSchool() {
    if (!schoolToDelete || deleting) return;
    setDeleting(true);
    try {
      await request(`/api/organisation-structure/schools/${schoolToDelete.id}/`, {
        method: 'DELETE',
      });
      removeSchoolFromDirectory(schoolToDelete.id);
    } catch (error) {
      setCanDeactivate(error instanceof ApiError && error.status === 409);
      setDeleteError(error instanceof Error ? error.message : 'Unable to delete school.');
    } finally {
      setDeleting(false);
    }
  }

  async function deactivateSchool() {
    if (!schoolToDelete || deleting) return;
    setDeleting(true);
    try {
      await request(`/api/campuses/${schoolToDelete.id}/`, { method: 'DELETE' });
      removeSchoolFromDirectory(schoolToDelete.id);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Unable to deactivate school.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div role="region" aria-label="School directory" className="space-y-4">
      <details>
        <summary className="cursor-pointer text-sm font-semibold">Add campus</summary>
        <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={addCampus}>
          <label className="grid gap-1">
            Campus name
            <Input name="name" required maxLength={120} />
          </label>
          <Button type="submit" disabled={campuses.loading || campuses.busy}>
            Save campus
          </Button>
        </form>
      </details>
      <ApiFeedback {...campuses} />
      <DataTable
        label="Schools"
        framed={false}
        rows={page.rows}
        pagination={{
          ...page.pagination,
          onPageChange: (number) => {
            setSelectedId(null);
            setAddingSection(false);
            page.pagination.onPageChange(number);
          },
        }}
        rowKey={(school) => school.id}
        activeRow={{
          activeKey: selectedId,
          onActivate: openSections,
        }}
        columns={[
          {
            key: 'school',
            header: 'School',
            cell: (school) => (
              <div className="grid justify-items-start gap-1">
                <strong>{school.name}</strong>
                <button
                  type="button"
                  className="cursor-pointer text-sm underline underline-offset-2"
                  aria-label={`Manage sections for ${school.name}`}
                  aria-expanded={selectedId === school.id}
                  onClick={(event) => {
                    event.stopPropagation();
                    openSections(school);
                  }}
                >
                  Manage sections
                </button>
              </div>
            ),
          },
          {
            key: 'campus',
            header: 'Campus',
            cell: (school) =>
              campuses.records.find((campus) => campus.id === school.campusId)?.name ||
              (school.campusId ? '?' : 'Unassigned'),
          },
          { key: 'code', header: 'School code', cell: (school) => school.code || '?' },
          {
            key: 'owner',
            header: 'Head of school',
            cell: (school) => school.owner || 'Unassigned',
          },
          {
            key: 'address',
            header: 'Delivery address',
            hideBelow: 'lg',
            cell: (school) => school.address || '?',
          },
          {
            key: 'status',
            header: 'Status',
            cell: (school) => (
              <Badge tone={school.status === 'Active' ? 'success' : 'neutral'}>
                {school.status}
              </Badge>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            cell: (school) => (
              <div role="group" aria-label={`Actions for ${school.name}`} className="flex gap-1">
                {school.status === 'Active' && (
                  <Button size="sm" variant="outline" onClick={(event) => {
                    event.stopPropagation();
                    setApprovalSchool(school);
                  }} aria-label={`Manage approvers for ${school.name}`}>Approvers</Button>
                )}
                {onEditSchool && (
                  <IconButton
                    title="Edit school"
                    size="sm"
                    icon={<LuPencil />}
                    aria-label={`Edit school ${school.name}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onEditSchool(school.id);
                    }}
                  />
                )}
                <IconButton
                  title="Delete school"
                  size="sm"
                  icon={<LuTrash2 />}
                  aria-label={`Delete school ${school.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setSchoolToDelete(school);
                  }}
                />
              </div>
            ),
          },
        ]}
        empty={{ title: 'No schools configured' }}
      />
      {approvalSchool && (
        <OrganisationApproversDrawer
          target={{ id: approvalSchool.id, name: approvalSchool.name, kind: 'schools' }}
          onClose={() => setApprovalSchool(null)}
        />
      )}
      {selected && (
        <section
          ref={sectionPanel}
          tabIndex={-1}
          aria-label={`Sections for ${selected.name}`}
          className="rounded-lg border border-line p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 text-base font-semibold">{selected.name} sections</h3>
            <Button
              type="button"
              variant="secondary"
              aria-expanded={addingSection}
              aria-label={
                addingSection ? 'Cancel adding section' : `Add section to ${selected.name}`
              }
              disabled={sections.loading || sections.busy}
              onClick={() => setAddingSection(!addingSection)}
            >
              {addingSection ? 'Cancel' : 'Add section'}
            </Button>
          </div>
          <ApiFeedback {...sections} />
          <SectionList sections={ownSections} />
          {!ownSections.length && !sections.loading && !sections.error && (
            <p className="my-2 text-sm text-muted">No sections configured.</p>
          )}
          {addingSection && (
            <form
              className="mt-3 flex flex-wrap items-end gap-3"
              onSubmit={(event) => void addSection(event, selected.id)}
            >
              <label className="grid gap-1">
                Section name <Input name="name" required maxLength={120} />
              </label>
              {ownSections.length > 0 && (
                <label className="grid gap-1">
                  Parent section
                  <Select name="parent" defaultValue="">
                    <option value="">None</option>
                    {ownSections.map((section) => (
                      <option key={section.id} value={section.id}>
                        {section.name}
                      </option>
                    ))}
                  </Select>
                </label>
              )}
              <Button type="submit" disabled={sections.busy}>
                Save section
              </Button>
            </form>
          )}
        </section>
      )}
      <Dialog
        open={schoolToDelete !== null}
        onClose={() => {
          if (!deleting) closeDelete();
        }}
        title={schoolToDelete ? `Delete ${schoolToDelete.name}?` : 'Delete school'}
        description="Permanently delete an unused school. If linked records prevent deletion, deactivate it to remove it from active lists while preserving its history."
        footer={
          <>
            <Button type="button" variant="secondary" disabled={deleting} onClick={closeDelete}>
              Cancel
            </Button>
            {canDeactivate && <Button type="button" variant="secondary" disabled={deleting} onClick={() => void deactivateSchool()}>
              Deactivate and keep history
            </Button>}
            <Button
              type="button"
              variant="danger"
              disabled={deleting}
              onClick={() => void deleteSchool()}
            >
              Delete school
            </Button>
          </>
        }
      >
        {deleteError && (
          <p role="alert" className="api-error">
            {deleteError}
          </p>
        )}
      </Dialog>
    </div>
  );
}
