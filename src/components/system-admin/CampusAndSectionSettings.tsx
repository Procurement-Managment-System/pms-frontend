import type { FormEvent } from 'react';
import { useId, useState } from 'react';
import { LuPencil, LuPlus, LuTrash2 } from 'react-icons/lu';
import { ApiError, request } from '../../api/client.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import {
  Badge,
  Button,
  DataTable,
  IconButton,
  Select,
} from '../../design-system/index.ts';
import { useOrganisationPagination } from './useOrganisationPagination.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import { OrganisationApproversDrawer } from './OrganisationApproversDrawer.tsx';
import { AddCampusDialog } from './AddCampusDialog.tsx';
import { DeleteSchoolDialog } from './DeleteSchoolDialog.tsx';
import { SchoolSectionsDrawer } from './SchoolSectionsDrawer.tsx';

export const campusDirectoryEndpoint = '/api/organisation-structure/physical-campuses/';
export type CampusOption = { id: number; name: string };
export type School = CampusOption & {
  campusId: number | null;
  code: string;
  status: string;
};
export type Section = CampusOption & { school: number; parent: number | null };
export type CampusFilter = number | 'unassigned' | null;
type SchoolApprovers = CampusOption & {
  academic_approver_name?: string | null;
  non_academic_approver_name?: string | null;
};

