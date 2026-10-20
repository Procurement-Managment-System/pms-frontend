import { LuSend } from 'react-icons/lu';
import { CLARIFICATION_RECIPIENTS, primaryButtonClass } from '../../config/requisitions/formConfig.ts';
import { FormField } from './formPrimitives.tsx';

interface ClarificationPanelProps {
  recipient: string;
  message: string;
  onRecipientChange: (value: string) => void;
  onMessageChange: (value: string) => void;
  onSend: () => void;
}

export function ClarificationPanel({
  recipient,
  message,
  onRecipientChange,
  onMessageChange,
  onSend,
}: ClarificationPanelProps) {
  return (
    <div className="mt-4 space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-900 dark:bg-indigo-950/20">
      <div>
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Request specification help</h4>
        <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
          Select the responsible team and explain what you need clarified. You can save the requisition as a
          draft while waiting for an answer.
        </p>
      </div>

      <FormField id="clarification-recipient" label="Send to *">
        {(control) => (
          <select {...control} value={recipient} onChange={(e) => onRecipientChange(e.target.value)}>
            <option value="">Select a team or person</option>
            {CLARIFICATION_RECIPIENTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
      </FormField>

      <FormField id="clarification-message" label="Message *">
        {(control) => (
          <textarea
            {...control}
            className={`${control.className} resize-y`}
            rows={3}
            maxLength={1000}
            value={message}
            onChange={(e) => onMessageChange(e.target.value)}
            placeholder="e.g. Please help confirm the required laptop specifications..."
          />
        )}
      </FormField>

      <button type="button" onClick={onSend} className={primaryButtonClass}>
        <LuSend size={16} />
        Send clarification
      </button>
    </div>
  );
}
