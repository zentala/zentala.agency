import { formatAnswerLine, NOTE_ONLY_LABEL } from '../core/answer-text'

function initBoard(root: HTMLElement) {
const ENDPOINT = root.querySelector<HTMLElement>('[data-board-endpoint]')?.dataset.boardEndpoint ?? '/__admin/answers'

interface Entry {
  card: HTMLElement
  id: string
  choice: string | null
  note: string
}

const status = root.querySelector<HTMLElement>('[data-board-status]')
const say = (text: string) => {
  if (status) status.textContent = text
}

const entries = (): Entry[] =>
  [...root.querySelectorAll<HTMLElement>('[data-decision-id]')].flatMap((card) => {
    const id = card.dataset.decisionId ?? ''
    const choice = card.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value
    const note = card.querySelector<HTMLTextAreaElement>('textarea')?.value ?? ''
    const trimmed = note.trim()
    return choice || trimmed ? [{ card, id, choice: choice ?? null, note: trimmed }] : []
  })

const isChanged = ({ card, choice, note }: Entry) =>
  (choice ?? '') !== (card.dataset.savedChoice ?? '') || note !== (card.dataset.savedNote ?? '')

const answeredIds = new Set(
  [...root.querySelectorAll<HTMLElement>('[data-initially-answered]')].map((card) => card.dataset.decisionId),
)

const groups = [...root.querySelectorAll<HTMLElement>('[data-group-count-label]')].map((grid) => {
  const ids = [...grid.querySelectorAll<HTMLElement>('[data-decision-id]')].map((card) => card.dataset.decisionId)
  const count = () => ids.filter((id) => answeredIds.has(id)).length
  const label = grid.dataset.groupCountLabel ?? ''
  const initialText = label + count()
  // Hosts accept a plain subhead string and own its markup. Bind its rendered text once.
  const header = grid.previousElementSibling
  const nodes = header && document.createTreeWalker(header, NodeFilter.SHOW_TEXT)
  let subhead: Node | undefined
  for (let node = nodes?.nextNode(); node; node = nodes?.nextNode()) {
    if (node.textContent?.trim() === initialText) subhead = node
  }
  return { count, label, subhead }
})

function refreshCounts() {
  let total = 0
  for (const { count, label, subhead } of groups) {
    const answered = count()
    total += answered
    if (subhead) subhead.textContent = label + answered
  }
  const externalId = root.dataset.externalTotalId
  const external = externalId && root.ownerDocument.getElementById(externalId)
  if (external && external.hasAttribute('data-answered-total')) external.textContent = String(total)
  root.querySelectorAll('[data-answered-total]').forEach((counter) => {
    counter.textContent = String(total)
  })
}

const clock = () => new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })

let saving = false
async function save() {
  if (saving) return
  const changed = entries().filter(isChanged)
  if (changed.length === 0) return say('Nic nowego do zapisania: wybierz opcję albo wpisz notatkę.')
  saving = true
  say('Zapisuję…')
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: changed.map(({ id, choice, note }) => ({ id, choice, note })) }),
    })
    const result = (await response.json()) as { ok: boolean; saved?: number; persisted?: Pick<Entry, 'id' | 'choice' | 'note'>[]; error?: string }
    if (!response.ok || !result.ok) return say(`Nie zapisano: ${result.error ?? response.status}`)
    const partial = result.saved !== changed.length
    if (partial && !Array.isArray(result.persisted)) {
      return say(`Nie potwierdzono całego zapisu (${result.saved ?? '?'} z ${changed.length}). Zachowano zmiany do ponownego zapisu.`)
    }
    const persisted = new Map(result.persisted?.map((row) => [row.id, row]))
    const time = clock()
    for (const entry of changed) {
      const { id, card } = entry
      const saved = partial ? persisted.get(id) : entry
      if (!saved) continue
      answeredIds.add(id)
      const options = card.querySelectorAll<HTMLInputElement>('input[type="radio"]')
      card.dataset.savedChoice = [...options].find((option) => option.value === saved.choice)?.value ?? ''
      card.dataset.savedNote = saved.note.trim()
      const mark = card.querySelector('[data-status]')
      if (mark) mark.textContent = partial
        ? `odpowiedź: ${saved.choice ?? NOTE_ONLY_LABEL}`
        : `wysłano: ${saved.choice ?? NOTE_ONLY_LABEL}, ${time}`
    }
    refreshCounts()
    if (partial) return say(`Zapisano ${result.saved} z ${changed.length}. Sprawdź pozostałe zmiany i zapisz ponownie.`)
    say(`Zapisano ${result.saved}: ${changed.map(({ id, choice }) => `${id} ${choice ?? NOTE_ONLY_LABEL}`).join(', ')}`)
  } catch {
    say('Nie zapisano: serwer deweloperski nie odpowiada.')
  } finally {
    saving = false
  }
}

