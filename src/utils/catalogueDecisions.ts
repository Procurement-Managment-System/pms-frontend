import type {
  CatalogueDecisionKind,
  CatalogueWorkflowSummary,
} from '../api/requisitions/catalogueWorkflow.ts';
import { classificationLabel } from './catalogueRouting.ts';

export interface CatalogueWorkItem {
  key: string;
  kind: CatalogueDecisionKind;
  id: number;
  revision: number;
  title: string;
  /** A review must be claimed before it can be decided. */
  needsClaim: boolean;
  /** Request lines this decision covers; null means the whole request. */
  lineIds: number[] | null;
  /** Amount held for this group. Reviewers do not see budget figures, so reviews have none. */
  amount: string | null;
  requiredApprovals: number;
}

/** Work the signed-in person can do now, using only the action flags sent by the server. */
export function catalogueWorkItems(workflow?: CatalogueWorkflowSummary | null): CatalogueWorkItem[] {
  if (!workflow) return [];
  const groupLabel = (id: number) =>
    classificationLabel({
      procurement_class: workflow.groups.find((group) => group.id === id)?.procurement_class,
    });
  return [
    ...workflow.review_tasks
      .filter((task) => task.can_claim || task.can_decide)
      .map((task) => ({
        key: `review-${task.id}`,
        kind: 'review' as const,
        id: task.id,
        revision: task.revision,
        title: `${groupLabel(task.group)} items: review`,
        needsClaim: !task.can_decide,
        lineIds: task.line_ids,
        amount: null,
        requiredApprovals: 1,
      })),
    ...workflow.groups
      .filter((group) => group.can_claim || group.can_decide)
      .map((group) => ({
        key: `group-${group.id}`,
        kind: 'group' as const,
        id: group.id,
        revision: group.revision,
        title: `${groupLabel(group.id)} items: approval`,
        needsClaim: !group.can_decide,
        lineIds: group.line_ids,
        amount: group.reserved_amount,
        requiredApprovals: 1,
      })),
    ...workflow.higher_approvals
      .filter((stage) => stage.can_decide)
      .map((stage) => ({
        key: `higher-${stage.id}`,
        kind: 'higher' as const,
        id: stage.id,
        revision: stage.revision,
        title: `${stage.name}: whole request`,
        needsClaim: false,
        lineIds: null,
        amount: null,
        requiredApprovals: stage.required_approvals,
      })),
  ];
}

const queuePages: Record<string, readonly string[]> = {
  // The first page is the sidebar destination for the pending count.
  'budget-holder': ['Approval queue'],
  cfo: ['Approval', 'Approval queue'],
  finance: ['Approval queue'],
  // The Procurement stage of a catalogue request is approved by procurement staff.
  'procurement-officer': ['Requisitions'],
  'board-member': ['Board approvals'],
};

export function catalogueDestination(roleId: string) {
  return queuePages[roleId]?.[0];
}

/** Approval pages in the main app that also list catalogue decisions. */
export function hasCatalogueDecisions(roleId: string, page: string) {
  return queuePages[roleId]?.includes(page) ?? false;
}
