
import { useState } from 'react';
import {
  LuArrowLeft,
  LuArrowRight,
  LuPackage,
  LuBriefcaseBusiness,
  LuCircleCheck,
} from 'react-icons/lu';

type RequisitionType = 'Goods' | 'Services';

interface RequisitionTypeSelectionProps {
  value: RequisitionType | '';
  onChange: (type: RequisitionType) => void;
  error: string;
  dark: boolean;
}

function RequisitionTypeSelection({
  value,
  onChange,
  dark,
}: RequisitionTypeSelectionProps) {
  const optionClass = (type: RequisitionType) =>
    `rounded-xl border p-5 text-left transition-colors ${
      value === type
        ? 'border-brand-400 bg-brand-400/10 ring-2 ring-brand-400'
        : dark
          ? 'border-slate-600 hover:border-brand-400'
          : 'border-gray-300 hover:border-brand-400'
    }`;

  return (
    <section>
      <h2 className="text-lg font-semibold">What are you requesting?</h2>
      <p className={`mt-1 text-sm ${dark ? 'text-slate-300' : 'text-gray-500'}`}>
        Select the type of requisition to continue.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <button
          type="button"
          aria-pressed={value === 'Goods'}
          onClick={() => onChange('Goods')}
          className={optionClass('Goods')}
        >
          <LuPackage className="mb-3 text-brand-400" size={24} />
          <span className="block font-semibold">Goods</span>
          <span className={`mt-1 block text-sm ${dark ? 'text-slate-300' : 'text-gray-500'}`}>
            Request physical items, equipment, or supplies.
          </span>
        </button>
        <button
          type="button"
          aria-pressed={value === 'Services'}
          onClick={() => onChange('Services')}
          className={optionClass('Services')}
        >
          <LuBriefcaseBusiness className="mb-3 text-brand-400" size={24} />
          <span className="block font-semibold">Services</span>
          <span className={`mt-1 block text-sm ${dark ? 'text-slate-300' : 'text-gray-500'}`}>
            Request professional services or contract work.
          </span>
        </button>
      </div>
    </section>
  );
}

interface RequisitionWorkflowRoutingProps {
  dark?: boolean;
  onContinue?: (type: RequisitionType) => void;
}

