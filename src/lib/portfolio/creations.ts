import { getCollection, type CollectionEntry } from 'astro:content'
import { isVisiblePost } from '@/lib/blog/visibility'

export type Product = CollectionEntry<'products'>
export type Idea = CollectionEntry<'ideas'> | CollectionEntry<'privateIdeas'>
export type Creation = Product | Idea

/** Reader-facing name of each product stage. */
export const STAGE_LABEL: Record<Product['data']['stage'], string> = {
  released: 'Released',
  'release-soon': 'Preparing the first release',
  'in-development': 'In development',
  prototype: 'Working prototype',
}

const byOrder = (a: Creation, b: Creation) =>
  a.data.order - b.data.order || a.id.localeCompare(b.id)

/** Products the current build may show: `published: false` appears only where drafts do. */
export async function getProducts(): Promise<Product[]> {
  const products = await getCollection('products')
  return products.filter((product) => isVisiblePost(product)).sort(byOrder)
}

/**
 * Ideas the current build may show: the public ones from this repository plus, when
 * PRIVATE_IDEAS_DIR is set, the ones kept outside it. A build without that variable
 * (the public deployment) never sees a private idea, even when Astro's content cache
 * still holds them from an earlier build.
 */
export async function getIdeas(): Promise<Idea[]> {
  const ideas: Idea[] = [
    ...(await getCollection('ideas')),
    ...(process.env.PRIVATE_IDEAS_DIR
      ? await getCollection('privateIdeas')
      : []),
  ]
  return ideas.filter((idea) => isVisiblePost(idea)).sort(byOrder)
}

export function isProduct(creation: Creation): creation is Product {
  return creation.collection === 'products'
}

export const creationHref = (creation: Creation) => `/portfolio/${creation.id}`
