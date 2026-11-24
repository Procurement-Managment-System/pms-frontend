import type { ReactNode } from 'react';
import { cx } from '../../lib/cx.ts';

/** Shared semantic table frame for compact dashboard lists. */
export function DashboardTable({
  headers,
  children,
  className,
}: {
  headers: ReactNode[];
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="dashboard-table-wrap">
      <table className={cx('dashboard-table', className)}>
        <thead>
          <tr>
            {headers.map((header, index) => (
              <th scope="col" key={index}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
