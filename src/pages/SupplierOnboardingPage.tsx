import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  LuArrowLeft,
  LuBuilding2,
  LuCheck,
  LuClock3,
  LuLogIn,
  LuMail,
  LuMapPin,
  LuRefreshCcw,
  LuSend,
  LuShieldCheck,
  LuUserRound,
} from 'react-icons/lu';
import { ApiError } from '../api/client.ts';
import {
  lookupSupplierRegistration,
  requestSupplierRegistrationCode,
  verifySupplierRegistration,
  type SupplierRegistrationDetails,
} from '../api/supplierRegistration.ts';
import { BrandLogo } from '../components/brand/BrandLogo.tsx';
import { Button, FormField, Input, buttonClasses } from '../design-system/index.ts';
import '../styles/supplierOnboarding.css';

/** Matches SUPPLIER_ONBOARDING_CODE_TTL in pms-backend/suppliers/services.py. */
const CODE_LIFETIME_SECONDS = 10 * 60;
/** How long the supplier waits before asking for another code. */
const RESEND_WAIT_SECONDS = 45;

type DetailField = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
  className?: string;
};

const companyFields: DetailField[] = [
  { name: 'name', label: 'Company name', required: true, autoComplete: 'organization' },
  { name: 'registration_number', label: 'Registration number' },
  { name: 'tax_id', label: 'Tax identification number' },
];

const contactFields: DetailField[] = [
  { name: 'contact_person', label: 'Contact person', required: true, autoComplete: 'name' },
  { name: 'phone', label: 'Phone', type: 'tel', required: true, autoComplete: 'tel' },
];

const addressFields: DetailField[] = [
  { name: 'address', label: 'Address', autoComplete: 'street-address' },
];

const securityFields: DetailField[] = [
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    required: true,
    autoComplete: 'new-password',
  },
  {
    name: 'password_confirm',
    label: 'Confirm password',
    type: 'password',
    required: true,
    autoComplete: 'new-password',
  },
];

type Step = 'email' | 'details' | 'done';

const invitationOnly = 'Supplier registration is by invitation only. Ask the procurement office to send you an invitation link.';
const invalidInvitation = 'This invitation link has expired, was already used, or is invalid. Ask the procurement office for a new link.';
const throttledInvitation = 'Too many requests. Wait a few minutes and try again.';

function clearInvitationAddress() {
  const url = new URL(window.location.href);
  url.searchParams.set('supplierOnboarding', '');
  window.history.replaceState(window.history.state, '', url);
}

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function RegistrationSteps({ step }: { step: Step }) {
  const emailComplete = step !== 'email';
  const detailsComplete = step === 'done';
  return (
    <ol aria-label="Registration steps" className="supplier-registration-steps">
      <li aria-current={step === 'email' ? 'step' : undefined} data-complete={emailComplete}>
        <span>{emailComplete ? <LuCheck aria-hidden="true" /> : '1'}</span>
        Verify email
      </li>
      <li aria-hidden="true" className="supplier-step-line" />
      <li aria-current={step === 'details' ? 'step' : undefined} data-complete={detailsComplete}>
        <span>{detailsComplete ? <LuCheck aria-hidden="true" /> : '2'}</span>
        Company details
      </li>
    </ol>
  );
}

function FieldGrid({
  fields,
  busy,
  invitedName,
  fieldErrors,
}: {
  fields: DetailField[];
  busy: boolean;
  invitedName: string;
  fieldErrors: Record<string, string[]>;
}) {
  return (
    <div className="supplier-field-grid">
      {fields.map(({ name, label, type, required, autoComplete, className }) => (
        <FormField
          key={name}
          className={className}
          label={required ? `${label} ` : label}
          required={required}
          disabled={busy}
          error={fieldErrors[name]?.join(' ')}
          hint={name === 'password' ? 'Use at least 8 characters.' : undefined}
        >
          <Input
            name={name}
            type={type ?? 'text'}
            size="sm"
            autoComplete={autoComplete}
            defaultValue={name === 'name' ? invitedName : undefined}
            readOnly={name === 'name' && Boolean(invitedName)}
          />
        </FormField>
      ))}
    </div>
  );
}

