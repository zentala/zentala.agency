import { beforeEach, describe, expect, it, vi } from 'vitest'
import { creationHref, getIdeas, getProducts } from '@/lib/portfolio/creations'

interface TestEntry {
  id: string
  collection: string
  data: { order: number; published?: boolean }
}

const collections = vi.hoisted(() => ({
  current: {} as Record<string, unknown[]>,
}))

vi.mock('astro:content', () => ({
  getCollection: async (name: string) => collections.current[name] ?? [],
}))

vi.mock('@/config/blog', () => ({ SHOW_DRAFTS: false }))

const entry = (
  collection: string,
  id: string,
  order: number,
  published?: boolean,
): TestEntry => ({ id, collection, data: { order, published } })

const ids = (entries: { id: string }[]) => entries.map(({ id }) => id)

describe('creations', () => {
  beforeEach(() => {
    collections.current = {}
    vi.stubEnv('PRIVATE_IDEAS_DIR', '../private')
  })

  it('happy: products come sorted by order, then by id', async () => {
    collections.current.products = [
      entry('products', 'c', 20, true),
      entry('products', 'b', 10, true),
      entry('products', 'a', 20, true),
    ]
    expect(ids(await getProducts())).toEqual(['b', 'a', 'c'])
  })

  it('happy: ideas merge the public and the private collection', async () => {
    collections.current.ideas = [entry('ideas', 'public', 20, true)]
    collections.current.privateIdeas = [
      entry('privateIdeas', 'private', 10, true),
    ]
    expect(ids(await getIdeas())).toEqual(['private', 'public'])
  })

  it('never lists a cached private idea when PRIVATE_IDEAS_DIR is unset', async () => {
    vi.stubEnv('PRIVATE_IDEAS_DIR', undefined)
    collections.current.privateIdeas = [
      entry('privateIdeas', 'cached', 10, true),
    ]
    expect(await getIdeas()).toEqual([])
  })

  it('hides published: false in production', async () => {
    collections.current.products = [
      entry('products', 'shown', 10, true),
      entry('products', 'hidden', 20, false),
    ]
    collections.current.privateIdeas = [
      entry('privateIdeas', 'spare', 10, false),
    ]
    expect(ids(await getProducts())).toEqual(['shown'])
    expect(await getIdeas()).toEqual([])
  })

  it('empty: no idea files give an empty list', async () => {
    expect(await getIdeas()).toEqual([])
  })

  it('links a creation to its page', () => {
    const product = entry('products', 'ptty', 10, true)
    expect(creationHref(product as never)).toBe('/portfolio/ptty')
  })
})
