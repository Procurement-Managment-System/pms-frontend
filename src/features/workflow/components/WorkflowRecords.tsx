import { useApiCollection } from '../../../hooks/useApiCollection';
import { ApiFeedback } from '../../../components/ui/ApiFeedback';
import { ApiRecords } from '../../../components/configuration/ApiRecords';
export function WorkflowRecords({ tab }: { tab: string }) {
  const staff = useApiCollection<{ id: number; name: string }>('/api/frontend/staff/');
  const routes = useApiCollection<{ id: number; name: string }>('/api/workflow-routes/');
  const levels = useApiCollection<{ id: number; name: string }>('/api/approval-levels/');
  const options = (records: { id: string | number; name: string }[]) =>
    records.map((item) => ({ value: String(item.id), label: item.name }));
  return (
    <>
      <ApiFeedback {...staff} />
      <ApiFeedback {...routes} />
      <ApiFeedback {...levels} />
      {tab === 'Delegation' ? (
        <ApiRecords
          title="Delegation"
          path="/api/delegations/"
          defaults={{ is_active: true }}
          fields={[
            {
              key: 'delegator',
              label: 'Delegator',
              required: true,
              options: options(staff.records),
            },
            { key: 'delegate', label: 'Delegate', required: true, options: options(staff.records) },
            { key: 'scope', label: 'Scope' },
            { key: 'start_date', label: 'Start date', type: 'date', required: true },
            { key: 'end_date', label: 'End date', type: 'date', required: true },
            { key: 'reason', label: 'Reason', type: 'textarea' },
            { key: 'is_active', label: 'Active', type: 'checkbox' },
          ]}
        />
      ) : (
        <ApiRecords
          title="Escalation rules"
          path="/api/escalation-rules/"
          defaults={{ is_active: true, notify_delegator: true, escalate_after_hours: 24 }}
          fields={[
            { key: 'name', label: 'Name', required: true },
            {
              key: 'route',
              label: 'Workflow route',
              options: options(routes.records),
              nullable: true,
            },
            {
              key: 'approval_level',
              label: 'Approval level',
              options: options(levels.records),
              nullable: true,
            },
            {
              key: 'escalate_after_hours',
              label: 'Escalate after hours',
              type: 'number',
              required: true,
            },
            { key: 'escalate_to_role', label: 'Escalate to role', required: true },
            { key: 'notify_delegator', label: 'Notify delegator', type: 'checkbox' },
            { key: 'description', label: 'Description', type: 'textarea' },
            { key: 'is_active', label: 'Active', type: 'checkbox' },
          ]}
        />
      )}
    </>
  );
}
