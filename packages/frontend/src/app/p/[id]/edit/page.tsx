import { headers } from 'next/headers';
import { Locale, defaultLocale } from '../../../../i18n/config';
import { getDictionary } from '../../../../i18n/get-dictionary';
import { EditPostForm } from './EditPostForm';
import { notFound } from 'next/navigation';
import { serverFetch } from '../../../../lib/bff/serverApi';

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const headersList = await headers();
  const locale = (headersList.get('x-locale') || defaultLocale) as Locale;
  const dict = await getDictionary(locale);

  let post = null;
  try {
    const res = await serverFetch(`/api/posts/${id}`);
    if (res.ok) {
      post = await res.json();
    } else if (res.status === 404) {
      return notFound();
    }
  } catch (error) {
    console.error('Failed to fetch post:', error);
  }

  if (!post) {
    return notFound();
  }

  return (
    <main className="writer-page">
      <div className="writer-width">
        <EditPostForm dict={dict} initialPost={post} />
      </div>
    </main>
  );
}
