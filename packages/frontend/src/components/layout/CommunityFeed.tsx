import { headers } from 'next/headers'
import Link from 'next/link'
import { Plus, RefreshCw } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { FeedTabs } from './FeedTabs'
import { Locale, defaultLocale } from '../../i18n/config'
import { getPublicDictionary } from '../../i18n/public-dictionary'
import { PostList } from '../PostList'
import { PostListRateLimitIsland } from '../PostListRateLimitIsland'
import { AutoRefresh } from '../AutoRefresh'
import { getCategoryTranslation, getPostListEmptyMessage, type PostListEmptyKind } from '../../lib/utils'
import { serverFetch } from '../../lib/bff/serverApi'
import { getSsrRateLimitInfo } from '../../lib/rate-limit/ssr-rate-limit'
import type { PostListPost } from '../../types'

type FeedProps = { kind: 'category'; category: string } | {
  kind: Exclude<PostListEmptyKind, 'category'>
  category?: never
}

/** All four routes share the SSR list and the same client-side retry URL. */
export async function CommunityFeed({ kind, category }: FeedProps) {
  const locale = ((await headers()).get('x-locale') || defaultLocale) as Locale
  const dict = await getPublicDictionary(locale)
  const copy = dict.community
  const filters = { general: '', popular: '?sortBy=popular', recent: '?sortBy=latest',
    category: `?category=${encodeURIComponent(category ?? '')}` }
  const bffUrl = '/api/posts' + filters[kind]
  const emptyMessage = getPostListEmptyMessage(kind, dict)
  let posts: PostListPost[] | null = null
  let rateLimited: { retryAfterSec: number } | null = null
  try {
    const response = await serverFetch(bffUrl)
    if (response.ok) {
      const data = await response.json()
      if (Array.isArray(data)) posts = data
    } else {
      rateLimited = await getSsrRateLimitInfo(response)
    }
  } catch (error) {
    console.error('Failed to fetch community feed', error)
  }

  return (
    <main>
      <AutoRefresh paused={!!rateLimited || !posts} />
      <div className={category ? 'board-banner' : 'community-banner'}>
        <div className="site-width banner-inner">
          <div>
            <h1>{category ? getCategoryTranslation(category, dict) : copy.hero}</h1>
            {!category && <p>{copy.intro}</p>}
          </div>
          <Link href="/compose" className="compose-link"><Plus size={18} />{copy.compose}</Link>
        </div>
      </div>
      <div className="site-width community-grid">
        <Sidebar dict={dict} current={category} />
        <FeedTabs active={kind}>
          {rateLimited ? (
            <PostListRateLimitIsland initialRetryAfterSec={rateLimited.retryAfterSec}
              bffUrl={bffUrl} emptyMessage={emptyMessage} dict={dict} />
          ) : posts ? <PostList posts={posts} emptyMessage={emptyMessage} dict={dict} /> : (
            <div className="quiet-state" role="status">
              <p>{copy.unavailable}</p>
              <a href={category ? `/c/${encodeURIComponent(category)}` : kind === 'general' ? '/' : '/' + kind}>
                <RefreshCw size={15} />{copy.retry}
              </a>
            </div>
          )}
        </FeedTabs>
      </div>
    </main>
  )
}
