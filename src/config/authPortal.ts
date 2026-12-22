/**
 * The GreenHill Auth portal, where people manage their account and access.
 * Set by VITE_AUTH_PORTAL_URL in .env; empty when it is not configured.
 */
export const authPortalUrl: string = (import.meta.env.VITE_AUTH_PORTAL_URL ?? '').trim();
