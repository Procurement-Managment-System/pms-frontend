import { LuArrowRight } from 'react-icons/lu';
import type { DashboardData, Navigate } from '../types';
import { StatsGrid } from '../components/dashboard/StatsGrid';
import { Card } from '../components/ui/Card';
import { ActivityTable } from '../components/activity/ActivityTable';
import { ActivityChart } from '../components/dashboard/ActivityChart';
import { Calendar } from '../components/dashboard/Calendar';

interface DashboardPageProps {
  data: DashboardData;
  days: number;
  onPeriodChange: (days: number) => void;
  navigate: Navigate;
}
export function DashboardPage({ data, days, onPeriodChange, navigate }: DashboardPageProps) {
  return (
    <>
      <StatsGrid stats={data.stats} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)]">
        <ActivityChart activity={data.activity} days={days} onPeriodChange={onPeriodChange} />
        <Calendar />
        <Card
          title="User activity"
          action={
            <button className="text-button" onClick={() => navigate('Users & Permissions')}>
              View all <LuArrowRight size={14} />
            </button>
          }
        >
          <div className="space-y-3">
            {data.users.slice(0, 5).map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between gap-3 border-b border-slate-700/50 py-3 last:border-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{user.name}</p>
                  <p className="truncate text-xs text-slate-400">
                    {user.email}
                  </p>
                </div>
                <span className="text-xs text-slate-400">{user.role}</span>
              </div>
            ))}
            {data.users.length === 0 && (
              <p className="text-sm text-slate-400">No users available.</p>
            )}
          </div>
        </Card>
        <Card title="System configuration">
          {data.configuration.length ? (
            data.configuration.map((item) => (
              <div className="config-row" key={item.id}>
                <span>{item.label}</span>
                <span
                  className={
                    item.status === 'success'
                      ? 'green'
                      : item.status === 'warning'
                        ? 'yellow'
                        : 'text-muted'
                  }
                >
                  <i />
                  {item.value}
                </span>
              </div>
            ))
          ) : (
            <p>No system configuration available.</p>
          )}
        </Card>
        <Card
          title="Recent admin activity"
          className="xl:col-span-2"
          action={
            <button className="text-button" onClick={() => navigate('Support & activity')}>
              View activity <LuArrowRight size={14} />
            </button>
          }
        >
          <ActivityTable records={data.activity.records} />
        </Card>
      </div>
    </>
  );
}
