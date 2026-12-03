import { decideBoardIntegration } from '@internal/decide-board/astro'
import { resolvePlanDir } from '../lib/admin/plan-dir'

export const adminAnswersIntegration = decideBoardIntegration(resolvePlanDir)
