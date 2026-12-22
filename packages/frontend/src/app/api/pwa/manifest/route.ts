import { NextResponse } from 'next/server';

/**
 * PWA manifest：经 /api/pwa/manifest 提供以绕过边缘 WAF 对
 * .webmanifest 扩展名的拦截。内容为标准 Web App Manifest。
 */
export function GET(): NextResponse {
  const manifest = {
    name: 'KoloStudio BBS',
    short_name: 'KoloStudio BBS',
    description: 'KoloStudio — 交流技术、分享作品、参与社区讨论。',
    start_url: '/',
    display: 'standalone',
    background_color: '#f6f6f5',
    theme_color: '#ff6333',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: { 'Content-Type': 'application/manifest+json' },
  });
}
