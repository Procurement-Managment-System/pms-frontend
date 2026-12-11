import type { FormEvent, ReactNode } from 'react';
import { Button, Dialog, Input } from '../../design-system/index.ts';

export function AddCampusDialog({
  open,
  formId,
  busy,
  feedback,
  onClose,
  onSubmit,
}: {
  open: boolean;
  formId: string;
  busy: boolean;
  feedback: ReactNode;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <Dialog
      open={open}
      title="Add campus"
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button type="submit" form={formId} disabled={busy}>Save campus</Button>
        </>
      }
    >
      {open && (
        <form id={formId} className="grid gap-3" onSubmit={onSubmit}>
          <label className="grid gap-1">
            Campus name <Input name="name" required maxLength={120} />
          </label>
          {feedback}
        </form>
      )}
    </Dialog>
  );
}
