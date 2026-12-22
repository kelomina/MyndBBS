import Link from 'next/link'
import { CodeXml, Megaphone, Rocket, Sprout, FlaskConical, Hash, ChevronRight, ArrowUpRight, LayoutGrid } from 'lucide-react'
import type { Dictionary } from '../../types'
import { getCategoryTranslation } from '../../lib/utils'
import { boardTheme } from '../../lib/community'
import { serverFetch } from '../../lib/bff/serverApi'

const boardIcons = {
  tech: CodeXml, news: Megaphone, release: Rocket, welcome: Sprout, lab: FlaskConical, general: Hash,
}

async function loadList(path: string) {
  try {
    const response = await serverFetch(path)
    if (response.ok) return await response.json()
  } catch {
    // These links are supplementary. Keep the post and its retry state available.
  }
}

export function loadSidebar() {
  return Promise.all([loadList('/api/categories'), loadList('/api/tags')])
}

export async function Sidebar({ dict, current, data }: {
  dict: Dictionary
  current?: string
  data?: ReturnType<typeof loadSidebar>
}) {
  const copy = dict.community
  const [boards, topics] = await (data ?? loadSidebar())
  const categories: { id: string; name: string }[] = Array.isArray(boards) ? boards : []
  const tags: { name: string; postCount: number }[] = Array.isArray(topics?.tags) ? topics.tags : []
  const top = tags.slice().sort((a, b) => b.postCount - a.postCount).slice(0, 9)
  return (
    <aside className="community-rail">
      <section className="board-directory">
        <h2>{copy.sections}</h2>
        <nav className="board-links" aria-label={copy.sections}>
          <Link prefetch={false} href="/" className="board-home"><LayoutGrid size={16} />{copy.all}</Link>
          {categories.map(({ id, name }) => {
            const theme = boardTheme(name)
            const Icon = boardIcons[theme]
            return (
              <Link prefetch={false} key={id} href={`/c/${encodeURIComponent(name)}`}
                aria-current={current === name ? 'page' : undefined} data-board={theme}>
                <span className="board-icon"><Icon size={17} /></span>
                <span>{getCategoryTranslation(name, dict)}</span>
                <ChevronRight className="board-chevron" size={15} />
              </Link>
            )
          })}
          {!categories.length && <span className="text-sm text-muted">{boards ? copy.noCategory : copy.unavailable}</span>}
        </nav>
      </section>
      {!!top.length && (
        <section className="rail-tags">
          <h2><Link prefetch={false} href="/tags">{copy.topics} <ArrowUpRight size={16} /></Link></h2>
          <div>
            {top.map(({ name }) => (
              <Link prefetch={false} key={name} href={`/tags/${encodeURIComponent(name)}`}><Hash size={13} />{name}</Link>
            ))}
          </div>
        </section>
      )}
      <footer className="rail-footer">
        <nav>
          <Link prefetch={false} href="/terms">{dict.consent.terms}</Link>
          <Link prefetch={false} href="/privacy">{dict.consent.privacy}</Link>
          <Link prefetch={false} href="/api-docs">API</Link>
        </nav>
        <p>{copy.footer}</p>
      </footer>
    </aside>
  )
}
