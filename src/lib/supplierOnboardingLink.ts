/** The public supplier onboarding page, filled in with the supplier's email (and name, if given). */
export function supplierOnboardingLink(origin: string, email: string, name = '') {
  const params = [`email=${encodeURIComponent(email.trim())}`];
  if (name.trim()) params.push(`name=${encodeURIComponent(name.trim())}`);
  return `${origin}/?supplierOnboarding&${params.join('&')}`;
}