export function SupplierOnboarding() {
  const submitting = useRef(false);
  const [step, setStep] = useState<Step>('email');
  const [token] = useState(() => new URLSearchParams(window.location.search).get('supplierOnboarding')?.trim() ?? '');
  const [lookup, setLookup] = useState<SupplierRegistrationDetails | string | null>(token ? null : invitationOnly);
  const [publicEmail, setPublicEmail] = useState('');
  const lookupRequest = useRef<Promise<SupplierRegistrationDetails> | null>(null);
  const email = typeof lookup === 'object' ? (lookup?.public_tender ? publicEmail : lookup?.email ?? '') : '';
  const invitedName = typeof lookup === 'object' ? lookup?.company_name ?? '' : '';
  const [codeSentAt, setCodeSentAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return undefined;
    clearInvitationAddress();
    lookupRequest.current ??= lookupSupplierRegistration(token);
    let current = true;
    void lookupRequest.current.then(
      (details) => { if (current) { setLookup(details); if (details.public_tender) sessionStorage.setItem('supplier-public-tender', token); } },
      (reason: unknown) => {
        if (!current) return;
        const status = reason instanceof ApiError ? reason.status : undefined;
        setLookup(status === 404 ? invalidInvitation : status === 429
          ? 'Too many requests. Wait a few minutes, then reopen your invitation link.'
          : 'Could not check your invitation. Reopen the link to try again.');
      },
    );
    return () => { current = false; };
  }, [token]);

  useEffect(() => {
    if (step !== 'details') return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [step]);

  const elapsed = codeSentAt === null ? 0 : Math.floor((now - codeSentAt) / 1000);
  const expiresIn = Math.max(0, CODE_LIFETIME_SECONDS - elapsed);
  const resendIn = Math.max(0, RESEND_WAIT_SECONDS - elapsed);

  async function run(action: () => Promise<void>) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    setFieldErrors({});
    try {
      await action();
    } catch (reason) {
      if (reason instanceof ApiError) {
        if (reason.status === 429) setError(throttledInvitation);
        else if (reason.fieldErrors.invitation_token) setError(invalidInvitation);
        else {
          setFieldErrors(reason.fieldErrors);
          if (Object.keys(reason.fieldErrors).length === 0) setError(reason.message);
        }
      } else {
        setError(reason instanceof Error ? reason.message : 'Something went wrong. Try again.');
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function sendCode(resend: boolean) {
    return run(async () => {
      await requestSupplierRegistrationCode(email, token);
      const sentAt = Date.now();
      setCodeSentAt(sentAt);
      setNow(sentAt);
      setStep('details');
      if (resend) setNotice('We sent you a new code. Use the latest one.');
    });
  }

  function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendCode(false);
  }

  function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    void run(async () => {
      await verifySupplierRegistration(fields, email, token);
      setStep('done');
    });
  }

  function backToEmail() {
    setStep('email');
    setCodeSentAt(null);
    setError('');
    setNotice('');
    setFieldErrors({});
  }

  return (
    <main className="supplier-onboarding-page">
      <header className="supplier-onboarding-header">
        <a href="/" className="supplier-onboarding-brand" aria-label="GreenHill Procurement home">
          <BrandLogo decorative />
          <span>
            <strong>GreenHill</strong>
            <small>PROCUREMENT</small>
          </span>
        </a>
        <div className="supplier-sign-in">
          <span>Already registered?</span>
          <a href="/supplier/sign-in" className={buttonClasses({ variant: 'outline' })}>
            Sign in
          </a>
        </div>
      </header>

      <div className="supplier-onboarding-content">
        <section
          className="supplier-onboarding-card"
          data-step={step}
          aria-labelledby="supplier-onboarding-title"
        >
          {lookup && typeof lookup !== 'string' && <RegistrationSteps step={step} />}

          {!lookup || typeof lookup === 'string' ? (
            <div className="supplier-onboarding-intro">
              <h1 id="supplier-onboarding-title">Register as a supplier</h1>
              <p role="status">{lookup ?? 'Checking your invitation…'}</p>
            </div>
          ) : step === 'done' ? (
            <div role="status" className="supplier-submission">
              <span className="supplier-success-icon">
                <LuCheck aria-hidden="true" />
              </span>
              <h1 id="supplier-onboarding-title">Registration submitted</h1>
              <span className="supplier-pending-badge">Pending review</span>
              <p>Your account has been created. Procurement will review your registration before you can respond to requests.</p>

              <section className="supplier-next-steps" aria-labelledby="supplier-next-title">
                <h2 id="supplier-next-title">What happens next?</h2>
                <ul>
                  <li>
                    <LuBuilding2 aria-hidden="true" />
                    <span>
                      Sign in now and upload your registration certificate, tax clearance, trading licence and
                      bank letter.
                    </span>
                  </li>
                  <li>
                    <LuMail aria-hidden="true" />
                    <span>Procurement will review your details and documents. You’ll see a notice in the app when they decide.</span>
                  </li>
                  <li>
                    <LuLogIn aria-hidden="true" />
                    <span>
                      You can respond to requests once Procurement approves your registration.
                    </span>
                  </li>
                </ul>
              </section>

              <a href="/supplier/sign-in" className={buttonClasses({ variant: 'primary', fullWidth: true })}>
                Go to sign in
              </a>
              <p className="supplier-support-copy">Questions? Contact procurement support.</p>
            </div>
          ) : step === 'email' ? (
            <>
              <div className="supplier-onboarding-intro">
                <h1 id="supplier-onboarding-title">Register as a supplier</h1>
                <p>{lookup.public_tender ? `Register to respond to ${lookup.tender_title}.` : 'Send a 6-digit verification code to your invited business email.'}</p>
              </div>
              {error && (
                <p role="alert" className="supplier-form-alert">
                  {error}
                </p>
              )}
              <form className="supplier-email-form" onSubmit={requestCode}>
                <FormField label="Business email" error={fieldErrors.email?.join(' ')}>
                  <Input
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    disabled={busy}
                    value={email}
                    readOnly={!lookup.public_tender}
                    onChange={(event) => setPublicEmail(event.target.value)}
                    iconStart={<LuMail aria-hidden="true" />}
                    placeholder="supplier@company.com"
                  />
                </FormField>
                <Button
                  type="submit"
                  fullWidth
                  loading={busy}
                  iconStart={<LuSend aria-hidden="true" />}
                >
                  {busy ? 'Sending code…' : 'Send verification code'}
                </Button>
                <p className="supplier-form-hint">
                  <LuClock3 aria-hidden="true" />
                  The code is valid for 10 minutes.
                </p>
              </form>
            </>
          ) : (
            <>
              <div className="supplier-onboarding-intro">
                <h1 id="supplier-onboarding-title">Complete your company profile</h1>
                <p>Enter your company, contact and account details.</p>
              </div>
              {error && (
                <p role="alert" className="supplier-form-alert">
                  {error}
                </p>
              )}
              {notice && (
                <p role="status" className="supplier-form-notice">
                  {notice}
                </p>
              )}

              <form className="supplier-details-form" onSubmit={verify}>
                <section className="supplier-code-panel" aria-labelledby="supplier-code-title">
                  <div>
                    <h2 id="supplier-code-title">Verification code</h2>
                    <p>
                      Sent to <strong>{email.trim()}</strong>
                    </p>
                  </div>
                  <FormField label="6-digit code " required error={fieldErrors.code?.join(' ')}>
                    <Input
                      name="code"
                      required
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="\d{6}"
                      maxLength={6}
                      disabled={busy}
                      size="sm"
                      placeholder="••••••"
                      className="supplier-code-input"
                    />
                  </FormField>
                  <div className="supplier-code-meta">
                    <span aria-live="polite">
                      <LuClock3 aria-hidden="true" />
                      {expiresIn > 0
                        ? `Code expires in ${clock(expiresIn)}`
                        : 'This code has expired.'}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      iconStart={<LuRefreshCcw aria-hidden="true" />}
                      onClick={() => void sendCode(true)}
                      disabled={busy || resendIn > 0}
                    >
                      {resendIn > 0 ? `Resend in ${clock(resendIn)}` : 'Resend code'}
                    </Button>
                  </div>
                </section>

                <div className="supplier-onboarding-profile-grid">
                  <section
                    className="supplier-form-section"
                    aria-labelledby="company-information-title"
                  >
                    <div className="supplier-form-section-heading">
                      <LuBuilding2 aria-hidden="true" />
                      <h2 id="company-information-title">Company information</h2>
                    </div>
                    <FieldGrid
                      fields={companyFields}
                      busy={busy}
                      invitedName={invitedName}
                      fieldErrors={fieldErrors}
                    />
                  </section>

                  <section
                    className="supplier-form-section"
                    aria-labelledby="primary-contact-title"
                  >
                    <div className="supplier-form-section-heading">
                      <LuUserRound aria-hidden="true" />
                      <h2 id="primary-contact-title">Primary contact</h2>
                    </div>
                    <FieldGrid
                      fields={contactFields}
                      busy={busy}
                      invitedName={invitedName}
                      fieldErrors={fieldErrors}
                    />
                  </section>

                  <section className="supplier-form-section" aria-labelledby="address-title">
                    <div className="supplier-form-section-heading">
                      <LuMapPin aria-hidden="true" />
                      <h2 id="address-title">Address</h2>
                    </div>
                    <FieldGrid
                      fields={addressFields}
                      busy={busy}
                      invitedName={invitedName}
                      fieldErrors={fieldErrors}
                    />
                  </section>

                  <section
                    className="supplier-form-section supplier-account-section"
                    aria-labelledby="account-security-title"
                  >
                    <div className="supplier-form-section-heading">
                      <LuShieldCheck aria-hidden="true" />
                      <h2 id="account-security-title">Account security</h2>
                    </div>
                    <FieldGrid
                      fields={securityFields}
                      busy={busy}
                      invitedName={invitedName}
                      fieldErrors={fieldErrors}
                    />
                  </section>
                </div>

                <div className="supplier-form-actions">
                  <Button
                    variant="outline"
                    size="sm"
                    iconStart={<LuArrowLeft aria-hidden="true" />}
                    onClick={backToEmail}
                    disabled={busy}
                  >
                    Back
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    loading={busy}
                    iconStart={<LuSend aria-hidden="true" />}
                  >
                    {busy ? 'Submitting…' : 'Verify and submit'}
                  </Button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
