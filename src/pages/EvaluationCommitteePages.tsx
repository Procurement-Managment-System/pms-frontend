import { useState, type FormEvent } from 'react';
import { LuArrowLeft, LuCircleAlert, LuDownload, LuFileText, LuShieldCheck, LuUserPlus, LuUsers } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

const fieldClass = 'mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-content outline-none focus:border-accent';

interface Invitee {
  name: string;
  email: string;
}

export function EvaluationCommitteeAssignmentPage({
  onBack,
  requisition,
}: {
  onBack: () => void;
  requisition: { code: string; title: string } | null;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [members, setMembers] = useState<Invitee[]>([]);
  const [message, setMessage] = useState('');

  function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanEmail = email.trim();
    if (members.some((member) => member.email.toLowerCase() === cleanEmail.toLowerCase())) {
      setMessage('That email has already been added.');
      return;
    }
    setMembers((current) => [...current, { name: name.trim(), email: cleanEmail }]);
    setName('');
    setEmail('');
    setMessage('');
  }

  return <DashboardPageLayout
    eyebrow="Procurement / Bid Evaluation / Committee"
    title="Assign Evaluation Committee"
    description="Choose individual members for this supplier evaluation."
    controls={<button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm font-semibold text-content hover:bg-surface"><LuArrowLeft size={15}/>Back to Bid Evaluation</button>}
  >
    <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><LuCircleAlert className="mt-0.5 shrink-0" size={17}/><p className="m-0"><strong>Assignment API not connected.</strong> This screen is ready for integration. Member assignments, secure links, notifications and evaluation status won’t be saved until the endpoints are added.</p></div>
    <section className="rounded-xl border border-line bg-panel p-4 sm:p-5" aria-labelledby="committee-case-heading">
      <div className="mb-3 flex items-center gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuUsers size={20}/></span><div><h2 id="committee-case-heading" className="m-0 text-base font-bold">Evaluation request</h2><p className="mb-0 mt-1 text-xs text-muted">The committee will review supplier bids for the selected requisition.</p></div></div>
      {requisition ? <><p className="m-0 text-sm font-semibold">{requisition.code}</p><p className="mb-0 mt-1 text-sm text-muted">{requisition.title}</p></> : <p className="m-0 text-sm text-muted">Select an approved requisition from Bid Evaluation to assign its committee.</p>}
    </section>
    <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
      <form onSubmit={addMember} className="space-y-4 rounded-xl border border-line bg-panel p-4 sm:p-5">
        <div><h2 className="m-0 text-base font-bold">Add a member</h2><p className="mb-0 mt-1 text-xs text-muted">Add the people selected for this evaluation.</p></div>
        <label className="block text-sm font-semibold">Member name<input required value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} autoComplete="name"/></label>
        <label className="block text-sm font-semibold">Email address<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} autoComplete="email"/></label>
        {message && <p role="status" className="m-0 text-sm text-amber-700 dark:text-amber-300">{message}</p>}
        <button type="submit" className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-content hover:border-accent"><LuUserPlus size={16}/>Add member</button>
      </form>
      <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="committee-members-heading">
        <div className="border-b border-line p-4"><h2 id="committee-members-heading" className="m-0 text-base font-bold">Selected members</h2><p className="mb-0 mt-1 text-xs text-muted">{members.length} selected</p></div>
        {!members.length ? <p className="m-0 p-8 text-center text-sm text-muted">No committee members have been added.</p> : <ul className="m-0 divide-y divide-line p-0">{members.map((member) => <li key={member.email} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><strong className="block text-sm">{member.name}</strong><span className="text-xs text-muted">{member.email}</span></div><span className="rounded-full bg-surface px-2.5 py-1 text-[10px] font-semibold text-muted">Access link pending</span><button type="button" onClick={() => setMembers((current) => current.filter((item) => item.email !== member.email))} className="text-xs font-semibold text-rose-700 hover:underline dark:text-rose-300">Remove</button></li>)}</ul>}
        <div className="border-t border-line p-4"><button type="button" disabled={!requisition || members.length === 0} title="Available after evaluation committee endpoints are connected" className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Assign committee and create access links</button></div>
      </section>
    </div>
  </DashboardPageLayout>;
}

