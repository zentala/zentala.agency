import type { Correction } from '@/lib/dev/blog-edit/writeFile'
import type { Action } from './actions'
import { findPhrase } from './phrase'
import { apply, compare, failureMessage, readEdit, type Edit } from './session'
import { EditView } from './view'

type Draft = Extract<Edit, { kind: 'draft' }>
type Saved = Extract<Edit, { kind: 'saved' }>

export class BlogEditor {
  private edit?: Edit
  private preview?: Correction
  private readonly key: string
  private readonly view: EditView
  private readonly slug: string
  private version: string
  pending?: Promise<void>

  constructor(article: HTMLElement, controls: HTMLElement) {
    this.slug = controls.dataset.blogEdit!
    this.version = controls.dataset.version!
    this.key = 'blog-edit:pending:' + this.slug
    this.view = new EditView(article, controls)
    this.view.listen(
      (action) => this.run(action),
      () => !this.edit,
    )
    try {
      this.edit = readEdit(this.key, this.slug)
      if (this.edit) this.restore(this.edit)
    } catch {
      this.view.show(failureMessage(new Error('storage')))
    }
  }

  private restore(edit: Edit) {
    const saved = edit.kind === 'saved'
    const change = saved ? edit.inverse : edit
    const range = findPhrase(this.view.article, edit.anchor, change.oldText, saved)
    if (saved && this.version !== edit.inverse.version) {
      this.view.attach()
      this.view.show('The post changed. Undo is unavailable for this version.', 'copy', 'accept')
      this.view.compare(change.oldText, change.newText)
      this.view.revealConflict()
    } else if (saved) {
      this.view.attach(range)
      this.view.show('Saved', 'accept', 'undo')
      this.view.compare(change.newText, change.oldText)
    } else if (!range || !this.unique(change.oldText)) {
      this.view.attach()
      this.view.show(
        'The original phrase moved or changed. Copy the draft and select it again.',
        'copy',
        'cancel',
      )
      this.view.compare(change.oldText, change.newText)
      this.view.revealConflict()
    } else {
      this.view.attach(range)
      this.draft(edit)
    }
  }

  private unique(phrase: string) {
    const text = this.view.article.textContent ?? ''
    return text.indexOf(phrase) === text.lastIndexOf(phrase)
  }

  private start() {
    const selected = this.view.takeSelection()
    if (!selected) return
    const { oldText, anchor, range } = selected
    const edit: Draft = { kind: 'draft', oldText, newText: oldText, anchor }
    this.edit = edit
    const unique = this.unique(oldText)
    this.view.attach(range)
    if (!unique) {
      this.view.show(failureMessage(new Error('ambiguous')), 'cancel')
      this.view.focus('cancel')
      return
    }
    this.draft(edit, true)
  }

  private draft(edit: Draft, fresh = false) {
    this.preview = undefined
    this.view.show('', 'preview', 'cancel')
    this.view.edit(edit.newText, fresh, (value) => {
      edit.newText = value
      this.view.validate(value)
      try {
        this.keep(edit)
      } catch {
        this.view.show(failureMessage(new Error('storage')), 'copy', 'cancel')
      }
    })
    this.view.validate(edit.newText)
  }

  private keep(edit?: Edit) {
    try {
      if (edit) sessionStorage.setItem(this.key, JSON.stringify(edit))
      else sessionStorage.removeItem(this.key)
    } catch {
      throw new Error('storage')
    }
  }

  private close(text?: string) {
    this.keep()
    this.view.clear(text)
    this.preview = undefined
    this.edit = undefined
  }

  private run(action: Action) {
    if (this.pending) return
    if (action === 'edit' && !this.edit) return this.start()
    const edit = this.edit
    if (!edit) return
    const saved = edit.kind === 'saved'
    const change = saved ? edit.inverse : edit
    if (action === 'copy') return void this.view.copy(change.newText)
    if (action === 'revise' && !saved) return this.draft(edit)
    this.view.busy()
    this.pending = this.perform(action, edit)
      .catch((error) => {
        this.preview = undefined
        const preparingDraft = !saved && (action === 'preview' || action === 'retry')
        const message = failureMessage(error, preparingDraft ? change.oldText : undefined)
        if (saved) this.view.show(message, 'retry', 'copy', 'accept')
        else this.view.show(message, 'retry', 'revise', 'copy', 'cancel')
        this.view.compare(change.oldText, change.newText)
        this.view.focusStatus()
      })
      .finally(() => {
        this.pending = undefined
      })
  }

  private async perform(action: Action, edit: Edit) {
    if (action === 'cancel' || action === 'accept') return this.close()
    if (edit.kind === 'draft') this.keep(edit)
    const saved = edit.kind === 'saved'
    if (action === 'preview' || action === 'retry') {
      const result = await compare(this.slug, this.version, edit)
      this.preview = result
      if (saved) this.view.show('Review the reversal.', 'save', 'accept')
      else this.view.show('Review the change.', 'save', 'revise', 'cancel')
      this.view.compare(result.oldText, result.newText, true)
      this.view.focusStatus()
      return
    }
    const request = saved && action === 'undo' ? edit.inverse : this.preview
    if (!request) throw new Error('invalid')
    const result = await apply(request)
    this.version = result.version
    if (saved || !result.changed) return this.close(request.newText)

    const receipt: Saved = { kind: 'saved', inverse: result.inverse, anchor: edit.anchor }
    this.preview = undefined
    this.edit = receipt
    this.view.clear(request.newText)
    this.restore(receipt)
    try {
      this.keep(receipt)
    } catch {
      this.view.show(
        'Saved. Accept or undo before leaving. This tab cannot retain undo.',
        'accept',
        'undo',
      )
    }
    this.view.focusStatus()
  }
}
