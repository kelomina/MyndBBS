import { headers } from 'next/headers';
import { Locale, defaultLocale } from '../../i18n/config';
import { getDictionary } from '../../i18n/get-dictionary';
import { ComposeForm } from './ComposeForm';

export default async function ComposePage() {
  const headersList = await headers();
  const locale = (headersList.get('x-locale') || defaultLocale) as Locale;
  const dict = await getDictionary(locale);

  return (
    <main className="writer-page">
      <div className="writer-width">
        <ComposeForm dict={dict} />
      </div>
    </main>
  );
}
