/** Convert a percentage within a group to points out of the final 100. */
export function evaluationWeight(group: number | string, weight: string) {
  return Math.round(Number(group) * Number(weight)) / 100;
}
