export interface NotificationRecord {
  id: number;
  event: string;
  title: string;
  message: string;
  related_type: string;
  related_id: string | number;
  related_due_date?: string | null;
  is_read: boolean;
  created_at: string;
}

export function notificationIsCatalogue(notification: NotificationRecord): boolean {
  const kind = notification.related_type.trim().toLowerCase();
  return (
    kind === 'catalogue.cataloguesubmission' ||
    (kind === 'configuration.configurationchange' && /^category\b/i.test(notification.title))
  );
}

export function notificationRelatedRequisitionId(notification: NotificationRecord): number | null {
  const relatedType = notification.related_type.trim().toLowerCase();
  const id = Number(notification.related_id);
  return relatedType === 'requisitions.requisition' && Number.isSafeInteger(id) && id > 0
    ? id
    : null;
}

/** A question about a request being prepared, or a reply to one. */
export function notificationClarificationId(notification: NotificationRecord): number | null {
  const id = Number(notification.related_id);
  return notification.related_type.trim().toLowerCase() === 'requisitions.requisitionmessage' &&
    Number.isSafeInteger(id) &&
    id > 0
    ? id
    : null;
}

export function notificationIsDelivery(notification: NotificationRecord): boolean {
  return notification.event.trim().toLowerCase() === 'delivered';
}

export function notificationIsApprovalRequest(notification: NotificationRecord): boolean {
  return ['approval_request', 'emergency_approval', 'emergency_reminder'].includes(
    notification.event.trim().toLowerCase(),
  );
}

export function notificationIsEmergencyApproval(notification: NotificationRecord): boolean {
  return ['emergency_approval', 'emergency_reminder'].includes(notification.event.trim().toLowerCase()) ||
    /emergency/i.test(`${notification.title} ${notification.message}`);
}

/** Backwards-compatible helper for callers that specifically need delivery notifications. */
export function notificationRequisitionId(notification: NotificationRecord): number | null {
  return notificationIsDelivery(notification)
    ? notificationRelatedRequisitionId(notification)
    : null;
}

export function notificationRelatedConfigurationChangeId(
  notification: NotificationRecord,
): string | null {
  if (notification.related_type.trim().toLowerCase() !== 'configuration.configurationchange') return null;
  const id = String(notification.related_id).trim();
  return /^\d+$/.test(id) ? id : null;
}

/** A recommendation (bid evaluation) waiting for the CFO to choose the supplier. */
export function notificationIsAwardReview(notification: NotificationRecord): boolean {
  return notification.related_type.trim().toLowerCase() === 'requisitions.bidevaluation';
}