export function CampusAndSectionSettings({
  schools,
  onEditSchool,
  onSchoolDeleted,
  campusFilter = null,
  onCampusChange,
  onAddSchool,
}: {
  schools: School[];
  onEditSchool?: (id: number) => void;
  onSchoolDeleted?: () => void;
  campusFilter?: CampusFilter;
  onCampusChange?: (campus: CampusFilter) => void;
  onAddSchool?: () => void;
}) {
  const campuses = useApiCollection<CampusOption>(campusDirectoryEndpoint);
  const sections = useApiCollection<Section>('/api/organisation-structure/sections/');
  const approvers = useApiCollection<SchoolApprovers>(
    '/api/organisation-structure/schools/',
    Boolean(onCampusChange),
  );
  const campusForm = useId();
  const [addingCampus, setAddingCampus] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [schoolToDelete, setSchoolToDelete] = useState<School | null>(null);
  const [approvalSchool, setApprovalSchool] = useState<School | null>(null);
  const [deletedSchools, setDeletedSchools] = useState<number[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [canDeactivate, setCanDeactivate] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const page = useOrganisationPagination(
    schools.filter(
      (school) =>
        !deletedSchools.includes(school.id) &&
        (campusFilter === null ||
          school.campusId === (campusFilter === 'unassigned' ? null : campusFilter)),
    ),
  );
  const selected = schools.find((school) => school.id === selectedId);
  const sectionCounts = new Map<number, number>();
  for (const section of sections.records) {
    sectionCounts.set(section.school, (sectionCounts.get(section.school) ?? 0) + 1);
  }
  const approversBySchool = new Map(approvers.records.map((school) => [school.id, school]));

  function openSections(school: School) {
    setSelectedId(school.id);
  }

  async function addCampus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await campuses.save({
      name: String(new FormData(event.currentTarget).get('name') || '').trim(),
    });
    if (saved) {
      page.pagination.onPageChange(1);
      onCampusChange?.(saved.id);
      setAddingCampus(false);
    }
  }

  function closeDelete() {
    setDeleteError('');
    setCanDeactivate(false);
    setSchoolToDelete(null);
  }

  function removeSchoolFromDirectory(id: number) {
    setDeletedSchools((ids) => (ids.includes(id) ? ids : [...ids, id]));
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        {onCampusChange && (
          <label className="grid gap-1">
            Campus
            <Select
              value={campusFilter ?? ''}
              onChange={(event) => {
                page.pagination.onPageChange(1);
                const value = event.target.value;
                onCampusChange(value === 'unassigned' ? value : Number(value) || null);
              }}
            >
              <option value="">All campuses</option>
              {campuses.records.map((campus) => (
                <option key={campus.id} value={campus.id}>
                  {campus.name}
                </option>
              ))}
              <option value="unassigned">Unassigned campus</option>
            </Select>
          </label>
        )}
        <div className="ms-auto flex flex-wrap gap-2">
          <Button
            iconStart={<LuPlus />}
            onClick={() => {
              campuses.setError('');
              setAddingCampus(true);
            }}
          >
            Add campus
          </Button>
          {onAddSchool && (
            <Button variant="outline" iconStart={<LuPlus />} onClick={onAddSchool}>
              Add school
            </Button>
          )}
        </div>
      </div>
      {!addingCampus && <ApiFeedback {...campuses} />}
      <ApiFeedback {...approvers} />
      <DataTable
        label="Schools"
        framed={false}
        rows={page.rows}
        pagination={{
          ...page.pagination,
          onPageChange: (number) => {
            setSelectedId(null);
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
            align: 'start',
            cell: (school) => {
              const campusName = campuses.records.find(
                (campus) => campus.id === school.campusId,
              )?.name;
              return (
                <div className="grid gap-1">
                  <strong>{school.name}</strong>
                  <span className="text-muted">{school.code}</span>
                  {campusFilter === null && (
                    <span className="text-muted">
                      {campusName || (school.campusId ? '—' : 'Unassigned campus')}
                    </span>
                  )}
                </div>
              );
            },
          },
          {
            key: 'sections',
            header: 'Sections',
            hideBelow: 'lg',
            align: 'start',
            cell: (school) =>
              sections.loading || sections.error ? '—' : (sectionCounts.get(school.id) ?? 0),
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
            key: 'academic-approver',
            header: 'Academic approver',
            align: 'start',
            hideBelow: 'xl',
            cell: (school) =>
              approversBySchool.get(school.id)?.academic_approver_name || 'Unassigned',
          },
          {
            key: 'non-academic-approver',
            header: 'Non-academic approver',
            align: 'start',
            hideBelow: 'xl',
            cell: (school) =>
              approversBySchool.get(school.id)?.non_academic_approver_name || 'Unassigned',
          },
          {
            key: 'actions',
            header: 'Actions',
            cell: (school) => (
              <div
                role="group"
                aria-label={`Actions for ${school.name}`}
                className="flex flex-wrap items-center justify-end gap-1 whitespace-nowrap"
              >
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={`Manage sections for ${school.name}`}
                  aria-expanded={selectedId === school.id}
                  onClick={(event) => {
                    event.stopPropagation();
                    openSections(school);
                  }}
                >
                  Manage sections
                </Button>
                {school.status === 'Active' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(event) => {
                      event.stopPropagation();
                      setApprovalSchool(school);
                    }}
                    aria-label={`Manage approvers for ${school.name}`}
                  >
                    Approvers
                  </Button>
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
        empty={{
          title: campusFilter === null ? 'No schools configured' : 'No schools at this campus',
        }}
      />
      <AddCampusDialog
        open={addingCampus}
        formId={campusForm}
        busy={campuses.busy}
        feedback={<ApiFeedback {...campuses} />}
        onClose={() => setAddingCampus(false)}
        onSubmit={addCampus}
      />
      {approvalSchool && (
        <OrganisationApproversDrawer
          target={{ id: approvalSchool.id, name: approvalSchool.name, kind: 'schools' }}
          onClose={() => setApprovalSchool(null)}
          onSaved={approvers.reload}
        />
      )}
      {selected && (
        <SchoolSectionsDrawer
          school={selected}
          onClose={() => setSelectedId(null)}
          onSaved={sections.reload}
        />
      )}
      <DeleteSchoolDialog
        school={schoolToDelete}
        deleting={deleting}
        canDeactivate={canDeactivate}
        error={deleteError}
        onClose={closeDelete}
        onDeactivate={() => void deactivateSchool()}
        onDelete={() => void deleteSchool()}
      />
    </div>
  );
}