const fallback = root.querySelector<HTMLElement>('[data-copy-fallback]')
const fallbackText = fallback?.querySelector<HTMLTextAreaElement>('[data-copy-text]')

/**
 * execCommand copy from an off-screen textarea: works on plain http, where navigator.clipboard
 * is undefined. True only when the command returned true and a copy event actually fired.
 */
function copyWithSelection(text: string): boolean {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0'
  root.append(area)
  area.focus()
  area.setSelectionRange(0, text.length)
  let copyEventFired = false
  const onCopy = () => {
    copyEventFired = true
  }
  area.addEventListener('copy', onCopy, { once: true })
  try {
    return document.execCommand('copy') && copyEventFired
  } catch {
    return false
  } finally {
    area.removeEventListener('copy', onCopy)
    area.remove()
  }
}

/** Last resort: the text in a visible read-only field, pre-selected for Ctrl+C. */
function showManually(text: string) {
  if (!fallback || !fallbackText) return say('Nie udało się skopiować. Odpowiedzi:\n' + text)
  fallbackText.value = text
  fallbackText.rows = Math.min(text.split('\n').length + 1, 10)
  fallback.hidden = false
  fallbackText.focus()
  fallbackText.select()
}

async function copy() {
  const all = entries()
  if (all.length === 0) return say('Nic do skopiowania: wybierz opcję albo wpisz notatkę.')
  const text = all.map(({ id, choice, note }) => formatAnswerLine(id, choice, note)).join('\n')
  if (fallback) fallback.hidden = true
  let copied = false
  if (window.isSecureContext && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text)
      copied = true
    } catch {
      copied = false
    }
  }
  if (!copied) copied = copyWithSelection(text)
  if (copied) return say(`Skopiowano ${all.length} odpowiedzi.`)
  say('Schowek niedostępny: skopiuj tekst ręcznie.')
  showManually(text)
}

/** Marks cards whose choice or note differs from the saved state ("zmieniona"). */
function markChanged() {
  const changed = new Set(entries().filter(isChanged).map(({ id }) => id))
  root.querySelectorAll<HTMLElement>('[data-decision-id]').forEach((card) => {
    card.toggleAttribute('data-changed', changed.has(card.dataset.decisionId ?? ''))
  })
}

const noteField = (card: HTMLElement) => card.querySelector<HTMLTextAreaElement>('textarea')

function openNote(card: HTMLElement, focus: boolean) {
  const note = card.querySelector<HTMLElement>('[data-note]')
  const toggle = card.querySelector<HTMLElement>('[data-note-toggle]')
  if (note) note.hidden = false
  if (toggle) toggle.hidden = true
  if (focus) noteField(card)?.focus()
}

/** A note with content is always visible: a draft the browser restored after a reload counts. */
function openFilledNotes() {
  root.querySelectorAll<HTMLElement>('[data-decision-id]').forEach((card) => {
    if (noteField(card)?.value.trim()) openNote(card, false)
  })
  markChanged()
}

root.querySelectorAll<HTMLElement>('[data-note-toggle]').forEach((toggle) => {
  toggle.addEventListener('click', () => {
    const card = toggle.closest<HTMLElement>('[data-decision-id]')
    if (card) openNote(card, true)
  })
})
openFilledNotes()
window.addEventListener('pageshow', openFilledNotes)

root.addEventListener('input', markChanged)
root.addEventListener('change', markChanged)
root.querySelector('[data-action="save"]')?.addEventListener('click', () => void save().then(markChanged))
root.querySelector('[data-action="copy"]')?.addEventListener('click', () => void copy())
}

document.querySelectorAll<HTMLElement>('[data-decide-board]').forEach(initBoard)
