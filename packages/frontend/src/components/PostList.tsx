import Link from 'next/link'
import { MessageCircle, ThumbsUp, Inbox, BadgeCheck } from 'lucide-react'
import { getCategoryTranslation } from '../lib/utils'
import { boardTheme, postDate, postExcerpt, postTitle } from '../lib/community'
import { Avatar } from './Avatar'
import type { Dictionary, PostListPost } from '../types'

interface PostListProps {
  posts: PostListPost[]
  emptyMessage?: string
  dict: Dictionary
}

export function PostList({ posts, emptyMessage, dict }: PostListProps) {
  const copy = dict.community
  if (posts.length === 0) {
    return (
      <div data-testid="empty-state" className="quiet-state">
        <Inbox size={35} strokeWidth={1.5} aria-hidden />
        <p>{emptyMessage || copy.empty}</p>
      </div>
    )
  }

  return (
    <div className="post-rows">
      {posts.map((post) => {
        const name = post.author?.username
        const category = post.category?.name
        const board = getCategoryTranslation(category, dict)
        const author = name ? `/u/${encodeURIComponent(name)}` : undefined
        const path = `/p/${encodeURIComponent(post.id)}`
        const preview = postExcerpt(post.highlight?.content || post.content || '', copy.images)
        const votes = post._count?.upvotes ?? 0
        const comments = post._count?.comments ?? 0
        return (
          <article key={post.id} className="topic-row">
            {author ? (
              <Link prefetch={false} className="topic-avatar" href={author} aria-label={name || copy.user}>
                <Avatar src={post.author?.avatarUrl} username={name || copy.user} size={40} />
              </Link>
            ) : (
              <div className="topic-avatar"><Avatar username={copy.user} size={40} /></div>
            )}
            <div className="topic-copy">
              <h2>
                {post.status === 'FEATURED' && <BadgeCheck className="featured" size={18} aria-label={copy.featured} />}
                <Link prefetch={false} className="topic-title" href={path}>{postTitle(post)}</Link>
              </h2>
              {preview && <p className="topic-excerpt">{preview}</p>}
              <div className="topic-meta">
                {category && (
                  <Link prefetch={false} className="board-label" data-board={boardTheme(category)}
                    href={`/c/${encodeURIComponent(category)}`}>{board}</Link>
                )}
                {author ? <Link prefetch={false} href={author} className="topic-author">{name}</Link> : copy.user}
                <time dateTime={post.createdAt}>{postDate(post.createdAt, copy.language === 'zh' ? 'zh' : 'en')}</time>
              </div>
            </div>
            <div className="topic-counts">
              <span title={copy.likes} aria-label={`${copy.likes} ${votes}`}><ThumbsUp size={15} />{votes}</span>
              <Link prefetch={false} href={path + '#comments'} title={copy.replies} aria-label={`${copy.replies} ${comments}`}>
                <MessageCircle size={16} />{comments}
              </Link>
            </div>
          </article>
        )
      })}
    </div>
  )
}
