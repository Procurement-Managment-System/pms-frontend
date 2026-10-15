import { useApiCollection } from '../hooks/useApiCollection';
import { request } from '../api/client';
import { ApiFeedback } from '../components/ui/ApiFeedback';
export function NotificationsPage() {
  const api = useApiCollection<{
    id: number;
    title: string;
    message: string;
    is_read: boolean;
    created_at: string;
  }>('/api/notifications/');
  async function mark(path: string) {
    const saved = await api.run(async () => {
      await request(path, { method: 'POST' });
      return true;
    });
    if (saved) api.reload();
  }
  return (
    <>
      <div className="card-heading">
        <h2>Notifications</h2>
        <button
          className="text-button"
          disabled={api.busy || api.loading}
          onClick={() => mark('/api/notifications/read-all/')}
        >
          Mark all as read
        </button>
      </div>
      <ApiFeedback {...api} />
      {!api.loading && !api.records.length && <p>No notifications.</p>}
      <div className="api-record-list">
        {api.records.map((item) => (
          <article key={item.id}>
            <div>
              <strong>{item.title}</strong>
              <p>{item.message}</p>
              <small>{new Date(item.created_at).toLocaleString()}</small>
            </div>
            {!item.is_read && (
              <button
                className="text-button"
                disabled={api.busy}
                onClick={() => mark(`/api/notifications/${item.id}/read/`)}
              >
                Mark as read
              </button>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
