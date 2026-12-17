const intervalMs = 250
const maxTicks = 20
const requestTimeoutMs = 1000

function pageUrl() {
  return location.origin + location.pathname + location.search
}

// Vite can reload the page before Astro publishes the new Markdown body.
export function recover(slug: string, reload = () => location.reload()) {
  if (history.state?.blogEditRecovery === slug) return
  const url = pageUrl()
  let ticks = 0
  let pending: AbortController | undefined
  const timer = window.setInterval(check, intervalMs)
  window.addEventListener('pagehide', stop, { once: true })

  function stop() {
    window.clearInterval(timer)
    window.removeEventListener('pagehide', stop)
    pending?.abort()
  }

  async function check() {
    if (++ticks >= maxTicks || pageUrl() !== url) return stop()
    if (pending) return
    const request = new AbortController()
    pending = request
    const timeout = window.setTimeout(() => request.abort(), requestTimeoutMs)
    try {
      const response = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        redirect: 'error',
        signal: request.signal,
      })
      if (!response.ok) return
      const template = document.createElement('template')
      template.innerHTML = await response.text()
      const editor = template.content.querySelector<HTMLElement>('[data-blog-edit][data-version]')
      if (pageUrl() !== url) return stop()
      if (request.signal.aborted) return
      if (editor?.dataset.blogEdit !== slug || !/^[a-f0-9]{64}$/.test(editor.dataset.version ?? '')) return
      stop()
      // If navigation races another change, only a verified mount may rearm recovery.
      history.replaceState({ ...history.state, blogEditRecovery: slug }, '')
      reload()
    } catch {
      // Leave the old article readable if the dev server is unavailable.
    } finally {
      window.clearTimeout(timeout)
      pending = undefined
    }
  }
}

const script = document.querySelector<HTMLScriptElement>('script[data-blog-edit-recover]')
if (script?.dataset.blogEditRecover) recover(script.dataset.blogEditRecover)
