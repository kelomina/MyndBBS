'use client';

import * as React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useTranslation } from './TranslationProvider';

export function ThemeToggle() {
  const dict = useTranslation();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    const timerId = window.setTimeout(() => {
      setMounted(true);
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, []);
  if (!mounted) return <div className="h-9 w-9" />;

  return (
    <button
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
      className="icon-tool theme-switch"
      title={dict.common.toggleTheme}
    >
      {resolvedTheme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
      <span className="sr-only">{dict.common.toggleTheme}</span>
    </button>
  );
}
