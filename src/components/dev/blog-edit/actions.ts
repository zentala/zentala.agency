import type { IconMeaning } from '@/lib/icons/icon-map'

export const actions = {
  edit: ['Edit', 'edit'],
  preview: ['Preview', 'review'],
  save: ['Save', 'save'],
  revise: ['Edit again', 'edit'],
  retry: ['Review again', 'review'],
  cancel: ['Cancel', 'status-declined'],
  copy: ['Copy draft', 'copy'],
  accept: ['Accept', 'done'],
  undo: ['Undo', 'status-outdated'],
} as const satisfies Record<string, [string, IconMeaning]>

export type Action = keyof typeof actions
