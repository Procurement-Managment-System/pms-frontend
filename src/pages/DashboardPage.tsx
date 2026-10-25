import { DashboardLayout } from '../components/admin-dashboard/DashboardLayout.tsx';
import { useState } from 'react';
import { LuFilter, LuRotateCcw } from 'react-icons/lu';
import type { DashboardData, Navigate } from '../types';
import { Card } from '../components/ui/Card.tsx';
import { ActivityChart } from '../components/admin-dashboard/ActivityChart.tsx';
import { Calendar } from '../components/admin-dashboard/Calendar.tsx';
import { DashboardUserActivity } from '../components/admin-dashboard/DashboardUserActivity.tsx';
import { AccountOverview } from '../components/admin-dashboard/AccountOverview.tsx';
import { AdminActivityCharts } from '../components/admin-dashboard/AdminActivityCharts.tsx';
import { activityPointDate } from '../utils/activityTimeline.ts';
import {
  ConfigurationOverview,
  ConfigurationStats,
} from '../components/system-admin/ConfigurationWorkspace.tsx';

interface DashboardPageProps {
  data: DashboardData;
  days: number;
  onPeriodChange: (days: number) => void;
  onRangeChange: (range: { from: string; to: string }) => void;
  navigate: Navigate;
  onWorkspaceChange: (id: string) => void;
}
export function DashboardPage({
  data,
  days,
  onPeriodChange,
  onRangeChange,
  navigate,
  onWorkspaceChange,
}: DashboardPageProps) {
  const [dates] = useState(() => {
    const to = new Date();
    const from = new Date(to);
    from.setDate(from.getDate() - days + 1);
    const iso = (date: Date) =>
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Kampala',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(date);
    return { from: iso(from), to: iso(to) };
  });
  const [from, setFrom] = useState(dates.from);
  const [to, setTo] = useState(dates.to);
  const [module, setModule] = useState('All');
  const [status, setStatus] = useState('All');
  const [dateFilter, setDateFilter] = useState(false);
  const [filterError, setFilterError] = useState('');
  const records = data.activity.records.filter((record) => {
    const recordDate = Date.parse(record.date);
    return (
      (module === 'All' || record.module === module) &&
      (status === 'All' || record.status === status) &&
      (!dateFilter ||
        (!Number.isNaN(recordDate) &&
          recordDate >= Date.parse(from) &&
          recordDate <= Date.parse(to) + 86400000 - 1))
    );
  });
  const modules = [...new Set(data.activity.records.map((record) => record.module))];
  const statuses = [...new Set(data.activity.records.map((record) => record.status))];
  const sourcePoints =
    module !== 'All' || status !== 'All'
      ? data.activity.points.map((point) => ({
          ...point,
          value: records.filter((record) => record.date.slice(0, 10) === point.date).length,
        }))
      : data.activity.points;
  const points = sourcePoints.filter((point) => {
    if (!dateFilter) return true;
    const timestamp = activityPointDate(point, to);
    return timestamp >= Date.parse(from) && timestamp <= Date.parse(to) + 86400000 - 1;
  });
  const activity =
    dateFilter || module !== 'All' || status !== 'All'
      ? {
          ...data.activity,
          points,
          total: points.reduce((sum, point) => sum + point.value, 0),
          changePercent: null,
        }
      : data.activity;
  function updateDates(key: 'from' | 'to', value: string) {
    if (key === 'from') setFrom(value);
    else setTo(value);
    setDateFilter(true);
    const next = { from: key === 'from' ? value : from, to: key === 'to' ? value : to };
    if (
      next.from &&
      next.to &&
      next.from <= next.to &&
      Date.parse(next.to) - Date.parse(next.from) <= 365 * 86400000
    ) {
      setFilterError('');
      onRangeChange(next);
    } else setFilterError('Select a valid date range of at most 366 days.');
  }
  return (
    <div>
      <DashboardLayout
        title="Administrator dashboard"
        panels={{
          filters: (
            <section className="dashboard-filters" aria-labelledby="dashboard-filter-title">
              <h2 id="dashboard-filter-title">Filter By</h2>
              {filterError && (
                <p role="alert" className="api-error">
                  {filterError}
                </p>
              )}
              <div className="dashboard-filter-controls">
                <label>
                  <span>From</span>
                  <input
                    type="date"
                    aria-label="From date"
                    value={from}
                    max={to}
                    onChange={(event) => updateDates('from', event.target.value)}
                  />
                </label>
                <label>
                  <span>To</span>
                  <input
                    type="date"
                    aria-label="To date"
                    value={to}
                    min={from}
                    onChange={(event) => updateDates('to', event.target.value)}
                  />
                </label>
                <label>
                  <span>Workspace</span>
                  <div className="dashboard-select">
                    <select
                      aria-label="Filter by workspace"
                      value={data.currentWorkspaceId}
                      onChange={(event) => onWorkspaceChange(event.target.value)}
                    >
                      {data.workspaces.map((workspace) => (
                        <option key={workspace.id} value={workspace.id}>
                          {workspace.name}
                        </option>
                      ))}
                    </select>
                    <LuFilter size={12} aria-hidden="true" />
                  </div>
                </label>
                <label>
                  <span>Module</span>
                  <div className="dashboard-select">
                    <select
                      aria-label="Filter by module"
                      value={module}
                      onChange={(event) => setModule(event.target.value)}
                    >
                      <option>All</option>
                      {modules.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                    <LuFilter size={12} aria-hidden="true" />
                  </div>
                </label>
                <label>
                  <span>Status</span>
                  <div className="dashboard-select">
                    <select
                      aria-label="Filter by activity status"
                      value={status}
                      onChange={(event) => setStatus(event.target.value)}
                    >
                      <option>All</option>
                      {statuses.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                    <LuFilter size={12} aria-hidden="true" />
                  </div>
                </label>
                <button
                  className="dashboard-reset"
                  aria-label="Reset dashboard filters"
                  onClick={() => {
                    setFrom(dates.from);
                    setTo(dates.to);
                    setDateFilter(false);
                    setModule('All');
                    setStatus('All');
                    setFilterError('');
                    onPeriodChange(30);
                    onRangeChange(dates);
                  }}
                >
                  <LuRotateCcw size={12} />
                </button>
              </div>
            </section>
          ),
          statistics: <ConfigurationStats />,
          calendar: <Calendar />,
          activity: (
            <ActivityChart
              activity={activity}
              days={days}
              onPeriodChange={onPeriodChange}
              from={from}
              to={to}
            />
          ),
          modules: (
            <AdminActivityCharts
              records={records}
              points={points}
              total={activity.total}
              variant="module"
            />
          ),
          overview: (
            <AdminActivityCharts
              records={records}
              points={points}
              total={activity.total}
              variant="overview"
            />
          ),
          users: (
            <Card
              title="User activity"
              className="dashboard-users-card"
              action={
                <button className="text-button" onClick={() => navigate('Users & Permissions')}>
                  See All
                </button>
              }
            >
              <DashboardUserActivity users={data.users.slice(0, 5)} />
            </Card>
          ),
          recent: (
            <Card
              title="Recent admin activity"
              className="dashboard-recent-card"
              action={
                <button className="text-button" onClick={() => navigate('Support & activity')}>
                  See All
                </button>
              }
            >
              <div className="dashboard-admin-feed">
                {records.length ? (
                  records.slice(0, 3).map((record) => (
                    <div key={record.id} title={record.details}>
                      <strong>{record.action}</strong>
                      <div>
                        <span>
                          <i />
                          {record.module}
                        </span>
                        <small>{new Date(record.date).toLocaleDateString('en-GB')}</small>
                      </div>
                      <p>
                        {record.performedBy} · {record.details}
                      </p>
                      <div className="dashboard-event-status">
                        <span className={record.status === 'Completed' ? 'success' : ''}>
                          {record.status}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p>No activity matches these filters.</p>
                )}
              </div>
            </Card>
          ),
          accounts: <AccountOverview stats={data.stats} />,
          configuration: (
            <Card title="System configuration" className="dashboard-config-card">
              <div className="dashboard-config-list">
                {data.configuration.length ? (
                  data.configuration.slice(0, 4).map((item) => (
                    <div className={`config-row ${item.status}`} key={item.id}>
                      <div>
                        <span>{item.label}</span>
                        <strong>{item.value}</strong>
                      </div>
                      <div className="dashboard-config-segments" aria-label={item.status}>
                        {Array.from(
                          {
                            length:
                              item.status === 'success' ? 8 : item.status === 'warning' ? 5 : 2,
                          },
                          (_, index) => (
                            <i key={index} />
                          ),
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p>No system configuration available.</p>
                )}
              </div>
            </Card>
          ),
        }}
      />
      <ConfigurationOverview navigate={navigate} />
    </div>
  );
}
