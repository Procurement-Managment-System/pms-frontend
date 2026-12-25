import { useEffect, useRef, useState, type FormEvent } from 'react';
import { insertSelectedItem, itemsForKind } from '../../utils/requisitionItemSelection.ts';
import {
  MAX_SUPPORTING_DOCUMENT_SIZE,
  calculateItemTotal,
  validateRequisition,
} from '../../utils/requisitionFormUtils.ts';
import type {
  LineKind,
  RequestKind,
  RequisitionItem,
  RequisitionPayload,
  RequisitionValidationIssue,
} from '../../types';
import { ApiError } from '../../api/requisitions/ApiClient.ts';
import { urgencyForDate } from '../../utils/requisitionUrgency.ts';
import {
  requisitionsApi,
  type RequisitionAttachment,
} from '../../api/requisitions/requisitions.ts';
import { clarificationsApi } from '../../api/requisitions/clarifications.ts';
import { useClarifications } from './useClarifications.ts';
import { RequisitionMapper } from '../../api/requisitions/RequisitionMapper.ts';
import {
  requisitionService,
  type RequisitionService,
  type SavedRequisition,
} from '../../api/requisitions/RequisitionService.ts';
import {
  KIND_REQUIRED,
  requisitionStepForField,
  createEmptyForm,
  createItem,
  uniqueByField,
  validateApiRules,
} from '../../types/requisition.ts';

interface Options {
  initialForm?: RequisitionPayload;
  service?: RequisitionService;
  draftId?: number;
  onSubmitted?: (requestId: number, routingWarnings: string[]) => void;
  onDraftSaved?: (draftId: number, status: SavedRequisition['status']) => Promise<void> | void;
}

