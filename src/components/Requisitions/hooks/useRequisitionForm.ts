import { useState, type FormEvent } from 'react';
import {
  MAX_SUPPORTING_DOCUMENT_SIZE,
  calculateItemTotal,
  validateRequisition,
} from '../requisitionFormUtils';
import type {
  RequestKind,
  RequisitionItem,
  RequisitionPayload,
  RequisitionValidationIssue,
} from '../../../types';
import { ApiError } from '../api/ApiClient';
import { RequisitionMapper } from '../api/RequisitionMapper';
import { requisitionService, type RequisitionService } from '../api/RequisitionService';
import {
  KIND_REQUIRED,
  createEmptyForm,
  createItem,
  uniqueByField,
  validateApiRules,
} from '../requisitionModel';

type ClarificationRequest = Pick<
  RequisitionPayload,
  'title' | 'clarificationRecipient' | 'clarificationMessage'
>;

interface Options {
  service?: RequisitionService;
  onSubmitted?: () => void;
  onDraftSaved?: (form: RequisitionPayload, draftId: number) => Promise<void> | void;
  onRequestClarification?: (data: ClarificationRequest) => void;
}

/** Owns the form state and the save/submit workflow; the modal only renders. */
export function useRequisitionForm({
  service = requisitionService,
  onSubmitted,
  onDraftSaved,
  onRequestClarification,
}: Options = {}) {
  const [form, setForm] = useState<RequisitionPayload>(createEmptyForm);
  const [issues, setIssues] = useState<RequisitionValidationIssue[]>([]);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [documentError, setDocumentError] = useState('');
  const [draftId, setDraftId] = useState<number>();
  const [submitting, setSubmitting] = useState(false);

  const setField = <K extends keyof RequisitionPayload>(key: K, value: RequisitionPayload[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const getFieldError = (field: string) => issues.find((issue) => issue.field === field)?.message;

  const getItemTotal = (item: RequisitionItem) => calculateItemTotal(item, form.requestKind);
  const grandTotal = form.items.reduce((sum, item) => sum + getItemTotal(item), 0);

  const clearIssue = (field: string) =>
    setIssues((current) => current.filter((issue) => issue.field !== field));

  // Items are tied to the request type (the backend rejects mixed types), so switching resets them.
  const chooseKind = (kind: RequestKind) => {
    if (kind === form.requestKind) return;
    setForm((current) => ({ ...current, requestKind: kind, items: [createItem()] }));
    clearIssue('requestKind');
  };

  const addItem = () => {
    if (!form.requestKind) {
      setIssues((current) => uniqueByField([...current, { field: 'requestKind', message: KIND_REQUIRED }]));
      return;
    }
    setForm((current) => ({ ...current, items: [...current.items, createItem()] }));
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
    const accepted = files.filter((file) => file.size <= MAX_SUPPORTING_DOCUMENT_SIZE);
    setForm((current) => ({
      ...current,
      supportingDocuments: [...current.supportingDocuments, ...accepted],
    }));
    setDocumentError(
      tooLarge.length > 0
        ? `${tooLarge.map((file) => file.name).join(', ')} exceeded the 10 MB per-file limit and were not added.`
        : '',
    );
  };

  const removeDocument = (index: number) =>
    setForm((current) => ({
      ...current,
      supportingDocuments: current.supportingDocuments.filter((_, i) => i !== index),
    }));

  const run = async (action: () => Promise<void>, failureMessage: string) => {
    setSubmitting(true);
    setActionError('');
    try {
      await action();
    } catch (error) {
      const mapped = uniqueByField(
        error instanceof Error && !(error instanceof ApiError)
          ? [{ field: 'form', message: error.message }]
          : RequisitionMapper.toIssues(error, form),
      );
      setIssues(mapped);
      setActionError(mapped.map((issue) => issue.message).join(' ') || failureMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const persistDraft = async () => {
    const saved = await service.saveDraft(form, draftId);
    setDraftId(saved.id);
    return saved;
  };

  const saveDraft = () => {
    setNotice('');
    setIssues([]);
    setActionError('');
    return run(async () => {
      const saved = await persistDraft();
      await onDraftSaved?.(form, saved.id);
      setNotice('Draft saved successfully');
    }, 'Your draft could not be saved. Please try again.');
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
      await service.submit(saved.id);
      setNotice('Requisition submitted.');
      onSubmitted?.();
    }, 'Your requisition could not be submitted. Please try again.');
  };

  const sendClarification = () => {
    if (!form.clarificationRecipient) return setNotice('Select a team or person.');
    if (!form.clarificationMessage.trim()) {
      return setNotice('Describe the specification you need help with.');
    }
    onRequestClarification?.({
      title: form.title.trim(),
      clarificationRecipient: form.clarificationRecipient,
      clarificationMessage: form.clarificationMessage.trim(),
    });
    setNotice(
      onRequestClarification
        ? 'Clarification request sent.'
        : 'Clarification details are ready. Connect the backend to deliver the message.',
    );
  };

  return {
    form,
    issues,
    notice,
    actionError,
    documentError,
    submitting,
    grandTotal,
    getFieldError,
    getItemTotal,
    setField,
    chooseKind,
    addItem,
    updateItem,
    removeItem,
    addDocuments,
    removeDocument,
    saveDraft,
    submit,
    sendClarification,
  };
}
