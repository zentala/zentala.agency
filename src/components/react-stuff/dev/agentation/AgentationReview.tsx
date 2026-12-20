import { Agentation } from 'agentation'

/** Same-origin Vite proxy to the shared Agentation backend (see astro.config.mjs). */
const AGENTATION_ENDPOINT = '/__agentation'

/** Dev-only visual feedback toolbar; omit the endpoint for local clipboard review. */
export function AgentationReview({ sync = false }: { sync?: boolean }) {
  return <Agentation endpoint={sync ? AGENTATION_ENDPOINT : undefined} appName="zentala.agency" />
}
