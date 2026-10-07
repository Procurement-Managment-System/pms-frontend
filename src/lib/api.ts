/**
 * Use this helper from either .ts/.tsx or .js/.jsx files:
 * import { getHealth } from './lib/api'
 *
 * Example in a TSX file: import { getHealth } from '../lib/api'
 * Example in a JSX file: import { getHealth } from './lib/api'
 */

export type HealthResponse = {
  status: string
}

const apiBaseUrl = import.meta.env.VITE_API_URL

if (!apiBaseUrl) {
  throw new Error('VITE_API_URL is not defined. Add it to your .env file.')
}

export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch(`${apiBaseUrl}/api/health/`)

  if (!response.ok) {
    throw new Error(`Health check failed: ${response.status}`)
  }

  return (await response.json()) as HealthResponse
}
