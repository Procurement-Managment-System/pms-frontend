import { Button, Dialog } from '../../design-system/index.ts';
import type { School } from './CampusAndSectionSettings.tsx';

export function DeleteSchoolDialog({
  school,
  deleting,
  canDeactivate,
  error,
  onClose,
  onDeactivate,
  onDelete,
}: {
  school: School | null;
  deleting: boolean;
  canDeactivate: boolean;
  error: string;
  onClose: () => void;
  onDeactivate: () => void;
  onDelete: () => void;
}) {
  return (
    <Dialog
      open={school !== null}
      onClose={() => {
        if (!deleting) onClose();
      }}
      title={school ? `Delete ${school.name}?` : 'Delete school'}
      description="Permanently delete an unused school. If linked records prevent deletion, deactivate it to remove it from active lists while preserving its history."
      footer={
        <>
          <Button type="button" variant="secondary" disabled={deleting} onClick={onClose}>Cancel</Button>
          {canDeactivate && (
            <Button type="button" variant="secondary" disabled={deleting} onClick={onDeactivate}>
              Deactivate and keep history
            </Button>
          )}
          <Button type="button" variant="danger" disabled={deleting} onClick={onDelete}>
            Delete school
          </Button>
        </>
      }
    >
      {error && <p role="alert" className="api-error">{error}</p>}
    </Dialog>
  );
}
