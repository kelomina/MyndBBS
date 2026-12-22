'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Flame, Clock3, Rows3, LayoutList } from 'lucide-react'
import { useTranslation } from '../TranslationProvider'
import type { ReactNode } from 'react'

export function FeedTabs({ active, children }: {
  active: 'general' | 'recent' | 'popular' | 'category'
  children: ReactNode
}) {
  const copy = useTranslation().community
  const [compact, setCompact] = useState(false)
  return (
    <div className="discussion" data-compact={compact}>
      <div className="feed-tools">
        <nav aria-label={copy.explore} className="feed-tabs">
          <Link prefetch={false} href="/" aria-current={active === 'general' ? 'page' : undefined}>
            {copy.discussions}
          </Link>
          <Link prefetch={false} href="/recent" aria-current={active === 'recent' ? 'page' : undefined}>
            <Clock3 size={17} />{copy.newest}
          </Link>
          <Link prefetch={false} href="/popular" aria-current={active === 'popular' ? 'page' : undefined}>
            <Flame size={17} />{copy.hot}
          </Link>
        </nav>
        <div className="view-mode" role="group" aria-label={copy.display}>
          <button type="button" aria-pressed={!compact} aria-label={copy.comfortable}
            title={copy.comfortable} onClick={() => setCompact(false)}><LayoutList size={17} /></button>
          <button type="button" aria-pressed={compact} aria-label={copy.compact}
            title={copy.compact} onClick={() => setCompact(true)}><Rows3 size={17} /></button>
        </div>
      </div>
      {children}
    </div>
  )
}
