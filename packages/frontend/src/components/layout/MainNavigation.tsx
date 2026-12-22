'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, X, Plus, Mail, Users, Settings } from 'lucide-react'
import { useTranslation } from '../TranslationProvider'
import { ThemeToggle } from '../ThemeToggle'
import { LanguageSwitcher } from '../LanguageSwitcher'
import type { Locale } from '../../i18n/config'

export function MainNavigation({ locale }: { locale: Locale }) {
  const pathname = usePathname()
  const dict = useTranslation()
  const copy = dict.community
  const dialog = useRef<HTMLDialogElement>(null)
  const links = [
    ['/', copy.forum],
    ['/wikis', copy.wiki],
    ['/journals', dict.common.journals],
    ['/tags', copy.tags],
  ]
  const navigation = (
    <nav aria-label={copy.navigation} className="site-nav">
      {links.map(([href, label]) => {
        const active = href === '/'
          ? /^\/(?:$|popular$|recent$|c\/|p\/|compose$|search$)/.test(pathname)
          : pathname === href || pathname.startsWith(href + '/')
        return (
          <Link prefetch={false} key={href} aria-current={active ? 'page' : undefined} href={href}
            onClick={() => dialog.current?.close()}>
            {label}
          </Link>
        )
      })}
    </nav>
  )
  return (
    <>
      {navigation}
      <button className="icon-tool mobile-menu" type="button" title={copy.menu}
        aria-label={copy.menu} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <Menu size={21} />
      </button>
      <dialog ref={dialog} className="mobile-sheet" aria-label={copy.menu}
        onClick={(event) => {
          if (event.target === dialog.current || (event.target as Element).closest('a')) {
            dialog.current?.close()
          }
        }}>
        <div className="sheet-body">
          <div className="sheet-title">
            <strong>{copy.menu}</strong>
            <button type="button" className="icon-tool" title={dict.common.close}
              aria-label={dict.common.close} onClick={() => dialog.current?.close()}><X size={20} /></button>
          </div>
          {navigation}
          <div className="sheet-links">
            <Link prefetch={false} href="/compose"><Plus size={17} />{copy.compose}</Link>
            <Link prefetch={false} href="/messages"><Mail size={17} />{dict.messages.title}</Link>
            <Link prefetch={false} href="/friends"><Users size={17} />{copy.friends}</Link>
            <Link prefetch={false} href="/u/settings"><Settings size={17} />{copy.settings}</Link>
          </div>
          <div className="sheet-tools">
            <ThemeToggle />
            <LanguageSwitcher currentLocale={locale} />
          </div>
        </div>
      </dialog>
    </>
  )
}
