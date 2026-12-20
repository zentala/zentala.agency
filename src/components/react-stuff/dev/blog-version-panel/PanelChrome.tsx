import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import styles from './BlogVersionPanel.module.scss'

const STORAGE_KEY = 'blog-version-panel:collapsed'

type Props = {
  children: ReactNode
}

/** Floating panel chrome with collapse/expand and persisted state. Starts collapsed so it never covers the article. */
export function PanelChrome({ children }: Props) {
  const [collapsed, setCollapsed] = useState<boolean>(true)

  const toggleButton = useRef<HTMLButtonElement>(null)
  const userToggle = useRef(false)

  const toggle = useCallback(() => {
    userToggle.current = true
    setCollapsed((prev) => !prev)
  }, [])

  useEffect(() => {
    try {
      const v = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null
      if (v === '0') setCollapsed(false)
    } catch {
      // ignore — localStorage may be blocked
    }
    window.addEventListener('blog-version-panel:toggle', toggle)
    return () => window.removeEventListener('blog-version-panel:toggle', toggle)
  }, [toggle])

  useLayoutEffect(() => {
    // Restoring a saved preference must not take focus from the article.
    if (!userToggle.current) return
    userToggle.current = false
    toggleButton.current?.focus({ preventScroll: true })
    try {
      window.localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0')
    } catch {
      // The panel still works when storage is blocked.
    }
  }, [collapsed])

  if (collapsed) {
    return (
      <button
        type="button"
        ref={toggleButton}
        className={`${styles.panel} ${styles.panelCollapsed}`}
        aria-keyshortcuts="Control+h Meta+h"
        aria-label="Expand blog version panel"
        onClick={toggle}
        data-collapsed="true"
      >
        History
      </button>
    )
  }

  return (
    <aside className={styles.panel} aria-label="Blog version history" data-collapsed="false">
      <header className={styles.header}>
        <span className={styles.title}>BLOG VERSION HISTORY</span>
        <div className={styles.headerActions}>
          <span className={styles.kbdHint} title="Press Ctrl+H to toggle">
            ⌨
          </span>
          <button
            type="button"
            ref={toggleButton}
            className={styles.collapseBtn}
            onClick={toggle}
            aria-label="Collapse blog version panel"
          >
            —
          </button>
        </div>
      </header>
      {children}
    </aside>
  )
}
