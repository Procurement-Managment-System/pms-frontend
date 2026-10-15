import { ApiRecords } from '../components/configuration/ApiRecords';
export function SystemSettingsPage() {
  return (
    <ApiRecords
      title="System settings"
      path="/api/system-settings/"
      canCreate={false}
      fields={[{ key: 'value', label: 'Value', type: 'textarea', required: true }]}
    />
  );
}
