'use client';

import { useRouter } from 'next/navigation';
import { Globe } from 'lucide-react';
import { Locale } from '../i18n/config';
import { useTranslation } from './TranslationProvider';

export function LanguageSwitcher({ currentLocale }: { currentLocale: Locale }) {
  const dict = useTranslation();
  const router = useRouter();

      const toggleLanguage = () => {
    const nextLocale = currentLocale === 'en' ? 'zh' : 'en';
    document.cookie = `NEXT_LOCALE=${nextLocale}; path=/; max-age=31536000; SameSite=Lax; Secure`;
    router.refresh();
  };

  return (
    <button
      onClick={toggleLanguage}
      className="icon-tool language-switch"
      title={dict.common.toggleLanguage}
    >
      <Globe size={18} suppressHydrationWarning />
      <span className="sr-only">{dict.common.toggleLanguage}</span>
    </button>
  );
}
