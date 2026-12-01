import { LuCheck } from 'react-icons/lu';

export const REQUISITION_STEPS = [
  'Basic information',
  'Items & services',
  'Justification',
  'Additional details',
  'Review & Submit',
] as const;

/** Shared navigation for catalogue and non-catalogue requisition flows. */
export function RequisitionStepper({
  step,
  furthestStep,
  disabled,
  onStepChange,
}: {
  step: number;
  furthestStep: number;
  disabled?: boolean;
  onStepChange: (step: number) => void;
}) {
  return (
    <nav aria-label="Request steps" className="requisition-stepper">
      <ol>
        {REQUISITION_STEPS.map((label, index) => (
          <li key={label} data-complete={index + 1 < step}>
            <button
              type="button"
              aria-current={step === index + 1 ? 'step' : undefined}
              disabled={disabled || index + 1 > furthestStep}
              onClick={() => onStepChange(index + 1)}
            >
              <span className="requisition-step-number" aria-hidden="true">
                {index + 1 < step ? <LuCheck size={14} /> : index + 1}
              </span>
              <span>{label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
