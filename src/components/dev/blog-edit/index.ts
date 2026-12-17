import { BlogEditor } from './client'

const article = document.getElementById('post-content')
const controls = document.querySelector<HTMLElement>('[data-blog-edit][data-version]')
if (article && controls) {
  if (history.state?.blogEditRecovery === controls.dataset.blogEdit) {
    const state = { ...history.state }
    delete state.blogEditRecovery
    history.replaceState(state, '')
  }
  const editor = new BlogEditor(article, controls)
  // The file watcher may win the race with the response containing our signed inverse.
  import.meta.hot?.on('vite:beforeFullReload', async () => {
    await editor.pending
  })
}
