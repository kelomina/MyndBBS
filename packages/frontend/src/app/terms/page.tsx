import { headers } from "next/headers";
import { Locale, defaultLocale } from "../../i18n/config";
import { TermsEn } from "./TermsEn";
import { TermsZh } from "./TermsZh";

export default async function TermsPage() {
  const headersList = await headers();
  const locale = (headersList.get('x-locale') || defaultLocale) as Locale;

  return (
    <main className="policy-page article-body prose dark:prose-invert">
      {locale === 'zh' ? <TermsZh /> : <TermsEn />}
    </main>
  );
}
