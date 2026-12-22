import Link from 'next/link';
import { ShieldAlert, Home, LogIn } from 'lucide-react';
import { getDictionary } from '../../i18n/get-dictionary';
import { cookies, headers } from 'next/headers';
import { defaultLocale } from '../../i18n/config';

export default async function ForbiddenPage() {
  const cookieStore = await cookies();
  const headersStore = await headers();
  const locale = cookieStore.get('NEXT_LOCALE')?.value || headersStore.get('x-locale') || defaultLocale;
  // @ts-expect-error locale typing
  const dict = await getDictionary(locale);

  return (
    <main className="error-page">
      <ShieldAlert size={44} strokeWidth={1.6} aria-label={dict.forbidden.lockIconAlt} />
      <h1>{dict.forbidden.title}</h1>
      <p>{dict.forbidden.description}</p>
      <div>
        <Link href="/"><Home size={16} />{dict.forbidden.backToHome}</Link>
        <Link href="/login" className="compose-link"><LogIn size={16} />{dict.forbidden.goToLogin}</Link>
      </div>
    </main>
  )
}
