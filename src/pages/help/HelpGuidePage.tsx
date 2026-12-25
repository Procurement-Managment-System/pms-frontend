import { useState } from 'react';
import { LuArrowUpRight, LuCircleHelp } from 'react-icons/lu';
import { Button, Dialog, PageHeader } from '../../design-system/index.ts';
import { useAccess } from '../../access/useAccess.ts';
import type { PreviewRoleId } from '../../access/roleProfiles.ts';

type Guide = { task: string; screen: string; steps: string[]; destinations: string[] };
const guides: Record<PreviewRoleId, Guide> = {
  'general-user': {
    task: 'Submit and track a requisition', screen: 'Create requisition',
    steps: ['Use New request to open the requisition form, or select approved items in Item categorization.', 'Enter the needed-by date and request details. Review the items and justification before submitting.', 'Open My requests to check progress or respond to returned requests. Incomplete requests remain in My drafts.'],
    destinations: ['Create Requisition', 'Item Categorization', 'Requests', 'My Drafts'],
  },
  reviewer: {
    task: 'Review a requisition', screen: 'Review queue',
    steps: ['Open Approvals or select Review on your dashboard to see your assigned requests.', 'Open the request, verify the requirement, details and supporting documents. Claim the task if prompted.', 'Forward an acceptable request to the next approver. If it needs correction, return it with a clear reason; reject only when appropriate.'],
    destinations: ['Purchase Requests', 'My Requests', 'Notifications'],
  },
  'budget-holder': {
    task: 'Approve a requisition', screen: 'Approval queue',
    steps: ['Open Approval queue and select a request assigned to you.', 'Review the request and its applicable budget information before deciding.', 'Approve, return with a reason, or reject using the available actions. Check Notifications for new assignments.'],
    destinations: ['Approval queue', 'Budget availability', 'Notifications'],
  },
  finance: {
    task: 'Review finance approvals', screen: 'Approval queue',
    steps: ['Open Approval queue and select an assigned request.', 'Check the allocation and financial details; complete the applicable validation or decision.', 'Use Catalogue approvals for catalogue changes and Notifications for new finance alerts.'],
    destinations: ['Approval queue', 'Catalogue approvals', 'Notifications'],
  },
  'procurement-officer': {
    task: 'Manage sourcing and procurement', screen: 'Requisitions',
    steps: ['Open Requisitions and identify requests cleared for procurement.', 'Use the appropriate sourcing route and request quotations from eligible suppliers.', 'Record the evaluation and award decisions through the available workflow; follow orders and delivery in their assigned sections.'],
    destinations: ['Requisitions', 'Sourcing & RFQs', 'Purchase Orders', 'Notifications'],
  },
  supplier: {
    task: 'Respond to a sourcing opportunity', screen: 'Opportunities and RFQs',
    steps: ['Open Opportunities / RFQs to view available requests and their requirements.', 'Open an opportunity and prepare your quotation with the required details and documents.', 'Use My Quotations to follow the submission and Contracts / Awards to see any award.'],
    destinations: ['Opportunities / RFQs', 'My Quotations', 'Contracts / Awards', 'Notifications'],
  },
  'contract-officer': {
    task: 'Manage contracts', screen: 'Contract register',
    steps: ['Open Contract Register to find approved or active contracts assigned to your workspace.', 'Review the contract record, obligations, milestones and attached documents.', 'Use the available review, lifecycle and sign-off actions according to your assigned responsibilities.'],
    destinations: ['Contract Register', 'Contract Reviews', 'Contract Lifecycle', 'Contract Sign-off'],
  },
  cfo: {
    task: 'Review executive approvals', screen: 'Approval queue',
    steps: ['Open Approval queue to see the requests requiring executive attention.', 'Review the supporting details and relevant financial information before making the decision.', 'Check Notifications and Reports for follow-up items.'],
    destinations: ['Approval queue', 'Reports', 'Notifications'],
  },
  'store-manager': {
    task: 'Record received goods', screen: 'Goods received notes',
    steps: ['Open the relevant purchase order or Goods Received Notes.', 'Check the actual goods received against the order and record quantities and any discrepancies.', 'Use Inventory & Stock and Goods Return Notes to follow stock and returns.'],
    destinations: ['Goods Received Notes', 'Purchase Orders', 'Inventory & Stock', 'Goods Return Notes'],
  },
  'board-member': {
    task: 'Review board approval requests', screen: 'Board approvals',
    steps: ['Open Board approvals to see the requests you can review.', 'Read the request and the supporting information before recording a decision.', 'Use the permitted actions and return a reason if the request needs further consideration.'],
    destinations: ['Board approvals', 'Board exceptions', 'Notifications'],
  },
  'internal-auditor': {
    task: 'Review procurement audit records', screen: 'Audit requests',
    steps: ['Open Audit requests and select a request to inspect its recorded workflow.', 'Use Audit activity and Audit trail to examine the available evidence and decisions.', 'Record follow-up findings in the audit issue workspace without modifying the original procurement transaction.'],
    destinations: ['Audit requests', 'Audit activity', 'Audit trail', 'Audit issues'],
  },
  'system-admin': {
    task: 'Administer the procurement workspace', screen: 'Users and permissions',
    steps: ['Open Users & Permissions to review assigned users and access. Identity changes are managed in GreenHill Auth.', 'Use the system configuration workspaces to maintain approved organisation and workflow information.', 'Review Notifications and system activity for changes or issues requiring administrator attention.'],
    destinations: ['Users & Permissions', 'Procurement configuration', 'Notifications'],
  },
};

