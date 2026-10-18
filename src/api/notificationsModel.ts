export interface NotificationRecord {
  id: number;
  event: string;
  title: string;
  message: string;
  related_type: string;
  related_id: string;
  is_read: boolean;
  created_at: string;
}

export function notificationDeliveryId(notification: NotificationRecord): number | null {
  const relatedType = notification.related_type.toLowerCase();
  const relatesToDelivery = relatedType.includes('delivery');
  const isDeliveryEvent = notification.event.toLowerCase().includes('delivery');
  const id = Number(notification.related_id);
  return (relatesToDelivery || (isDeliveryEvent && !relatedType)) &&
    Number.isSafeInteger(id) &&
    id > 0
    ? id
    : null;
}
