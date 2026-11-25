/** Axis top and step for four even gaps whose short labels never repeat (UGX 25M, 50M, …). */
export function spendAxis(maximum: number) {
  if (!(maximum > 0)) return { top: 4, step: 1 };
  const rough = maximum / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, ([1, 2, 2.5, 5, 10].find((multiple) => multiple * power >= rough) ?? 10) * power);
  return { top: step * 4, step };
}

const minorWords = new Set(['and', 'of', 'the', 'for', '&']);

/** Initials for a long department name ("Information and Communication Technology" → "ICT"). */
export function shortDepartmentName(name: string) {
  const words = name.split(/\s+/).filter((word) => word && !minorWords.has(word.toLowerCase()));
  return words.length >= 2 ? words.map((word) => word[0].toUpperCase()).join('') : name;
}
