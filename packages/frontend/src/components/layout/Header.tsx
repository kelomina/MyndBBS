import { Brand } from './Brand'
import { MainNavigation } from './MainNavigation'
import { Megaphone } from 'lucide-react'
import { getPublicDictionary } from '../../i18n/public-dictionary'
import { Locale } from '../../i18n/config'
import { LanguageSwitcher } from '../LanguageSwitcher'
import { ThemeToggle } from '../ThemeToggle'
import { UserNav } from './UserNav'

import { SearchInput } from '../SearchInput'
import { serverFetch } from '../../lib/bff/serverApi'

interface PublicSiteSettings {
  siteName: string | null
  announcement: string | null
  registrationDisabled?: boolean
}

async function getSiteSettings(): Promise<PublicSiteSettings> {
  try {
    const res = await serverFetch('/api/public/site-settings')
    if (!res.ok) return { siteName: null, announcement: null }
    return (await res.json()) as PublicSiteSettings
  } catch {
    return { siteName: null, announcement: null }
  }
}

export async function Header({ locale }: { locale: Locale }) {
  const [dict, settings] = await Promise.all([getPublicDictionary(locale), getSiteSettings()])
  const brand = settings.siteName || 'KoloStudio BBS'
  const announcement = settings.announcement

  return (
    <>
      <a className="skip-link" href="#content">{dict.community.skip}</a>
      <header className="site-header">
        <div className="site-width top-bar">
          <Brand name={brand} />
          <MainNavigation locale={locale} />
          <SearchInput placeholder={dict.common.searchPlaceholder} />
          <div className="top-actions">
            <ThemeToggle />
            <LanguageSwitcher currentLocale={locale} />
          </div>
          <UserNav
            title={dict.common.account}
            login={dict.community.signIn}
            register={settings.registrationDisabled ? undefined : dict.community.signUp}
            messagesText={dict.messages.title}
            badgeAriaTemplate={dict.notifications.badgeAria}
            badgeTooltipTemplate={dict.notifications.badgeTooltip}
          />
        </div>
      </header>
      {announcement && (
        <div className="site-announcement" role="status">
          <Megaphone size={16} aria-hidden /> {announcement}
        </div>
      )}
    </>
  )
}
