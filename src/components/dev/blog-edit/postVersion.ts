import { constants } from 'node:fs'
import fs from 'node:fs/promises'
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
    // Windows has no O_NOFOLLOW, so a symlink is refused here too.
    if ((await fs.lstat(path)).isSymbolicLink()) return
    const file = await fs.open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const stat = await file.stat()
      if (!stat.isFile() || stat.nlink !== 1) return
      const bytes = await file.readFile()
      const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
      const { content } = parseFrontmatter(text, { frontmatter: 'empty-with-spaces' })
      if (content.trim() === post.body.trim()) return fileVersion(bytes)
      return { stale: true } as const
    } finally {
      await file.close()
    }
  } catch {
    // Keep the article readable when its source cannot be verified.
    return
  }
}
