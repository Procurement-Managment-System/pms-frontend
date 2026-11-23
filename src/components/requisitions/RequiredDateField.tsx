import { LuClock3, LuTriangleAlert } from 'react-icons/lu';
import { requisitionToday, urgencyForDate } from '../../utils/requisitionUrgency.ts';
import { FormField } from './formPrimitives.tsx';

/** One date control and automatic urgency preview for all requisition forms. */
export function RequiredDateField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const urgency = urgencyForDate(value);
  const Icon = urgency === 'emergency' ? LuTriangleAlert : LuClock3;
  return (
    <FormField
      id="required-date"
      label="When do you need this?"
      error={error}
      hint="Needed within 3 calendar days: emergency approval."
    >
      {(control) => (
        <>
          <input
            {...control}
            type="date"
            required
            min={requisitionToday()}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
          {urgency && (
            <p className="requisition-urgency" role="status">
              <Icon size={16} aria-hidden="true" />
              <span>{urgency === 'emergency' ? 'Emergency request' : 'Normal request'}</span>
            </p>
          )}
        </>
      )}
    </FormField>
  );
}
