import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { Sidebar } from '../../../components/layout/Sidebar'
import { getPublicDictionary } from '../../../i18n/public-dictionary'
import { defaultLocale, Locale } from '../../../i18n/config'
import { serverFetch } from '../../../lib/bff/serverApi'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

export default async function JournalDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const locale = ((await headers()).get('x-locale') || defaultLocale) as Locale
  const dict = await getPublicDictionary(locale)
  let journal: { name: string; description: string | null } | null = null
  try { const response = await serverFetch(`/api/journals/by-slug/${encodeURIComponent(decodeURIComponent(slug))}`); if (response.ok) journal = await response.json() } catch { /* handled as not found */ }
  if (!journal) notFound()
  return (
    <main className="site-width community-grid inner-grid">
      <Sidebar dict={dict} />
      <article className="section-content">
        <Link href="/journals" className="breadcrumbs">&larr; {dict.common.journals}</Link>
        <h1>{journal.name}</h1>
        {journal.description && <p className="mb-7 leading-8 text-muted">{journal.description}</p>}
        <Link href={`/journals/${encodeURIComponent(decodeURIComponent(slug))}/submit`} className="compose-link">
          {dict.community.submit}
        </Link>
      </article>
    </main>
  )
}
