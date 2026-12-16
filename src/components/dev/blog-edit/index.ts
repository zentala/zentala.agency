import { BlogEditor } from './client'

const article = document.getElementById('post-content')
const controls = document.querySelector<HTMLElement>('[data-blog-edit][data-version]')
if (article && controls) {
  const editor = new BlogEditor(article, controls)
  // The file watcher may win the race with the response containing our signed inverse.
  import.meta.hot?.on('vite:beforeFullReload', async () => {
    await editor.pending
  })
}
