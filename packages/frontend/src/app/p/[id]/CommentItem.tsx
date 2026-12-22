'use client'
import { useToast } from '../../../components/ui/Toast'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { fetcher } from '../../../lib/api/fetcher'
import {
  ArrowBigUp,
  Bookmark,
  Share,
  MessageSquare,
  Trash2,
  Edit2,
  X,
  Check,
  Flag,
} from 'lucide-react'
import { Avatar } from '../../../components/Avatar'
import { BadgeChip } from '../../../components/BadgeChip'
import { ReportDialog } from '../../../components/ReportDialog'
import { UserHoverCard } from '../../../components/UserHoverCard'
import type { Dictionary, PostComment, CurrentUser } from '../../../types'

export function CommentItem({
  comment,
  dict,
  draft,
  onDraftChange,
  onReply,
  onUpdate,
  busy,
  onDelete,
  currentUser,
  replyToUsername,
}: {
  comment: PostComment
  dict: Dictionary
  draft?: string
  onDraftChange: (content?: string) => void
  onReply: (content: string) => void
  onUpdate: (updates: Partial<PostComment>) => void
  busy: boolean
  onDelete?: () => void
  currentUser?: CurrentUser | null
  replyToUsername?: string | null
}) {
  const { toast } = useToast()
  const [upvotes, setUpvotes] = useState(comment._count?.upvotes || 0)
  const [hasUpvoted, setHasUpvoted] = useState(comment.hasUpvoted || false)
  const [hasBookmarked, setHasBookmarked] = useState(comment.hasBookmarked || false)
  const [loadingUpvote, setLoadingUpvote] = useState(false)
  const [loadingBookmark, setLoadingBookmark] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editContent, setEditContent] = useState(comment.content)
  const [content, setContent] = useState(comment.content)
  const [isUpdating, setIsUpdating] = useState(false)
  const [updatedAt, setUpdatedAt] = useState(comment.updatedAt)
  const trigger = useRef<HTMLButtonElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const replying = draft !== undefined
  const replyLabel = dict.post.replyingTo + ' @' + (comment.author?.username || dict.community.user)

  useEffect(() => {
    if (replying) {
      editor.current?.focus({ preventScroll: true })
      editor.current?.form?.scrollIntoView({ block: 'nearest' })
    }
  }, [replying])

  function cancelReply() {
    if (busy) return
    onDraftChange()
    trigger.current?.focus({ preventScroll: true })
  }

  const [reportOpen, setReportOpen] = useState(false)

  const handleUpvote = async () => {
    if (loadingUpvote) return
    setLoadingUpvote(true)
    try {
      const data = await fetcher(`/api/posts/comments/${comment.id}/upvote`, { method: 'POST' })
      setHasUpvoted(data.upvoted)
      setUpvotes((prev: number) => (data.upvoted ? prev + 1 : prev - 1))
    } catch (error: unknown) {
      console.error('Upvote failed:', error)
      const msg = error instanceof Error ? error.message : ''
      if (msg.includes('UNAUTHORIZED') || msg.includes('login') || msg.includes('401')) {
        toast(dict.auth?.pleaseLogin || 'Please login to upvote.', 'error')
      }
    } finally {
      setLoadingUpvote(false)
    }
  }

  const handleBookmark = async () => {
    if (loadingBookmark) return
    setLoadingBookmark(true)
    try {
      const data = await fetcher(`/api/posts/comments/${comment.id}/bookmark`, { method: 'POST' })
      setHasBookmarked(data.bookmarked)
    } catch (error: unknown) {
      console.error('Bookmark failed:', error)
      const msg = error instanceof Error ? error.message : ''
      if (msg.includes('UNAUTHORIZED') || msg.includes('login') || msg.includes('401')) {
        toast(dict.auth?.pleaseLogin || 'Please login to bookmark.', 'error')
      }
    } finally {
      setLoadingBookmark(false)
    }
  }

  const handleShare = () => {
    const url = new URL(window.location.href)
    url.hash = `comment-${comment.id}`
    if (navigator.share) {
      navigator.share({
        title: `Comment by ${comment.author?.username}`,
        url: url.toString(),
      })
    } else {
      navigator.clipboard.writeText(url.toString())
      toast(dict.common?.linkCopied || 'Comment link copied to clipboard!', 'success')
    }
  }

  const handleEditSubmit = async () => {
    if (!editContent.trim() || isUpdating) return
    setIsUpdating(true)
    try {
      const data = await fetcher(`/api/posts/comments/${comment.id}`, {
        method: 'PUT',
        body: JSON.stringify({ content: editContent }),
      })

      if (data.message === 'ERR_PENDING_MODERATION') {
        toast(
          dict.apiErrors?.ERR_PENDING_MODERATION ||
            'Your content contains moderated words and has been submitted for manual review.',
          'info',
        )
        setIsEditing(false)
        setContent(editContent)
        return
      }

      setContent(data.content)
      setUpdatedAt(data.updatedAt)
      onUpdate({ content: data.content, updatedAt: data.updatedAt })
      setIsEditing(false)
    } catch (error: unknown) {
      console.error('Update failed:', error)
      const msg = error instanceof Error ? error.message : 'Failed to update comment'
      const apiErrors = dict.apiErrors as unknown as Record<string, string | undefined>
      toast(
        apiErrors?.[msg] ||
          msg ||
          apiErrors?.ERR_FAILED_TO_UPDATE_COMMENT ||
          'Failed to update comment',
        'error',
      )
    } finally {
      setIsUpdating(false)
    }
  }

  const canDelete =
    currentUser &&
    (currentUser.username === comment.author?.username ||
      currentUser.role === 'ADMIN' ||
      currentUser.role === 'SUPER_ADMIN' ||
      currentUser.role === 'MODERATOR')

  const isDeleted = comment.deletedAt != null

  if (isDeleted) {
    return (
      <div id={`comment-${comment.id}`} className="comment-entry text-sm text-muted">
        {dict.profile?.commentDeleted || 'This comment has been deleted.'}
      </div>
    )
  }

  return (
    <div id={`comment-${comment.id}`} className="comment-entry">
      <div className="flex space-x-3">
        <Avatar
          src={comment.author?.avatarUrl}
          username={comment.author?.username || '?'}
          size={replyToUsername ? 24 : 32}
        />
        <div className="flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            {comment.author?.username ? (
              <UserHoverCard username={comment.author.username}>
                <Link
                  href={`/u/${encodeURIComponent(comment.author.username)}`}
                  className="font-medium text-foreground text-sm hover:underline"
                >
                  {comment.author.username}
                </Link>
              </UserHoverCard>
            ) : (
              <span className="font-medium text-foreground text-sm">Unknown</span>
            )}
            {Array.isArray(comment.author?.badges) && comment.author.badges.length > 0 && (
              <span className="inline-flex items-center gap-0.5">
                {comment.author.badges.map((badge) => (
                  <BadgeChip key={badge.id} badge={badge} dict={dict} compact />
                ))}
              </span>
            )}
            {replyToUsername && (
              <span className="reply-target">
                {dict.post.replyingTo}{' '}
                <Link href={`/u/${encodeURIComponent(replyToUsername)}`}>@{replyToUsername}</Link>
              </span>
            )}
            <span className="text-xs text-muted">
              {new Date(comment.createdAt).toLocaleString()}
              {updatedAt &&
                new Date(updatedAt).getTime() - new Date(comment.createdAt).getTime() > 1000 && (
                  <span className="ml-2 italic">
                    ({dict.post?.edited || 'Edited'}: {new Date(updatedAt).toLocaleString()})
                  </span>
                )}
            </span>
          </div>

          {isEditing ? (
            <div className="mt-2 flex flex-col space-y-2">
              <textarea
                className="w-full rounded-md border border-border bg-background p-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                rows={3}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                disabled={isUpdating}
              />
              <div className="flex justify-end space-x-2">
                <button
                  onClick={() => {
                    setIsEditing(false)
                    setEditContent(content)
                  }}
                  disabled={isUpdating}
                  className="flex items-center gap-1 rounded-md px-3 py-1 text-xs font-medium text-muted hover:bg-muted/20"
                >
                  <X className="h-3 w-3" /> Cancel
                </button>
                <button
                  onClick={handleEditSubmit}
                  disabled={isUpdating || !editContent.trim() || editContent === content}
                  className="flex items-center gap-1 rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  <Check className="h-3 w-3" /> Save
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-1 text-sm text-foreground whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
              {content}
            </p>
          )}

          <div className="comment-actions flex flex-wrap items-center text-xs text-muted font-medium">
            <button
              onClick={handleUpvote}
              disabled={loadingUpvote}
              className={`flex items-center gap-1 transition-colors hover:text-primary ${hasUpvoted ? 'text-primary' : ''}`}
            >
              <ArrowBigUp className="h-4 w-4" /> {upvotes}
            </button>
            <button
              ref={trigger}
              aria-expanded={replying}
              aria-controls={replying ? 'reply-editor-' + comment.id : undefined}
              onClick={() => (replying ? editor.current?.focus() : onDraftChange(''))}
              className="flex items-center gap-1 transition-colors hover:text-primary"
            >
              <MessageSquare className="h-4 w-4" /> {dict.post?.reply || 'Reply'}
            </button>
            <button
              onClick={handleBookmark}
              disabled={loadingBookmark}
              title={dict.profile?.bookmarks || 'Bookmark'}
              className={`flex items-center gap-1 transition-colors hover:text-primary ${hasBookmarked ? 'text-primary fill-primary' : ''}`}
            >
              <Bookmark className="h-4 w-4" />
              <span className="comment-action-label">{dict.profile?.bookmarks || 'Bookmark'}</span>
            </button>
            <button
              onClick={handleShare}
              title={dict.post?.share || 'Share'}
              className="flex items-center gap-1 transition-colors hover:text-foreground"
            >
              <Share className="h-4 w-4" />
              <span className="comment-action-label">{dict.post?.share || 'Share'}</span>
            </button>
            {canDelete && (
              <>
                <button
                  onClick={() => setIsEditing(!isEditing)}
                  className="flex items-center gap-1 transition-colors hover:text-primary"
                  title={dict.post?.editComment || 'Edit Comment'}
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  onClick={onDelete}
                  className="flex items-center gap-1 transition-colors hover:text-red-500"
                  title={dict.post?.deleteComment || 'Delete Comment'}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
            {currentUser && currentUser.username !== comment.author?.username && (
              <button
                onClick={() => setReportOpen(true)}
                className="flex items-center gap-1 transition-colors hover:text-red-500"
                title={dict.report?.commentTitle || 'Report this comment'}
              >
                <Flag className="h-4 w-4" />
                <span className="comment-action-label">{dict.report?.action || 'Report'}</span>
              </button>
            )}
          </div>
          {replying && (
            <form
              id={'reply-editor-' + comment.id}
              className="inline-reply"
              onSubmit={(event) => {
                event.preventDefault()
                if (!busy && draft.trim()) onReply(draft.trim())
              }}
            >
              <textarea
                ref={editor}
                rows={2}
                maxLength={4000}
                required
                value={draft}
                disabled={busy}
                aria-label={replyLabel}
                placeholder={replyLabel}
                onChange={(event) => onDraftChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    cancelReply()
                  } else if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                    event.preventDefault()
                    if (draft.trim()) event.currentTarget.form?.requestSubmit()
                  }
                }}
              />
              <div>
                <button type="button" disabled={busy} onClick={cancelReply}>
                  {dict.common.cancel}
                </button>
                <button type="submit" disabled={busy || !draft.trim()}>
                  {dict.post.reply}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {reportOpen && (
        <ReportDialog
          isOpen
          onClose={() => setReportOpen(false)}
          targetType="COMMENT"
          postId={comment.postId ?? ''}
          commentId={comment.id}
        />
      )}
    </div>
  )
}
