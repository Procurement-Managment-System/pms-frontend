import { LuSend } from 'react-icons/lu';
import {
  CLARIFICATION_RECIPIENTS,
  primaryButtonClass,
} from '../../config/requisitions/formConfig.ts';
import { FormField } from './formPrimitives.tsx';
import { SearchableSelect } from '../../design-system/ui/index.ts';

interface ClarificationPanelProps {
  recipient: string;
  message: string;
  sending?: boolean;
  onRecipientChange: (value: string) => void;
  onMessageChange: (value: string) => void;
  onSend: () => void;
}

export function ClarificationPanel({
  recipient,
  message,
  sending = false,
  onRecipientChange,
  onMessageChange,
  onSend,
}: ClarificationPanelProps) {
  const canSend = !sending && recipient !== '' && message.trim() !== '';
  return (
    <div className="requisition-clarification mt-4 space-y-4">
      <div>
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
          Request specification help
        </h4>
        <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
          Select the responsible team and explain what you need clarified. You can save the
          requisition as a draft while waiting for an answer.
        </p>
      </div>

      <FormField id="clarification-recipient" label="Send to *">
        {(control) => (
          <SearchableSelect
            {...control}
            value={recipient}
            onChange={(e) => onRecipientChange(e.target.value)}
          >
            <option value="">Select a team or person</option>
            {CLARIFICATION_RECIPIENTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SearchableSelect>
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

      <button
        type="button"
        onClick={onSend}
        disabled={!canSend}
        className={`${primaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <LuSend size={16} />
        {sending ? 'Sending...' : 'Send clarification'}
      </button>
    </div>
  );
}
