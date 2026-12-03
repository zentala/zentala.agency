import { decideBoardIntegration } from '@internal/decide-board/astro'
import { getDecisionReader } from '../lib/admin/reader'

export const adminAnswersIntegration = decideBoardIntegration(getDecisionReader)
