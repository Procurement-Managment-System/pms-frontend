import type { ActivityRecord } from '../../../types';

export function ActivityTable({ records }: { records: ActivityRecord[] }) {
  if (!records.length) return <p>No activity has been recorded.</p>;
  return (
    <div className="overflow-x-auto">
      <table>
        <thead>
          <tr>
            {['Date', 'Performed by', 'Action', 'Module', 'Details', 'Status'].map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              <td>{record.date}</td>
              <td>{record.performedBy}</td>
              <td>{record.action}</td>
              <td>{record.module}</td>
              <td>{record.details}</td>
              <td className={record.status === 'Completed' ? 'success' : ''}>{record.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
