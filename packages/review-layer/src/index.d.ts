export interface DocumentIdentity { collection: string; file: string }
export interface ReviewConfig { root: string; project: string; collections: Record<string, string>; store?: string }
export type Range = [number, number]
export interface Anchor {
  revision: string
  block: { range: Range; kind: 'paragraph' | 'block' | 'component'; text: string; invocation?: { range: Range } }
  quote: { exact: string; offset: number; prefix?: string; suffix?: string }
  raw?: { range: Range; text: string }
}
export interface Message { id: string; by: string; body: string; at: string }
export interface Thread {
  formatVersion: 1
  doc: DocumentIdentity & { project: string }
  id: string
  kind: 'comment'
  status: 'open' | 'done' | 'declined' | 'outdated' | 'removed'
  rev: number
  createdBy: string
  createdAt: string
  updatedAt: string
  anchor: Anchor
  messages: Message[]
  resolution?: { by: string; note: string; at: string; status: Thread['status'] }
}
export function sourceRevision(source: string): string
export function listWithDiagnostics(config: ReviewConfig, doc: DocumentIdentity): Promise<{ threads: Array<Thread & { anchorState: 'attached' | 'outdated' }>; diagnostics: Array<{ file: string; code: 'empty-thread' }> }>
export function list(config: ReviewConfig, doc: DocumentIdentity): Promise<Array<Thread & { anchorState: 'attached' | 'outdated' }>>
export function createThread(config: ReviewConfig, doc: DocumentIdentity, input: { anchor: Anchor; by: string; body: string }): Promise<Thread>
export function reply(config: ReviewConfig, doc: DocumentIdentity, input: { id: string; rev: number; by: string; body: string }): Promise<Thread>
export function resolve(config: ReviewConfig, doc: DocumentIdentity, input: { id: string; rev: number; by: string; status: Thread['status']; note: string }): Promise<Thread>