/** Owns the form state and the save/submit workflow; the modal only renders. */
export function useRequisitionForm({
  initialForm,
  service = requisitionService,
  draftId: initialDraftId,
  onSubmitted,
  onDraftSaved,
}: Options = {}) {
  const [formState, setForm] = useState<RequisitionPayload>(() =>
    initialDraftId === undefined && initialForm ? initialForm : createEmptyForm(),
  );
  const form: RequisitionPayload = {
    ...formState,
    priority: urgencyForDate(formState.requiredDate) ?? 'normal',
  };
  const [issues, setIssues] = useState<RequisitionValidationIssue[]>([]);
  const [notice, setNotice] = useState('');
  const [savedDocuments, setSavedDocuments] = useState<RequisitionAttachment[]>([]);
  const [actionError, setActionError] = useState('');
  const [draftLoadResult, setDraftLoadResult] = useState<{
    key: string;
    error: string;
  } | null>(null);
  const [documentError, setDocumentError] = useState('');
  const [draftId, setDraftId] = useState<number | undefined>(initialDraftId);
  const [isReturned, setIsReturned] = useState(false);
  const [loadRevision, setLoadRevision] = useState(0);
  const draftLoadKey = `${draftId ?? ''}:${loadRevision}`;
  // Draft this form just saved: it is not reloaded, which would reset the category filter.
  const ownSavedDraftId = useRef<number | undefined>(undefined);
  const formLoading = draftId !== undefined && draftLoadResult?.key !== draftLoadKey;
  const draftLoadError = draftLoadResult?.key === draftLoadKey ? draftLoadResult.error : '';
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [clarifications, setClarifications] = useClarifications(draftId);

  useEffect(() => {
    if (draftId === undefined) return;
    if (ownSavedDraftId.current === draftId && loadRevision === 0) {
      setDraftLoadResult({ key: draftLoadKey, error: '' });
      return;
    }
    let active = true;
    let loadError = '';
    service
      .getDraft(draftId)
      .then((record) => {
        if (!active) return;
        if (record.status !== 'DRAFT' && record.status !== 'RETURNED_FOR_REVISION') {
          throw new Error('This requisition is no longer an editable draft.');
        }
        setIsReturned(record.status === 'RETURNED_FOR_REVISION');
        setForm(RequisitionMapper.fromRecord(record));
        setSavedDocuments(record.attachments ?? []);
      })
      .catch((reason: unknown) => {
        if (active)
          loadError =
            reason instanceof Error ? reason.message : 'The saved draft could not be loaded.';
      })
      .finally(() => {
        if (active) setDraftLoadResult({ key: draftLoadKey, error: loadError });
      });
    return () => {
      active = false;
    };
  }, [draftId, draftLoadKey, loadRevision, service]);

  const setField = <K extends keyof RequisitionPayload>(key: K, value: RequisitionPayload[K]) => {
    setActionError('');
    setForm((current) => ({ ...current, [key]: value }));
  };

  const chooseCategory = (category: string) => {
    setActionError('');
    setForm((current) => {
      return {
        ...current,
        category,
        requestKind: category === 'Other' ? current.requestKind || 'goods' : current.requestKind,
        items: current.items.map((item) =>
          item.catalogueItemId === null && !item.name.trim() && !item.specification.trim()
            ? { ...item, isCustom: category === 'Other' }
            : item,
        ),
      };
    });
    clearIssue('category');
    clearIssue('requestKind');
  };

  const getFieldError = (field: string) => issues.find((issue) => issue.field === field)?.message;

  const validateFields = (fields: string[]) => {
    const matching = (field: string) =>
      fields.some((root) => field === root || field.startsWith(`${root}.`));
    const found = uniqueByField([...validateRequisition(form), ...validateApiRules(form)]).filter(
      (issue) => matching(issue.field),
    );
    setIssues((current) =>
      uniqueByField([...current.filter((issue) => !matching(issue.field)), ...found]),
    );
    return found.length === 0;
  };

  const getItemTotal = (item: RequisitionItem) => calculateItemTotal(item, form.requestKind);
  const grandTotal = form.items.reduce((sum, item) => sum + getItemTotal(item), 0);

  const clearIssue = (field: string) =>
    setIssues((current) => current.filter((issue) => issue.field !== field));

  const chooseKind = (kind: RequestKind) => {
    if (kind === form.requestKind) return;
    setForm((current) => ({ ...current, requestKind: kind, items: itemsForKind(current, kind) }));
    clearIssue('requestKind');
  };

  const addItem = (
    selection?: Pick<RequisitionItem, 'catalogueItemId' | 'name' | 'isCustom'> & { unit?: string; catalogue?: RequisitionItem['catalogue'] },
    itemKind?: LineKind,
  ) => {
    if (!form.requestKind) {
      setIssues((current) =>
        uniqueByField([...current, { field: 'requestKind', message: KIND_REQUIRED }]),
      );
      return;
    }
    setForm((current) => {
      const kindPatch = current.requestKind === 'mixed' ? { itemKind: itemKind ?? 'goods' } : {};
      return {
        ...current,
        items: selection
          ? insertSelectedItem(current.items, { ...createItem(), ...selection, ...kindPatch })
          : [
              ...current.items,
              {
                ...createItem(),
                ...(current.category === 'Other' ? { isCustom: true } : {}),
                ...kindPatch,
              },
            ],
      };
    });
  };

  const updateItem = (id: string, patch: Partial<RequisitionItem>) =>
    setForm((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));

  const removeItem = (id: string) =>
    setForm((current) =>
      current.items.length > 1
        ? { ...current, items: current.items.filter((item) => item.id !== id) }
        : current,
    );

  const addDocuments = (files: File[]) => {
    const tooLarge = files.filter((file) => file.size > MAX_SUPPORTING_DOCUMENT_SIZE);
    const allowedExtensions = new Set(['pdf', 'png', 'jpg', 'jpeg', 'doc', 'docx', 'xls', 'xlsx']);
    const accepted = files.filter((file) => {
      const extension = file.name.split('.').at(-1)?.toLowerCase() ?? '';
      return file.size <= MAX_SUPPORTING_DOCUMENT_SIZE && allowedExtensions.has(extension);
    });
    setForm((current) => ({
      ...current,
      supportingDocuments: [...current.supportingDocuments, ...accepted],
    }));
    const invalidType = files.some((file) => {
      const extension = file.name.split('.').at(-1)?.toLowerCase() ?? '';
      return !allowedExtensions.has(extension);
    });
    setDocumentError(
      invalidType
        ? 'Select a supported document file.'
        : tooLarge.length > 0
          ? `${tooLarge.map((file) => file.name).join(', ')} exceeded the 5 MB per-file limit and were not added.`
          : '',
    );
  };

  const removeDocument = (index: number) =>
    setForm((current) => ({
      ...current,
      supportingDocuments: current.supportingDocuments.filter((_, i) => i !== index),
    }));

  const run = async (
    action: () => Promise<void>,
    failureMessage = 'The request could not be completed. Please try again.',
  ) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setActionError('');
    try {
      await action();
    } catch (error) {
      const mapped =
        error instanceof ApiError
          ? RequisitionMapper.toIssues(error, form)
          : [
              {
                field: 'form',
                message: error instanceof Error ? error.message : 'The request failed.',
              },
            ];
      const uniqueIssues = uniqueByField(mapped);
      setIssues(uniqueIssues);
      setActionError(uniqueIssues.map((issue) => issue.message).join(' ') || failureMessage);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const persistDraft = async (): Promise<SavedRequisition> => {
    const saved = await service.saveDraft(form, draftId);

    if (!saved || typeof saved.id !== 'number') {
      throw new Error('The server did not return a valid saved requisition.');
    }

    if (saved.status !== 'DRAFT' && saved.status !== 'RETURNED_FOR_REVISION') {
      throw new Error(`The requisition was saved with unexpected status "${saved.status}".`);
    }

    if (saved.id !== draftId) ownSavedDraftId.current = saved.id;
    setDraftId(saved.id);
    setIsReturned(saved.status === 'RETURNED_FOR_REVISION');

    return saved;
  };

  const uploadPendingAttachments = async (requisitionId: number) => {
    for (const file of form.supportingDocuments) {
      const attachment = await requisitionsApi.uploadAttachment(requisitionId, file);
      setSavedDocuments((current) => [...current, attachment]);
      setForm((current) => ({
        ...current,
        supportingDocuments: current.supportingDocuments.filter((pending) => pending !== file),
      }));
    }
  };

  const saveDraft = () => {
    setNotice('');
    setActionError('');
    setIssues([]);

    return run(async () => {
      const saved = await persistDraft();
      await uploadPendingAttachments(saved.id);

      // Refresh the draft list or notify the parent only after saving succeeds.
      await onDraftSaved?.(saved.id, saved.status);

      setNotice(
        saved.status === 'RETURNED_FOR_REVISION'
          ? 'Returned requisition changes saved.'
          : 'Draft saved successfully.',
      );
    }, 'Your draft could not be saved. Please try again.');
  };
  const validateStep = (step: number) => {
    const found = uniqueByField([...validateRequisition(form), ...validateApiRules(form)]).filter(
      (issue) => requisitionStepForField(issue.field) === step,
    );
    setIssues(found);
    return found.length === 0;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice('');
    setActionError('');
    const found = uniqueByField([...validateRequisition(form), ...validateApiRules(form)]);
    setIssues(found);
    if (found.length > 0) return;

    await run(async () => {
      const saved = await persistDraft();
      await uploadPendingAttachments(saved.id);
      const routingWarnings = form.routingMode === 'catalogue' ? await service.previewRouting(saved.id) : [];
      await service.submit(saved.id);
      // Submission rechecks routing under server locks after the preview. Only
      // report preview warnings once the server has confirmed submission.
      setNotice('Requisition submitted.');
      onSubmitted?.(saved.id, routingWarnings);
    }, 'Your requisition could not be submitted. Please try again.');
  };

  /** Saves the draft first, so the people asked can see what is being requested. */
  const sendClarification = () => {
    const team = form.clarificationRecipient;
    const message = form.clarificationMessage.trim();
    if (!team || !message) return;
    setNotice('');
    setIssues([]);

    return run(async () => {
      const saved = await persistDraft();
      await uploadPendingAttachments(saved.id);
      const asked = await clarificationsApi.ask(saved.id, team, message);
      setClarifications((current) => [...current, asked]);
      setForm((current) => ({ ...current, clarificationRecipient: '', clarificationMessage: '' }));
      setNotice(
        `Sent to the ${asked.team_name}. Your draft is saved, and we'll notify you when they reply.`,
      );
    }, 'Your question could not be sent. Please try again.');
  };

  const resetForm = () => {
    setForm(createEmptyForm());
    setIssues([]);
    setNotice('');
    setActionError('');
    setDocumentError('');
    setDraftId(undefined);
    setClarifications([]);
    setIsReturned(false);
  };

  return {
    form,
    issues,
    notice,
    actionError,
    draftLoadError,
    documentError,
    savedDocuments,
    formLoading,
    isReturned,
    submitting,
    grandTotal,
    getFieldError,
    validateFields,
    getItemTotal,
    setField,
    chooseCategory,
    chooseKind,
    addItem,
    updateItem,
    removeItem,
    addDocuments,
    removeDocument,
    saveDraft,
    validateStep,
    submit,
    sendClarification,
    clarifications,
    resetForm,
    retryDraftLoad: () => setLoadRevision((value) => value + 1),
  };
}
