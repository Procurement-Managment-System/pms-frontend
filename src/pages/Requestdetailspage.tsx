import { LuArrowLeft } from 'react-icons/lu';
import ProgressTracker from '../components/Requests/ProgressTracker';
import RejectionPanel from '../components/Requests/RejectionPanel';
import RequestSummaryCard from '../components/Requests/RequestSummaryCard';
import DocumentsComments from '../components/Requests/Documentscomment';
import { getRequestById } from '../data/mockRequests';

const statusStyle = {
  Rejected: 'bg-rose-500/15 text-rose-400',
  Approved: 'bg-emerald-500/15 text-emerald-400',
  Pending: 'bg-amber-500/15 text-amber-400',
} as const;

export default function RequestDetailsPage({
  requestId,
  onBack,
}: {
  requestId: string;
  onBack: () => void;
}) {
  const request = getRequestById(requestId); // swap for the existing requests API service

  if (!request) {
    return (
      <div className="text-slate-300">
        Request not found. <button type="button" onClick={onBack} className="text-purple-400 underline">Back to Requests</button>
      </div>
    );
  }

  const info: [string, string][] = [
    ['Submitted by', request.submittedBy],
    ['School / Campus', request.campus],
    ['Department', request.department],
    ['Submitted', new Date(request.submittedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })],
    ['Category', `${request.category}`],
    ['Total amount', `UGX ${request.totalAmountUGX.toLocaleString('en-UG')}`],
  ];

  return (
    <div className="space-y-6">
      <div>
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm text-purple-400 hover:text-purple-300">
          <LuArrowLeft size={16} /> Back to Requests
        </button>
        <h1 className="mt-2 text-2xl font-semibold text-white">Request Details</h1>
        <p className="text-sm text-slate-400">{request.reference} · {request.title}</p>
      </div>

      <section className="flex flex-col gap-4 rounded-xl border border-white/5 bg-[#161b3d] p-5 sm:flex-row sm:justify-between">
        <div>
          <h2 className="mb-3 text-lg font-semibold text-white">{request.title}</h2>
          <dl className="grid gap-x-10 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {info.map(([k, v]) => (
              <div key={k}><dt className="text-slate-400">{k}</dt><dd className="text-slate-100">{v}</dd></div>
            ))}
          </dl>
        </div>
        <span className={`h-fit self-start rounded-full px-3 py-1 text-sm font-medium ${statusStyle[request.status]}`}>{request.status}</span>
      </section>

      <ProgressTracker stages={request.stages} />
      {request.status === 'Rejected' && <RejectionPanel request={request} onBack={onBack} />}

      <div className="grid gap-6 lg:grid-cols-2">
        <RequestSummaryCard request={request} />
        <DocumentsComments key={request.id} request={request} />
      </div>
    </div>
  );
}
