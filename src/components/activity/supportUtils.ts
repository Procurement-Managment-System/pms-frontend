export type SupportStatus = 'Open' | 'In progress' | 'Resolved';

export interface SupportMessage {
  replies?: string[];
  id: string;
  title: string;
  category: string;
  reportedBy: string;
  campus: string;
  received: string;
  message: string;
  status: SupportStatus;
}

export type SupportMessageFilter =
  'Open messages' | 'In progress messages' | 'Resolved messages' | 'All messages';

export function filterSupportMessages(
  messages: SupportMessage[],
  query: string,
  campus: string,
  statusFilter: SupportMessageFilter,
) {
  const normalizedQuery = query.trim().toLowerCase();
  return messages.filter((message) => {
    const searchText =
      `${message.id} ${message.title} ${message.reportedBy} ${message.message}`.toLowerCase();
    const matchesQuery = searchText.includes(normalizedQuery);
    const matchesCampus = campus === 'All campuses' || message.campus === campus;
    const matchesStatus =
      statusFilter === 'All messages' ||
      (statusFilter === 'Open messages' && message.status === 'Open') ||
      (statusFilter === 'In progress messages' && message.status === 'In progress') ||
      (statusFilter === 'Resolved messages' && message.status === 'Resolved');
    return matchesQuery && matchesCampus && matchesStatus;
  });
}
