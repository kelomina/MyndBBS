import { BookOpenText, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { headers } from 'next/headers'
import { Sidebar } from '../../components/layout/Sidebar'
import { Locale, defaultLocale } from '../../i18n/config'
import { getPublicDictionary } from '../../i18n/public-dictionary'
import { serverFetch } from '../../lib/bff/serverApi'

export const dynamic = 'force-dynamic'

export default async function JournalsPage() {
  const locale = ((await headers()).get('x-locale') || defaultLocale) as Locale
  const dict = await getPublicDictionary(locale)
  let journals: Array<{ id: string; slug: string; name: string; description: string | null }> = []
  let failed = false
  try {
    const response = await serverFetch('/api/journals')
    if (response.ok) journals = await response.json()
    else failed = true
  } catch {
    failed = true
  }
  return (
    <main className="site-width community-grid inner-grid">
      <Sidebar dict={dict} />
      <div className="section-content">
        <h1>{dict.common.journals}</h1>
        <p className="text-muted">{dict.community.journalIntro}</p>
        {failed || journals.length === 0 ? (
          <div className="quiet-state">
            <BookOpenText size={40} strokeWidth={1.5} aria-hidden />
            {failed ? dict.community.unavailable : dict.community.journalEmpty}
          </div>
        ) : journals.map((journal) => (
          <Link key={journal.id} href={`/journals/${encodeURIComponent(journal.slug)}`} className="journal-row">
            <BookOpenText size={24} aria-hidden />
            <div>
              <h2>{journal.name}</h2>
              {journal.description && <p>{journal.description}</p>}
            </div>
            <ChevronRight size={17} aria-hidden />
          </Link>
        ))}
      </div>
    </main>
  )
}
