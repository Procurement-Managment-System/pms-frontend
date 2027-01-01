import type { CommitteeCriterion, CommitteeDecision, CommitteeMemberAssignment, CommitteeScore, CommitteeSection } from '../../api/procurement/committee.ts';
import { toDate } from '../format/index.ts';

/** A score as typed on screen: kept as text so a half-typed number survives a re-render. */
export type DraftScore = { score: string; comment: string };
export type DraftScores = Record<string, DraftScore>;

export const draftKey = (quote: number, criterion: number) => `${quote}:${criterion}`;

export function draftFromScores(scores: CommitteeScore[]): DraftScores {
  return Object.fromEntries(scores.map((item) => [draftKey(item.quote, item.criterion), { score: String(Number(item.score)), comment: item.comment }]));
}

export function scoresFromDraft(draft: DraftScores, quotes: number[], criteria: CommitteeCriterion[]) {
  const result: Array<Pick<CommitteeScore, 'quote' | 'criterion' | 'score' | 'comment'>> = [];
  for (const quote of quotes) {
    for (const criterion of criteria) {
      const entry = draft[draftKey(quote, criterion.id)];
      if (!entry || (entry.score.trim() === '' && !entry.comment.trim())) continue;
      result.push({ quote, criterion: criterion.id, score: entry.score.trim(), comment: entry.comment.trim() });
    }
  }
  return result;
}

export function validScore(value: string) {
  if (value.trim() === '') return false;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 100;
}

/** Weighted section score for one quote, or null while any criterion of that section is unscored. */
export function sectionScore(draft: DraftScores, quote: number, criteria: CommitteeCriterion[], section: CommitteeSection) {
  const rows = criteria.filter((item) => item.section === section);
  if (rows.length === 0) return null;
  let total = 0;
  for (const row of rows) {
    const entry = draft[draftKey(quote, row.id)];
    if (!entry || !validScore(entry.score)) return null;
    total += Number(row.weight) * Number(entry.score);
  }
  return total / 100;
}

/**
 * The quote's weighted total out of 100:
 * technical weight × technical section score + commercial weight × commercial section score, over 100.
 * A section with no criteria counts as zero weight. Null while anything is unscored.
 */
export function weightedTotal(draft: DraftScores, quote: number, criteria: CommitteeCriterion[], technicalWeight: string, commercialWeight: string) {
  const parts: Array<[CommitteeSection, number]> = [['technical', Number(technicalWeight)], ['commercial', Number(commercialWeight)]];
  let total = 0;
  for (const [section, weight] of parts) {
    if (!criteria.some((item) => item.section === section)) continue;
    const score = sectionScore(draft, quote, criteria, section);
    if (score === null) return null;
    total += (weight * score) / 100;
  }
  return total;
}

/** Every criterion of every quote has a valid score. */
export function scoringComplete(draft: DraftScores, quotes: number[], criteria: CommitteeCriterion[]) {
  return quotes.length > 0 && criteria.length > 0 && quotes.every((quote) => criteria.every((item) => validScore(draft[draftKey(quote, item.id)]?.score ?? '')));
}

export function missingScores(draft: DraftScores, quotes: number[], criteria: CommitteeCriterion[]) {
  return quotes.reduce((count, quote) => count + criteria.filter((item) => !validScore(draft[draftKey(quote, item.id)]?.score ?? '')).length, 0);
}

/** Technical (quality) scores still without the written reason the committee rules require. */
export function missingReasons(draft: DraftScores, quotes: number[], criteria: CommitteeCriterion[]) {
  const technical = criteria.filter((item) => item.section === 'technical');
  return quotes.reduce((count, quote) => count + technical.filter((item) => !draft[draftKey(quote, item.id)]?.comment?.trim()).length, 0);
}

export const decisionLabel: Record<CommitteeDecision, string> = { award: 'Award', reject: 'Reject all bids', rebid: 'Rebid' };

/** The member's own ranking, best first. */
export function memberRanking(assignment: CommitteeMemberAssignment, draft: DraftScores) {
  return assignment.quotes
    .map((quote) => ({ quote, total: weightedTotal(draft, quote.id, assignment.criteria, assignment.technical_weight, assignment.commercial_weight) }))
    .sort((a, b) => (b.total ?? -1) - (a.total ?? -1));
}

/** "Due in 2 days", "Due today" or "Past due", from the deadline. */
export function dueLabel(deadline: string, now = new Date()) {
  const date = toDate(deadline);
  if (!date) return null;
  const days = Math.ceil((date.getTime() - now.getTime()) / 86_400_000);
  return days < 0 ? 'Past due' : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due in ${days} days`;
}
