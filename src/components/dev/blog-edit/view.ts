import type { Action } from './actions'
import { copyDraft, renderDiff, selectedPhrase, wrap, type Phrase } from './phrase'

const gap = 10
const pointerGuardMs = 500

export class EditView {
  private readonly status: HTMLElement
  private readonly diff: HTMLElement
  private readonly buttons: HTMLButtonElement[]
  private selection?: Phrase
  private mark?: HTMLElement
  private input?: HTMLElement
  private pointerTimer?: number
  private press?: 'current' | 'blocked'

  constructor(
    readonly article: HTMLElement,
    private readonly root: HTMLElement,
  ) {
    this.status = root.querySelector('[role=status]')!
    this.status.tabIndex = -1
    this.diff = root.querySelector('[data-rv-diff]')!
    this.buttons = Array.from(root.querySelectorAll('button[data-action]'))
  }

  listen(run: (action: Action) => void, idle: () => boolean) {
    this.root.addEventListener(
      'pointerdown',
      () => {
        this.press = this.pointerTimer === undefined ? 'current' : 'blocked'
      },
      true,
    )
    this.root.addEventListener('click', (event) => {
      if (event.detail > 0) {
        const blocked = this.pointerTimer !== undefined || this.press === 'blocked'
        this.press = undefined
        if (blocked) return
      }
      const target = event.target
      if (!(target instanceof Element)) return
      const button = target.closest('button')
      if (button?.dataset.action && !button.hidden && !button.disabled)
        run(button.dataset.action as Action)
    })
    this.root.addEventListener('mousedown', (event) => {
      if (this.selection || this.pointerTimer !== undefined) event.preventDefault()
    })
    document.addEventListener('selectionchange', () => {
      if (!idle() || this.root.contains(document.activeElement)) return
      this.selection = selectedPhrase(this.article)
      if (this.selection) this.popover()
      else this.root.hidden = true
    })
    document.addEventListener('keydown', (event) => {
      if (event.isComposing) return
      if (event.target === this.status && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault()
        return
      }
      if (event.repeat && event.key === 'Enter' && this.root.contains(event.target as Node)) {
        event.preventDefault()
        return
      }
      if (
        this.selection &&
        event.key === 'Tab' &&
        !event.shiftKey &&
        !this.root.contains(event.target as Node)
      ) {
        event.preventDefault()
        this.focus('edit')
      } else if (event.key === 'Escape' && this.selection) {
        this.clear()
      } else if (event.key === 'Escape' && !this.button('cancel').hidden) {
        run('cancel')
      }
    })
    window.addEventListener('resize', () => this.popover())
    window.addEventListener('scroll', () => this.popover())
  }

  private popover() {
    if (!this.selection) return
    this.show('', 'edit')
    this.root.className = 'not-prose rv-popover'
    const box = this.selection.range.getBoundingClientRect()
    const { offsetWidth: width, offsetHeight: height } = this.root
    const left = Math.min(Math.max(gap, box.left + (box.width - width) / 2), innerWidth - width - gap)
    const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
    const above = box.top - height - gap
    this.root.style.left = `${left}px`
    this.root.style.top = `${above > header ? above : box.bottom + gap}px`
  }

  takeSelection() {
    const selected = this.selection
    this.selection = undefined
    document.getSelection()?.removeAllRanges()
    return selected
  }

  attach(range?: Range) {
    this.root.removeAttribute('style')
    this.root.className = 'not-prose rv-thread is-active'
    if (range) {
      this.mark = wrap(range)
      this.mark.parentElement!.after(this.root)
    } else {
      this.article.before(this.root)
    }
  }

  show(message: string, ...actions: Action[]) {
    this.root.hidden = false
    this.status.textContent = message
    this.diff.replaceChildren()
    if (!actions.includes('edit')) this.guardPointer()
    for (const button of this.buttons) {
      button.hidden = !actions.includes(button.dataset.action as Action)
      button.disabled = false
    }
  }

