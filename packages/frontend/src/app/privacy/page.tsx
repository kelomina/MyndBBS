import { headers } from "next/headers";
import { Locale, defaultLocale } from "../../i18n/config";
import { PrivacyEn } from "./PrivacyEn";
import { PrivacyZh } from "./PrivacyZh";

export default async function PrivacyPage() {
  const headersList = await headers();
  const locale = (headersList.get('x-locale') || defaultLocale) as Locale;

  return (
    <main className="policy-page article-body prose dark:prose-invert">
      {locale === 'zh' ? <PrivacyZh /> : <PrivacyEn />}
    </main>
  );
}