export function HelpGuidePage({ navigate, onContactAdministrator }: {
  navigate: (destination: string) => void;
  onContactAdministrator?: () => void;
}) {
  const {profile} = useAccess();
  const guide = guides[profile.id];
  const [contactOpen, setContactOpen] = useState(false);
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const image = `${import.meta.env.BASE_URL}help/${profile.id}.webp`;
  const allowed = guide.destinations.filter(page => profile.pages.includes(page) || (page === 'Create Requisition' && profile.capabilities.includes('createRequisition')));
  return (
    <section className="help-guide-page mx-auto grid w-full max-w-[1500px] gap-5">
      <PageHeader title="Help" actions={<Button variant="outline" size="sm" onClick={() => onContactAdministrator ? onContactAdministrator() : setContactOpen(true)} iconStart={<LuCircleHelp aria-hidden="true"/>}>Contact administrator</Button>}/>
      <div className="help-guide-content grid items-start gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div className="rounded-card border border-line bg-panel p-5">
          <h2 className="mb-3 mt-0 text-lg font-semibold text-content">{guide.task}</h2>
          <ol className="m-0 grid list-decimal gap-4 pl-5 text-sm leading-6 text-content">
            {guide.steps.map(step => <li key={step}>{step}</li>)}
          </ol>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
            {allowed.map(page => <Button key={page} size="sm" variant="outline" onClick={() => navigate(page)}>{page} <LuArrowUpRight aria-hidden="true"/></Button>)}
          </div>
        </div>
        {!imageUnavailable && <figure className="m-0 min-w-0">
          <a href={image} target="_blank" rel="noreferrer" aria-label={`Enlarge example ${guide.screen} screenshot`}>
            <img className="h-auto w-full rounded-card border border-line" src={image} alt={`Example ${guide.screen} in the ${profile.label} workspace`} onError={() => setImageUnavailable(true)} />
          </a>
          <figcaption className="mt-2 text-xs text-muted">Example: {guide.screen} · sample data</figcaption>
        </figure>}
      </div>
      {contactOpen && <Dialog open size="sm" title="Contact administrator" onClose={() => setContactOpen(false)}>
        <p className="text-sm text-content">Contact your GreenHill system administrator. Include the request reference, the page and the message you saw. Account details and access are managed in GreenHill Auth.</p>
        <Button onClick={() => setContactOpen(false)}>Close</Button>
      </Dialog>}
    </section>
  );
}