  // A second tap or a held press can land on a new action in the same spot.
  private guardPointer() {
    if (this.press) this.press = 'blocked'
    window.clearTimeout(this.pointerTimer)
    for (const button of this.buttons) button.style.pointerEvents = 'none'
    this.pointerTimer = window.setTimeout(() => this.releasePointer(), pointerGuardMs)
  }

  private releasePointer() {
    window.clearTimeout(this.pointerTimer)
    this.pointerTimer = undefined
    for (const button of this.buttons) button.style.pointerEvents = ''
  }

  private button(action: Action) {
    return this.buttons.find((button) => button.dataset.action === action)!
  }

  focus(action: Action) {
    this.button(action).focus()
  }

  focusStatus() {
    this.status.focus()
  }

  revealConflict() {
    const copy = this.button('copy')
    this.root.style.scrollMarginTop = `calc(var(--header-spacer-height, 0px) + ${gap}px)`
    copy.focus({ preventScroll: true })
    const reveal = () => {
      if (document.activeElement !== copy) return
      this.root.scrollIntoView({ block: 'start', behavior: 'instant' })
      if (copy.getBoundingClientRect().bottom > innerHeight) copy.scrollIntoView({ block: 'nearest' })
    }
    reveal()
    // Reload can restore the previous scroll position after the module runs.
    if (document.readyState !== 'complete') {
      window.addEventListener('pageshow', () => requestAnimationFrame(reveal), { once: true })
    }
  }

  busy() {
    this.buttons.forEach((button) => {
      button.disabled = true
    })
    if (this.input) this.input.contentEditable = 'false'
  }

  edit(text: string, fresh: boolean, changed: (value: string) => void) {
    if (!this.mark) return
    this.input?.remove()
    this.mark.className = 'rv-mark rv-mark--editing'
    const input = document.createElement('ins')
    input.className = 'rv-ins rv-ins--editing'
    input.contentEditable = 'plaintext-only'
    input.setAttribute('role', 'textbox')
    input.setAttribute('aria-label', 'Replacement phrase')
    input.textContent = text
    this.input = input
    this.mark.after(input)
    input.addEventListener('input', () => changed(input.textContent ?? ''))
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault()
        this.button('preview').click()
      }
    })
    input.focus()
    const selection = document.getSelection()
    if (fresh) selection?.selectAllChildren(input)
    else selection?.collapse(input, input.childNodes.length)
  }

  validate(text: string) {
    const empty = !text.trim()
    this.button('preview').disabled = empty || text.length > 1024
    this.status.textContent = empty
      ? 'Enter a replacement phrase.'
      : text.length > 1024
        ? 'Use up to 1,024 characters.'
        : ''
  }

  compare(before: string, after: string, inline = false) {
    this.input?.remove()
    this.input = undefined
    if (this.mark) this.mark.className = 'rv-mark is-active'
    if (inline && this.mark && before !== after) {
      this.mark.className = 'rv-mark rv-mark--del'
      this.input = document.createElement('ins')
      this.input.className = 'rv-ins'
      this.input.textContent = ' ' + after
      this.mark.after(this.input)
    }
    renderDiff(this.diff, before, after)
  }

  async copy(text: string) {
    const copied = await copyDraft(text, this.diff)
    this.status.textContent = copied ? 'Draft copied.' : 'Copy the selected draft manually.'
  }

  clear(text?: string) {
    this.releasePointer()
    this.selection = undefined
    this.root.hidden = true
    this.input?.remove()
    this.input = undefined
    const paragraph = this.mark?.parentElement
    if (this.mark) this.mark.replaceWith(text ?? this.mark.textContent ?? '')
    this.mark = undefined
    paragraph?.normalize()
    this.article.after(this.root)
    this.buttons.forEach((button) => {
      button.hidden = true
    })
  }
}
