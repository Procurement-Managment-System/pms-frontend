import { requestWithoutAuth } from './client.ts';

export interface SupplierRegistrationDetails {
  email: string;
  company_name: string;
  public_tender?: boolean;
  tender_title?: string;
}

const registrationPath = '/api/suppliers/register/';
const privateOptions = { referrerPolicy: 'no-referrer' } as const;

export function lookupSupplierRegistration(token: string) {
  return requestWithoutAuth<SupplierRegistrationDetails>(
    `${registrationPath}invitation/${encodeURIComponent(token)}/`,
    privateOptions,
  );
}

export function requestSupplierRegistrationCode(email: string, token: string) {
  return requestWithoutAuth(`${registrationPath}request-code/`, {
    ...privateOptions,
    method: 'POST',
    body: JSON.stringify({ email, invitation_token: token }),
  });
}

export function verifySupplierRegistration(fields: Record<string, FormDataEntryValue>, email: string, token: string) {
  return requestWithoutAuth(`${registrationPath}verify/`, {
    ...privateOptions,
    method: 'POST',
    body: JSON.stringify({ ...fields, email, invitation_token: token }),
  });
}
