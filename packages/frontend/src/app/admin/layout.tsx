import React from 'react'
import Link from 'next/link'
import { getDictionary } from '../../i18n/get-dictionary'
import { defaultLocale, Locale } from '../../i18n/config'
import { headers, cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import {
  ShieldCheck,
  ShieldAlert,
  Users,
  FolderTree,
  Trash2,
  Database,
  Globe,
  ScrollText,
  Mail,
  Award,
  BarChart3,
  Plug,
} from 'lucide-react'
import { serverFetch } from '../../lib/bff/serverApi'
import { PluginSlot } from '../../components/plugins/PluginSlot'
import { TranslationProvider } from '../../components/TranslationProvider'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const headersList = await headers()
  const pathname = headersList.get('x-mynd-pathname') || ''
  const isPluginPage = pathname === '/admin/plugins' || pathname.startsWith('/admin/plugins/')
  const locale = (headersList.get('x-locale') || defaultLocale) as Locale
  const dict = await getDictionary(locale)

  // Route protection
  const cookieStore = await cookies()
  const allCookies = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join('; ')

  let response: Response
  try {
    response = await serverFetch('/api/v1/user/profile', {
      headers: {
        Cookie: allCookies,
      },
    })
  } catch {
    if (isPluginPage) notFound()
    redirect('/')
  }

  if (!response.ok) {
    if (isPluginPage) notFound()
    redirect('/login')
  }

  const data = (await response.json()) as {
    user?: {
      role?: 'SUPER_ADMIN' | 'ADMIN' | 'MODERATOR' | string
    }
  }

  if (isPluginPage && data.user?.role !== 'SUPER_ADMIN' && data.user?.role !== 'ADMIN') {
    notFound()
  }

  if (
    !data.user ||
    (data.user.role !== 'SUPER_ADMIN' &&
      data.user.role !== 'ADMIN' &&
      data.user.role !== 'MODERATOR')
  ) {
    redirect('/')
  }

  const role = data.user.role
  const isSuperAdmin = role === 'SUPER_ADMIN'
  const isAdmin = role === 'ADMIN' || isSuperAdmin

  return (
    <TranslationProvider dict={dict}>
      <div className="admin-shell">
        <aside className="admin-menu">
          <div className="flex h-16 items-center border-b border-border px-6">
            <Link href="/admin" className="text-xl font-bold tracking-tight text-primary">
              {dict.profile.adminDashboard}
            </Link>
          </div>
          <nav className="admin-links" aria-label={dict.admin.dashboard}>
            {isAdmin && (
              <Link
                href="/admin/users"
                aria-current={pathname === '/admin/users' ? 'page' : undefined}
                className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <Users className="h-5 w-5" />
                <span>{dict.admin?.users || 'Users'}</span>
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin/categories"
                aria-current={pathname === '/admin/categories' ? 'page' : undefined}
                className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <FolderTree className="h-5 w-5" />
                <span>{dict.admin?.categories || 'Categories'}</span>
              </Link>
            )}
            <Link
              href="/admin/badges"
                aria-current={pathname === '/admin/badges' ? 'page' : undefined}
              className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
            >
              <Award className="h-5 w-5" />
              <span>{dict.admin?.badgeManagement || 'Badges'}</span>
            </Link>
            <Link
              href="/admin/moderation"
                aria-current={pathname === '/admin/moderation' ? 'page' : undefined}
              className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
            >
              <ShieldAlert className="h-5 w-5" />
              <span>{dict.admin?.moderation || 'Moderation'}</span>
            </Link>
            {isAdmin && (
              <Link
                href="/admin/recycle"
                aria-current={pathname === '/admin/recycle' ? 'page' : undefined}
                className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <Trash2 className="h-5 w-5" />
                <span>{dict.admin?.recycleBin || 'Recycle Bin'}</span>
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin/protection"
                aria-current={pathname === '/admin/protection' ? 'page' : undefined}
                className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <ShieldAlert className="h-5 w-5" />
                <span>{dict.admin?.protectionTitle || 'Protection & Anti-spam'}</span>
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin/plugins"
                aria-current={pathname === '/admin/plugins' ? 'page' : undefined}
                className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <Plug className="h-5 w-5" />
                <span>{dict.admin?.pluginsTitle || 'Plugins'}</span>
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin/stats"
                aria-current={pathname === '/admin/stats' ? 'page' : undefined}
                className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <BarChart3 className="h-5 w-5" />
                <span>{dict.admin?.statsTitle || 'Site Statistics'}</span>
              </Link>
            )}
            {isSuperAdmin && (
              <Link
                href="/admin/routes"
                aria-current={pathname === '/admin/routes' ? 'page' : undefined}
                className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <ShieldCheck className="h-5 w-5" />
                <span>{dict.admin?.routingWhitelist || 'Routing Whitelist'}</span>
              </Link>
            )}
            {isSuperAdmin && (
              <Link
                href="/admin/email"
                aria-current={pathname === '/admin/email' ? 'page' : undefined}
                className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <Mail className="h-5 w-5" />
                <span>
                  {(dict.admin as unknown as { emailConfig?: string }).emailConfig ||
                    'Email Config'}
                </span>
              </Link>
            )}
            {isSuperAdmin && (
              <Link
                href="/admin/db"
                aria-current={pathname === '/admin/db' ? 'page' : undefined}
                className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <Database className="h-5 w-5" />
                <span>{dict.admin?.database || 'Database'}</span>
              </Link>
            )}
            {isSuperAdmin && (
              <Link
                href="/admin/domain"
                aria-current={pathname === '/admin/domain' ? 'page' : undefined}
                className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <Globe className="h-5 w-5" />
                <span>
                  {(dict.admin as unknown as { domainConfig?: string }).domainConfig ||
                    'Domain & Passkey'}
                </span>
              </Link>
            )}
            {isSuperAdmin && (
              <Link
                href="/admin/audit-logs"
                aria-current={pathname === '/admin/audit-logs' ? 'page' : undefined}
                className="flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <ScrollText className="h-5 w-5" />
                <span>{dict.admin?.auditLogs || 'Audit Logs'}</span>
              </Link>
            )}
            {isAdmin && <PluginSlot slot="admin.sidebar" />}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">


          <main className="admin-content">{children}</main>
        </div>
      </div>
    </TranslationProvider>
  )
}
