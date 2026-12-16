import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import { join } from 'node:path'
import { parseFrontmatter } from '@astrojs/markdown-remark'
import { fileVersion } from '@/lib/dev/blog-edit/sourceFile'
import { validateSlug } from '@/lib/dev/git-history/validators'

interface Post {
  id: string
  slug: string
  body: string
}

/** Bind prepare to the page the owner saw, even if the dev server missed a reload. */
export async function postVersion(post: Post, root = process.cwd()) {
  if (!validateSlug(post.slug).ok || post.id !== `${post.slug}.md`) return
  const path = join(root, 'src/content/blog', post.id)
  try {
    const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const stat = await file.stat()
      if (!stat.isFile() || stat.nlink !== 1) return
      const bytes = await file.readFile()
      const { content } = parseFrontmatter(bytes.toString(), { frontmatter: 'empty-with-spaces' })
      if (content.trim() === post.body.trim()) return fileVersion(bytes)
    } finally {
      await file.close()
    }
  } catch {
    // Keep the article readable when its source cannot be verified.
    return
  }
}
