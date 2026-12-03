import type { AstroIntegration } from 'astro'
import { ANSWERS_ROUTE, handleAnswersRequest } from './answers-handler'

export function decideBoardIntegration(planDir: string | (() => string)): AstroIntegration {
  return {
    name: 'decide-board-answers',
    hooks: {
      'astro:server:setup': ({ server }) => {
        server.middlewares.use(ANSWERS_ROUTE, (req, res) => {
          void handleAnswersRequest(req, res, typeof planDir === 'string' ? planDir : planDir())
        })
      },
    },
  }
}
