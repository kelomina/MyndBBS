import type { PostListPost } from '../types'

/** Keep the same excerpt on the feed, tag pages and post metadata. */
export function postExcerpt(input: string, imageLabel = 'Image') {
  return input
    .slice(0, 1600)
    .replace(/\\n/g, ' ')
    .replace(/!\[[^\]\n]*\]\([^\n)]*\)/g, ' [' + imageLabel + '] ')
    .replace(/\[([^\]\n]*)\]\([^\n)]*\)/g, '$1')
    .replace(/<\/?(?:em|strong|code|p|br)\s*\/?>/gi, ' ')
    .replace(/^\s{0,3}(?:#{1,6}|>|[-+*]|\d+[.)])\s+/gm, '')
    .replace(/(\*\*|__|~~|`)(.+?)\1/g, '$2')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240)
}

export function postTitle(post: PostListPost) {
  return post.highlight?.title?.replace(/<\/?em>/gi, '') || post.title
}

export function boardTheme(name?: string | null) {
  switch (name?.toLowerCase()) {
    case '技术探讨':
    case 'tech': return 'tech'
    case '权威信息发布':
    case '公告': return 'news'
    case '新品发布': return 'release'
    case '新人专区':
    case 'life': return 'welcome'
    case '测试': return 'lab'
    default: return 'general'
  }
}

export function postDate(value: string, locale: 'en' | 'zh') {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
  }).format(date)
}
