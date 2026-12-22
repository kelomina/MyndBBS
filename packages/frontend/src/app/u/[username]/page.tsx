import { Calendar } from 'lucide-react';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { Locale, defaultLocale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/get-dictionary';
import { ProfileTabs } from './ProfileTabs';
import { OwnerSettingsButton } from './OwnerSettingsButton';
import { Avatar } from '../../../components/Avatar';
import { BadgeChip } from '../../../components/BadgeChip';
import type { ProfileBadge } from '../../../types/badges';
import { serverFetch } from '../../../lib/bff/serverApi';

async function getProfile(username: string) {
  const res = await serverFetch(`/api/v1/user/public/${username}`);
  if (!res.ok) {
    return null;
  }
  const data = await res.json();
  return data.user;
}

export default async function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  // Need to await params in Next.js 15+
  const resolvedParams = await params;
  const username = resolvedParams.username;
  const user = await getProfile(username);

  const headersList = await headers();
  const locale = (headersList.get('x-locale') || defaultLocale) as Locale;
  const dict = await getDictionary(locale);

  if (!user) {
    notFound();
  }

  const joinDate = new Date(user.createdAt).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US', { month: 'long', year: 'numeric' });

  return (
    <main className="profile-page">
      <div className="profile-cover" aria-hidden></div>
      <div className="profile-width">
        <div className="profile-header relative -mt-10 mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:gap-6">
            <Avatar src={user.avatarUrl} username={user.username} size={128} className="border-4 border-background shadow-sm" />
            <div className="pb-2">
              <h1 className="text-2xl font-bold text-foreground">{user.username}</h1>
              {typeof user.bio === 'string' && user.bio.trim() !== '' && (
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">{user.bio}</p>
              )}
            </div>
          </div>
          <div className="pb-2">
            <OwnerSettingsButton username={user.username} />
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-8">
          <div className="w-full md:w-1/3 space-y-6">
            <div className="profile-details space-y-4">
              <div className="space-y-2 text-sm text-muted">
                <div className="flex items-center gap-2"><Calendar className="h-4 w-4" /> {dict.profile.joined} {joinDate}</div>
              </div>
              {user.badges && user.badges.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <h3 className="text-sm font-semibold text-foreground">{dict.profile.badges || 'Badges'}</h3>
                  <div className="flex flex-wrap gap-2">
                    {(user.badges as ProfileBadge[]).map((badge) => (
                      <BadgeChip key={badge.id} badge={badge} dict={dict} />
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-4 pt-4 border-t border-border">
                <div><span className="font-bold text-foreground">{user._count.posts}</span> <span className="text-muted text-sm">{dict.profile.posts}</span></div>
              </div>
            </div>
          </div>

          <div className="min-w-0 w-full md:w-2/3 profile-posts">
            <ProfileTabs user={user} dict={dict} locale={locale} />
          </div>
        </div>
      </div>
    </main>
  );
}
