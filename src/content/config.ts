import { defineCollection, z } from 'astro:content'
import { glob } from 'astro/loaders'

const authorCollection = defineCollection({
  type: 'data',
  schema: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      role: z.string(),
      avatar: z.string().url(),
      profileUrl: z.string(),
    }),
  ),
})

console.log('Defining author collection') // debug

const blogCollection = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    date: z.string(),
    category: z.string(),
    imageUrl: z.string().optional(),
    excerpt: z.string(),
    author: z.string().default('pawel-zentala'),
    authorRole: z.string().optional(),
    bannerEnd: z.string().optional(),
    published: z.boolean().optional(),
    // A draft the agent judges ready for the owner's publication review.
    // Meaningful only with published: false; never publishes anything itself.
    review: z.boolean().optional(),
    series: z.string().optional(),
    part: z.number().optional(),
    linkedinPost: z.string().optional(),
  }),
})

// LinkedIn sidecars: `_<slug>.li.md`, one per post that has a LinkedIn
// companion, living next to the article in src/content/blog/. The leading
// underscore is Astro's own content-collection exclusion convention — it
// keeps the file out of `blogCollection` (which requires title/date/
// category/excerpt) without a separate top-level directory. Body is plain
// markdown, no frontmatter: what's in the file is what goes on LinkedIn.
const linkedinCollection = defineCollection({
  loader: glob({
    pattern: '_*.li.md',
    base: './src/content/blog',
    // Astro's default id generation slugifies the whole basename and drops
    // dots, so `_slug.li.md` would collide into `slugli`. Keep the id as
    // the blog post's own slug — that is the only thing callers need.
    generateId: ({ entry }) => entry.replace(/^_/, '').replace(/\.li\.md$/, ''),
  }),
  schema: z.object({}),
})

const categoryDescriptionsCollection = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
  }),
})

const notesCollection = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    date: z.string().optional(),
  }),
})

const seriesDescriptionsCollection = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    tagline: z.string().optional(),
    ctaVariant: z.string().optional(),
  }),
})

// Portfolio: things invented and built (`products`) and things only invented (`ideas`).
// `published: false` hides an entry in production; it stays visible in dev as a draft.
const creationFields = {
  title: z.string(),
  // One sentence: what it is.
  tagline: z.string(),
  // One or two sentences for the card: the problem it answers.
  problem: z.string(),
  // A meaning from src/lib/icons/icon-map.ts.
  icon: z.string(),
  order: z.number(),
  published: z.boolean().optional(),
}

const productsCollection = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/products' }),
  schema: ({ image }) =>
    z.object({
      ...creationFields,
      stage: z.enum([
        'released',
        'release-soon',
        'in-development',
        'prototype',
      ]),
      image: image().optional(),
      imageAlt: z.string().optional(),
      link: z.string().url().optional(),
      linkLabel: z.string().optional(),
      tags: z.array(z.string()).default([]),
    }),
})

const ideaSchema = z.object(creationFields)

const ideasCollection = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/ideas' }),
  schema: ideaSchema,
})

// This repository is public, so ideas the owner has not released live outside it.
// PRIVATE_IDEAS_DIR (pm3.yaml, never CI) points at them, relative to the project root.
const PRIVATE_IDEAS_DIR = process.env.PRIVATE_IDEAS_DIR

const privateIdeasCollection = defineCollection({
  loader: glob({
    pattern: PRIVATE_IDEAS_DIR ? '*.md' : [],
    base: PRIVATE_IDEAS_DIR ?? './src/content/ideas',
  }),
  schema: ideaSchema,
})

export const collections = {
  products: productsCollection,
  ideas: ideasCollection,
  privateIdeas: privateIdeasCollection,
  blog: blogCollection,
  linkedin: linkedinCollection,
  authors: authorCollection,
  'category-descriptions': categoryDescriptionsCollection,
  notes: notesCollection,
  'series-descriptions': seriesDescriptionsCollection,
}
