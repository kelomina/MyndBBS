import Link from 'next/link';
import { headers } from 'next/headers';
import { Locale, defaultLocale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/get-dictionary';
import { Sidebar } from '../../../components/layout/Sidebar';
import { PostList } from '../../../components/PostList'
import { PostListRateLimitIsland } from '../../../components/PostListRateLimitIsland';
import { serverFetch } from '../../../lib/bff/serverApi';
import { getSsrRateLimitInfo } from '../../../lib/rate-limit/ssr-rate-limit';

export const dynamic = 'force-dynamic';

interface PostItem {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  author?: { username?: string | null };
  category?: { name?: string };
}

async function getPostsByTag(tag: string): Promise<{ posts: PostItem[]; rateLimited: { retryAfterSec: number } | null }> {
  try {
    const res = await serverFetch(`/api/posts?tag=${encodeURIComponent(tag)}`);
    if (res.ok) {
      const data = await res.json();
      return { posts: Array.isArray(data) ? data : [], rateLimited: null };
    }
    const rateLimited = await getSsrRateLimitInfo(res);
    return { posts: [], rateLimited };
  } catch {
    return { posts: [], rateLimited: null };
  }
}

export default async function TagDetailPage({ params }: { params: Promise<{ name: string }> }) {
  const resolved = await params;
  const tagName = decodeURIComponent(resolved.name);
  const { posts, rateLimited } = await getPostsByTag(tagName);

  const headersList = await headers();
  const locale = (headersList.get('x-locale') || defaultLocale) as Locale;
  const dict = await getDictionary(locale);

  return (
    <main className="site-width community-grid inner-grid">
      <Sidebar dict={dict} />
      <div className="section-content">
        <div className="mx-auto max-w-3xl">
          <Link
            href="/tags"
            className="mb-4 inline-block text-sm font-medium text-muted hover:text-foreground"
          >
            &larr; {dict.tags?.backToTags || 'All tags'}
          </Link>

          <h1 className="mb-8 text-3xl font-bold text-foreground"># {tagName}</h1>

          {rateLimited ? (
            <PostListRateLimitIsland
              initialRetryAfterSec={rateLimited.retryAfterSec}
              bffUrl={`/api/posts?tag=${encodeURIComponent(tagName)}`}
              emptyMessage={dict.tags?.noPosts || 'No posts with this tag yet'}
              dict={dict}
            />
          ) : posts.length === 0 ? (
            <div data-testid="empty-state" className="rounded-xl border border-border bg-card p-10 text-center text-muted">
              {dict.tags?.noPosts || 'No posts with this tag yet'}
            </div>
          ) : (
            <PostList posts={posts} dict={dict} />
          )}
        </div>
      </div>
    </main>
  );
}
