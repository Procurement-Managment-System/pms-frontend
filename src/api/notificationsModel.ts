export interface NotificationRecord {
  id: number;
  event: string;
  title: string;
  message: string;
  related_type: string;
  related_id: string | number;
  is_read: boolean;
  created_at: string;
}

export function notificationRequisitionId(notification: NotificationRecord): number | null {
  const relatedType = notification.related_type.toLowerCase();
  const isDeliveryRecorded = notification.event.toLowerCase() === 'delivered';
  const relatesToRequisition = relatedType === 'requisitions.requisition';
  const id = Number(notification.related_id);
  return isDeliveryRecorded && relatesToRequisition && Number.isSafeInteger(id) && id > 0
    ? id
    : null;
}