export function RequisitionWorkflowRouting({
  dark = false,
  onContinue,
}: RequisitionWorkflowRoutingProps) {
  const [requestType, setRequestType] = useState<
    RequisitionType | ''
  >('');
  const [error, setError] = useState('');

  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [duration, setDuration] = useState('');

  const [step, setStep] = useState(1);
  const [status, setStatus] = useState('');

  const inputClass = `w-full rounded-lg border px-3 py-2.5 outline-none focus:ring-2 focus:ring-brand-400 ${
    dark
      ? 'border-slate-600 bg-[#171B2B] text-white'
      : 'border-gray-300 bg-white text-gray-900'
  }`;

  const labelClass = 'mb-1.5 block text-sm font-medium';

  function handleContinue() {
    setError('');
    setStatus('');

    if (!requestType) {
      setError('Please select Goods or Services to continue.');
      return;
    }

    if (step === 1) {
      setStep(2);
      return;
    }

    if (!description.trim()) {
      setError(
        requestType === 'Goods'
          ? 'Please describe the goods required.'
          : 'Please describe the services required.',
      );
      return;
    }

    if (!estimatedCost || Number(estimatedCost) <= 0) {
      setError('Enter a valid estimated cost greater than zero.');
      return;
    }

    if (
      requestType === 'Goods' &&
      (!quantity || Number(quantity) <= 0)
    ) {
      setError('Enter a valid quantity greater than zero.');
      return;
    }

    if (requestType === 'Services' && !duration.trim()) {
      setError('Please enter the expected service duration.');
      return;
    }

    setStatus('success');

    onContinue?.(requestType);
  }

  return (
    <main
      className={`min-h-screen p-4 sm:p-6 lg:p-8 ${
        dark
          ? 'bg-[#171B2B] text-white'
          : 'bg-[#F5F7FA] text-gray-900'
      }`}
    >
      <div className="mx-auto max-w-4xl">
        <div className="mb-6">
          <p className="text-sm text-brand-400">
            Requisition Management
          </p>

          <h1 className="mt-1 text-2xl font-bold">
            Create Purchase Requisition
          </h1>

          <p
            className={`mt-2 text-sm ${
              dark ? 'text-slate-300' : 'text-gray-500'
            }`}
          >
            Provide the request type and the relevant details.
          </p>
        </div>

        <div
          className={`mb-6 flex items-center gap-3 rounded-xl border p-4 ${
            dark
              ? 'border-slate-700 bg-[#20263A]'
              : 'border-gray-200 bg-white'
          }`}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-400/15 text-brand-400">
            {step === 1 ? (
              <LuPackage size={21} />
            ) : (
              <LuBriefcaseBusiness size={21} />
            )}
          </div>

          <div className="flex-1">
            <p className="font-semibold">
              Step {step} of 2
            </p>
            <p
              className={`text-sm ${
                dark ? 'text-slate-300' : 'text-gray-500'
              }`}
            >
              {step === 1
                ? 'Select your request type'
                : `Enter ${requestType?.toLowerCase()} details`}
            </p>
          </div>

          <div className="text-sm font-medium text-brand-400">
            {step === 1 ? '50%' : '100%'}
          </div>
        </div>

        <div
          className={`rounded-xl border p-5 sm:p-7 ${
            dark
              ? 'border-slate-700 bg-[#20263A]'
              : 'border-gray-200 bg-white'
          }`}
        >
          {step === 1 ? (
            <RequisitionTypeSelection
              value={requestType}
              onChange={(type: RequisitionType) => {
                setRequestType(type);
                setError('');
                setStatus('');
              }}
              error={error}
              dark={dark}
            />
          ) : (
            <section>
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">
                    {requestType} details
                  </h2>
                  <p
                    className={`mt-1 text-sm ${
                      dark ? 'text-slate-300' : 'text-gray-500'
                    }`}
                  >
                    Complete the required information below.
                  </p>
                </div>

                <span className="rounded-full bg-brand-400/15 px-3 py-1 text-sm font-medium text-brand-400">
                  {requestType}
                </span>
              </div>

              <div className="space-y-5">
                <div>
                  <label className={labelClass}>
                    {requestType === 'Goods'
                      ? 'Item description *'
                      : 'Service description *'}
                  </label>

                  <textarea
                    rows={4}
                    value={description}
                    onChange={(event) =>
                      setDescription(event.target.value)
                    }
                    placeholder={
                      requestType === 'Goods'
                        ? 'Describe the items you need'
                        : 'Describe the service and scope of work'
                    }
                    className={inputClass}
                  />
                </div>

                {requestType === 'Goods' && (
                  <div>
                    <label className={labelClass}>
                      Quantity *
                    </label>

                    <input
                      type="number"
                      min="1"
                      value={quantity}
                      onChange={(event) =>
                        setQuantity(event.target.value)
                      }
                      className={inputClass}
                    />
                  </div>
                )}

                <div>
                  <label className={labelClass}>
                    {requestType === 'Goods'
                      ? 'Estimated unit price (UGX) *'
                      : 'Estimated service cost (UGX) *'}
                  </label>

                  <input
                    type="number"
                    min="1"
                    value={estimatedCost}
                    onChange={(event) =>
                      setEstimatedCost(event.target.value)
                    }
                    placeholder="Enter amount in UGX"
                    className={inputClass}
                  />

                  {requestType === 'Goods' &&
                    Number(quantity) > 0 &&
                    Number(estimatedCost) > 0 && (
                      <p className="mt-2 text-sm text-brand-400">
                        Estimated total: UGX{' '}
                        {(
                          Number(quantity) *
                          Number(estimatedCost)
                        ).toLocaleString()}
                      </p>
                    )}
                </div>

                {requestType === 'Services' && (
                  <div>
                    <label className={labelClass}>
                      Expected duration *
                    </label>

                    <input
                      type="text"
                      value={duration}
                      onChange={(event) =>
                        setDuration(event.target.value)
                      }
                      placeholder="e.g. 2 weeks or 3 months"
                      className={inputClass}
                    />
                  </div>
                )}
              </div>
            </section>
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-500"
            >
              {error}
            </p>
          )}

          {status === 'success' && (
            <p
              role="status"
              className="mt-4 flex items-center gap-2 text-sm text-green-500"
            >
              <LuCircleCheck size={18} />
              Details validated successfully.
            </p>
          )}

          <div className="mt-7 flex flex-col-reverse justify-between gap-3 border-t border-gray-500/20 pt-5 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                setError('');
                setStatus('');

                if (step === 2) {
                  setStep(1);
                }
              }}
              disabled={step === 1}
              className={`inline-flex items-center justify-center gap-2 rounded-lg border px-5 py-2.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
                dark
                  ? 'border-slate-600 hover:bg-slate-700'
                  : 'border-gray-300 hover:bg-gray-100'
              }`}
            >
              <LuArrowLeft size={17} />
              Back
            </button>

            <button
              type="button"
              onClick={handleContinue}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
            >
              {step === 1 ? 'Continue' : 'Validate details'}
              <LuArrowRight size={17} />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