export function EvaluationCommitteeMemberPage({ token }: { token: string }) {
  const [declaration, setDeclaration] = useState<'none' | 'declared' | 'recused'>('none');
  const [details, setDetails] = useState('');
  const [priceScore, setPriceScore] = useState('');
  const [paymentTermsScore, setPaymentTermsScore] = useState('');
  const [deliveryScore, setDeliveryScore] = useState('');
  const [warrantyScore, setWarrantyScore] = useState('');
  const [commercialNotes, setCommercialNotes] = useState('');
  const [technicalFitScore, setTechnicalFitScore] = useState('');
  const [capabilityScore, setCapabilityScore] = useState('');
  const [implementationScore, setImplementationScore] = useState('');
  const [technicalWeight, setTechnicalWeight] = useState('');
  const [commercialWeight, setCommercialWeight] = useState('');
  const [recommendation, setRecommendation] = useState<'award' | 'reject' | 'rebid'>('award');
  const [recommendationNotes, setRecommendationNotes] = useState('');
  const [decisionRationale, setDecisionRationale] = useState('');
  const commercialValues = [priceScore, paymentTermsScore, deliveryScore, warrantyScore];
  const commercialScores = commercialValues.map(Number);
  const commercialScore = commercialValues.every((value) => value !== '') && commercialScores.every((value) => Number.isFinite(value) && value >= 0 && value <= 100)
    ? commercialScores.reduce((sum, value) => sum + value, 0) / commercialScores.length
    : null;
  const technicalValues = [technicalFitScore, capabilityScore, implementationScore];
  const technicalScores = technicalValues.map(Number);
  const technicalScore = technicalValues.every((value) => value !== '') && technicalScores.every((value) => Number.isFinite(value) && value >= 0 && value <= 100)
    ? technicalScores.reduce((sum, value) => sum + value, 0) / technicalScores.length
    : null;
  const weightsTotal = Number(technicalWeight || 0) + Number(commercialWeight || 0);
  const weightedScore = technicalScore !== null && commercialScore !== null && technicalWeight !== '' && commercialWeight !== ''
    && Number(technicalWeight) >= 0 && Number(technicalWeight) <= 100
    && Number(commercialWeight) >= 0 && Number(commercialWeight) <= 100
    && Math.abs(weightsTotal - 100) < 0.001
    ? (technicalScore * Number(technicalWeight) + commercialScore * Number(commercialWeight)) / 100
    : null;

  function reportText() {
    return [
      'EVALUATION COMMITTEE — TECHNICAL AND COMMERCIAL REPORT',
      'Assigned request and supplier details will populate after token validation.',
      '',
      `Technical score: ${technicalScore?.toFixed(2) ?? 'Incomplete'} / 100`,
      `Technical weighting: ${technicalWeight || 'Not set'}%`,
      `Commercial score: ${commercialScore?.toFixed(2) ?? 'Incomplete'} / 100`,
      `Commercial weighting: ${commercialWeight || 'Not set'}%`,
      `Combined weighted score: ${weightedScore?.toFixed(2) ?? 'Incomplete'} / 100`,
      `Recommendation: ${recommendation.toUpperCase()}`,
      `Recommendation rationale: ${decisionRationale.trim() || 'None supplied.'}`,
      '',
      'Technical notes:',
      recommendationNotes.trim() || 'None supplied.',
      '',
      'Commercial notes:',
      commercialNotes.trim() || 'None supplied.',
    ].join('\n');
  }

  function downloadReport() {
    if (weightedScore === null) return;
    const url = URL.createObjectURL(new Blob([reportText()], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'evaluation-committee-report.txt';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <main className="min-h-screen bg-surface px-4 py-8 text-content sm:px-6"><div className="mx-auto max-w-3xl space-y-4">
    <header className="rounded-2xl border border-line bg-panel p-5 sm:p-7"><p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-accent">GreenHill · Evaluation Committee</p><h1 className="m-0 text-2xl font-bold">Supplier bid evaluation</h1><p className="mb-0 mt-2 text-sm text-muted">Review the assigned supplier bids and submit your independent assessment.</p></header>
    <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><LuCircleAlert className="mt-0.5 shrink-0" size={17}/><p className="m-0"><strong>Evaluation access endpoint not connected.</strong> The token route is in place, but this page can’t yet validate the link or load the assigned request. Token reference: <code>{token}</code>.</p></div>
    <section className="grid gap-3 rounded-xl border border-line bg-panel p-4 sm:grid-cols-2"><div><span className="block text-xs text-muted">Requisition</span><strong>Loaded after token validation</strong></div><div><span className="block text-xs text-muted">Committee member</span><strong>Loaded after token validation</strong></div><div><span className="block text-xs text-muted">Solicitation</span><strong>Assigned bids will appear here</strong></div><div><span className="block text-xs text-muted">Invitation status</span><strong>Pending endpoint integration</strong></div></section>
    <section className="space-y-4 rounded-xl border border-line bg-panel p-4 sm:p-5"><div className="flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuShieldCheck size={20}/></span><div><h2 className="m-0 text-base font-bold">Conflict of interest declaration</h2><p className="mb-0 mt-1 text-sm text-muted">A declaration is required before you can evaluate suppliers.</p></div></div><fieldset className="m-0 grid gap-2 border-0 p-0 sm:grid-cols-3"><legend className="mb-2 text-sm font-semibold">Choose your declaration</legend>{([['none', 'No conflict'], ['declared', 'Conflict declared'], ['recused', 'Recuse myself']] as const).map(([value, label]) => <label key={value} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm ${declaration === value ? 'border-accent bg-accent/5' : 'border-line bg-surface'}`}><input type="radio" name="committee-coi" value={value} checked={declaration === value} onChange={() => setDeclaration(value)} className="mt-0.5 accent-[var(--accent)]"/><span>{label}</span></label>)}</fieldset><label className="block text-sm font-semibold">Details {declaration === 'none' ? '(optional)' : '(required)'}<textarea value={details} onChange={(event) => setDetails(event.target.value)} required={declaration !== 'none'} rows={3} className={fieldClass} placeholder="Describe the interest or reason for recusal."/></label><button type="button" disabled title="Available after the conflict declaration endpoint is connected" className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Submit declaration</button></section>
    <section className="space-y-4 rounded-xl border border-line bg-panel p-4 sm:p-5"><div><h2 className="m-0 text-base font-bold">Commercial submissions</h2><p className="mb-0 mt-1 text-sm text-muted">Compare the prices and commercial terms submitted by the invited suppliers.</p></div><div className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-surface text-xs uppercase text-muted"><tr>{['Supplier', 'Quoted price', 'Payment terms', 'Delivery', 'Warranty'].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead><tbody><tr><td colSpan={5} className="px-3 py-8 text-center text-sm text-muted">Assigned commercial offers will appear here after the evaluation access endpoint is connected.</td></tr></tbody></table></div></section>
    <section className="space-y-4 rounded-xl border border-line bg-panel p-4 sm:p-5"><div><h2 className="m-0 text-base font-bold">Technical assessment</h2><p className="mb-0 mt-1 text-sm text-muted">Score technical capability against the requirements supplied for this evaluation.</p></div><div className="grid gap-3 sm:grid-cols-3">{([['Specification compliance', technicalFitScore, setTechnicalFitScore], ['Supplier capability', capabilityScore, setCapabilityScore], ['Implementation fit', implementationScore, setImplementationScore]] as const).map(([label, value, setter]) => <label key={label} className="block text-sm font-semibold">{label}<input type="number" min="0" max="100" step="1" value={value} onChange={(event) => setter(event.target.value)} className={fieldClass} placeholder="0–100"/></label>)}</div><div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface p-3"><span className="text-sm font-semibold">Technical score</span><strong className="text-lg tabular-nums text-accent">{technicalScore === null ? '—' : `${technicalScore.toFixed(2)} / 100`}</strong><span className="w-full text-xs text-muted">Equal weighting across compliance, capability and implementation fit.</span></div><label className="block text-sm font-semibold">Technical findings<textarea value={recommendationNotes} onChange={(event) => setRecommendationNotes(event.target.value)} rows={3} className={fieldClass} placeholder="Record how the submission meets or misses the requirements."/></label></section>
    <section className="space-y-4 rounded-xl border border-line bg-panel p-4 sm:p-5"><div><h2 className="m-0 text-base font-bold">Commercial assessment</h2><p className="mb-0 mt-1 text-sm text-muted">Score each commercial factor from 0 to 100. These entries stay in this page until submission is connected.</p></div><label className="block text-sm font-semibold">Supplier offer<select disabled className={fieldClass}><option>Supplier offers load from the assigned evaluation</option></select></label><div className="grid gap-3 sm:grid-cols-2">{([['Price competitiveness', priceScore, setPriceScore], ['Payment terms', paymentTermsScore, setPaymentTermsScore], ['Delivery schedule', deliveryScore, setDeliveryScore], ['Warranty and after-sales support', warrantyScore, setWarrantyScore]] as const).map(([label, value, setter]) => <label key={label} className="block text-sm font-semibold">{label}<input type="number" min="0" max="100" step="1" value={value} onChange={(event) => setter(event.target.value)} className={fieldClass} placeholder="0–100"/></label>)}</div><div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface p-3"><span className="text-sm font-semibold">Commercial score</span><strong className="text-lg tabular-nums text-accent">{commercialScore === null ? '—' : `${commercialScore.toFixed(2)} / 100`}</strong><span className="w-full text-xs text-muted">Equal weighting across price, payment terms, delivery and warranty.</span></div><label className="block text-sm font-semibold">Commercial evaluation notes<textarea value={commercialNotes} onChange={(event) => setCommercialNotes(event.target.value)} rows={3} className={fieldClass} placeholder="Explain the pricing and terms assessment."/></label></section>
    <section className="space-y-4 rounded-xl border border-line bg-panel p-4 sm:p-5"><div className="flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuFileText size={20}/></span><div><h2 className="m-0 text-base font-bold">Weighted recommendation report</h2><p className="mb-0 mt-1 text-sm text-muted">Set the section weights. They must total 100% before a combined score can be calculated.</p></div></div><div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-semibold">Technical weight (%)<input type="number" min="0" max="100" step="0.01" value={technicalWeight} onChange={(event) => setTechnicalWeight(event.target.value)} className={fieldClass} placeholder="e.g. 70"/></label><label className="block text-sm font-semibold">Commercial weight (%)<input type="number" min="0" max="100" step="0.01" value={commercialWeight} onChange={(event) => setCommercialWeight(event.target.value)} className={fieldClass} placeholder="e.g. 30"/></label></div><p className={`m-0 text-sm ${Math.abs(weightsTotal - 100) < 0.001 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>Weights total {weightsTotal.toFixed(2)}% · must equal 100%.</p><div className="grid gap-3 sm:grid-cols-2"><article className="rounded-lg bg-surface p-3"><span className="block text-xs text-muted">Combined weighted score</span><strong className="mt-1 block text-xl tabular-nums text-accent">{weightedScore === null ? '—' : `${weightedScore.toFixed(2)} / 100`}</strong></article><label className="block text-sm font-semibold">Recommendation<select value={recommendation} onChange={(event) => setRecommendation(event.target.value as typeof recommendation)} className={fieldClass}><option value="award">Recommend award</option><option value="reject">Recommend rejection</option><option value="rebid">Recommend rebid</option></select></label></div><label className="block text-sm font-semibold">Recommendation rationale<textarea value={decisionRationale} onChange={(event) => setDecisionRationale(event.target.value)} rows={3} className={fieldClass} placeholder="Explain how the scores and submission evidence support this recommendation."/></label><div className="rounded-lg border border-line bg-surface p-3"><h3 className="mb-2 mt-0 text-sm font-bold">Report preview</h3><pre className="m-0 whitespace-pre-wrap text-xs leading-5 text-muted">{reportText()}</pre></div><div className="flex flex-wrap gap-2"><button type="button" onClick={downloadReport} disabled={weightedScore === null} className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-content hover:border-accent disabled:cursor-not-allowed disabled:opacity-50"><LuDownload size={15}/>Download report</button><button type="button" disabled title="The existing evaluation endpoint requires a Procurement account; committee token submission is not supported" className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Submit report to evaluation history</button></div><p className="m-0 text-xs text-muted">The existing evaluation endpoint already saves weighted score, recommendation and notes for signed-in Procurement users. It cannot accept this no-account committee submission.</p></section>
    <p className="m-0 text-center text-xs text-muted">This page is designed for secure invited access. Don’t share your evaluation link.</p>
  </div></main>;
}
