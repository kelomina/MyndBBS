import { headers } from 'next/headers'
import { Sidebar } from '../../components/layout/Sidebar'
import { Locale, defaultLocale } from '../../i18n/config'
import { getPublicDictionary } from '../../i18n/public-dictionary'
import { PostList } from '../../components/PostList'
import { SearchRateLimitIsland } from '../../components/SearchRateLimitIsland'
import { Search } from 'lucide-react'
import Link from 'next/link'
import { serverFetch } from '../../lib/bff/serverApi'
import { getSsrRateLimitInfo } from '../../lib/rate-limit/ssr-rate-limit'

export const dynamic = 'force-dynamic'

interface SearchUserResult {
  id: string
  username: string
  level: number
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const headersList = await headers()
  const locale = (headersList.get('x-locale') || defaultLocale) as Locale
  const dict = await getPublicDictionary(locale)

  const resolvedParams = await searchParams
  const q = resolvedParams.q || ''

  let posts = []
  let users: SearchUserResult[] = []
  let rateLimited: { retryAfterSec: number } | null = null

  if (q) {
    try {
      const res = await serverFetch(`/api/search?q=${encodeURIComponent(q)}`)
      if (res.ok) {
        const data = await res.json()
        posts = data.posts || []
        users = data.users || []
      } else {
        rateLimited = await getSsrRateLimitInfo(res)
      }
    } catch (error) {
      console.error('Failed to fetch search results:', error)
    }
  }

  const resultsTitle = dict.search.resultsFor.replace('{q}', q)

  return (
    <main className="site-width community-grid inner-grid">
      <Sidebar dict={dict} />

      {/* Main Content Area */}
      <div className="section-content">
        <div className="mx-auto max-w-3xl space-y-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground">
              {q ? resultsTitle : dict.common.search}
            </h1>
          </div>

          <form action="/search" className="search-again" role="search">
            <input name="q" type="search" defaultValue={q} key={q} placeholder={dict.community.searchHelp}
              aria-label={dict.common.search} required />
            <button className="compose-link" type="submit"><Search size={16} />{dict.common.search}</button>
          </form>
          {q && rateLimited ? (
            <SearchRateLimitIsland q={q} initialRetryAfterSec={rateLimited.retryAfterSec} dict={dict} />
          ) : (
            <>
              {q && posts.length === 0 && users.length === 0 && (
                <div data-testid="empty-state" className="quiet-state">{dict.search.noResults}<p>{dict.community.noResults}</p></div>
              )}

              {users.length > 0 && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-foreground border-b border-border pb-2">
                    {dict.search.users}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {users.map((user) => (
                      <Link key={user.id} href={`/u/${encodeURIComponent(user.username)}`} className="block">
                        <div className="flex items-center space-x-3 rounded-xl bg-card p-4 shadow-sm transition-shadow hover:shadow-md border border-border/50">
                          <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 font-bold text-lg">
                            {user.username?.[0]?.toUpperCase() || '?'}
                          </div>
                          <div>
                            <div className="font-medium text-foreground">{user.username}</div>
                            <div className="text-xs text-muted">Lv.{user.level}</div>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {posts.length > 0 && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-foreground border-b border-border pb-2">
                    {dict.search.posts}
                  </h2>
                  <PostList posts={posts} dict={dict} emptyMessage={dict.search.noResults} />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  )
}
