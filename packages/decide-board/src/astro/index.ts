import type { AstroIntegration } from 'astro'
import { ANSWERS_ROUTE, handleAnswersRequest } from './answers-handler'
import type { DecisionSource } from '../server/reader'

export function decideBoardIntegration(source: DecisionSource): AstroIntegration {
  return {
    name: 'decide-board-answers',
    hooks: {
      'astro:server:setup': ({ server }) => {
        server.middlewares.use(ANSWERS_ROUTE, (req, res) => {
          void handleAnswersRequest(req, res, source)
        })
      },
    },
  }
}
