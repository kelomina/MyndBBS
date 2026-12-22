'use client'

import { useState, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

import { useCurrentUser } from '../../../lib/hooks'
import { CommentItem } from './CommentItem'
import { HumanVerificationDialog } from '../../../components/human-verification/HumanVerificationDialog'
import { useToast } from '../../../components/ui/Toast'
import { Avatar } from '../../../components/Avatar'
import { BadgeChip } from '../../../components/BadgeChip'
import { fetcher } from '../../../lib/api/fetcher'
import { useHumanVerificationRequirement } from '../../../lib/human-verification/requirements'
import type { Dictionary, PostComment } from '../../../types'
import {
  appendCreatedComment,
  commentReader,
  PAGE_SIZE,
  updateComment,
  visiblePreview,
  type ReplyTarget,
  type Thread,
} from './commentThread'

const MAX_DEPTH = 2
type Props = { postId: string; dict: Dictionary; initialCount: number }
type Submission = { content: string; target: ReplyTarget | null }

export function CommentsSection(props: Props) {
  return <Discussion key={props.postId} {...props} />
}

function Discussion({ postId, dict, initialCount }: Props) {
  const { toast } = useToast()
  const { user: currentUser } = useCurrentUser()
  const [count, setCount] = useState(initialCount)
  const [newComment, setNewComment] = useState('')
  const [drafts, setDrafts] = useState(new Map<string, string>())
  const [loading, setLoading] = useState(false)
  const [showCaptcha, setShowCaptcha] = useState(false)
  const captchaRequired = useHumanVerificationRequirement('comment')
  const pending = useRef<Submission | null>(null)
  const submitting = useRef(false)
  const [createdId, setCreatedId] = useState<string>()
  const [thread, setThread] = useState<Thread>()
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const [rootPage, setRootPage] = useState(1)
  const [openPages, setOpenPages] = useState(new Map<string, number>())
  const [loadingKeys, setLoadingKeys] = useState(new Set<string>())
  const reader = useMemo(() => commentReader(postId, fetcher), [postId])
  const busy = loading || showCaptcha

  useEffect(() => {
    let active = true
    void reader.initial(initialCount).then(
      (result) => {
        if (active) setThread(result)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [reader, initialCount, retry])

  useEffect(() => {
    if (createdId)
      document.getElementById('comment-' + createdId)?.scrollIntoView({ block: 'nearest' })
  }, [createdId])

  const authors = useMemo(() => {
    const result = new Map<string, string>()
    if (thread) {
      for (const rows of [...thread.pages.values(), ...thread.branches.values()]) {
        for (const item of rows) {
          if (item.author?.username) result.set(item.id, item.author.username)
        }
      }
    }
    return result
  }, [thread])

  function changeDraft(id: string, content?: string) {
    setDrafts((prev) => {
      const next = new Map(prev)
      if (content === undefined) next.delete(id)
      else next.set(id, content)
      return next
    })
  }

  function setBranchPage(id: string, page: number) {
    setOpenPages((prev) => {
      const next = new Map(prev)
      if (page) next.set(id, page)
      else next.delete(id)
      return next
    })
  }

  async function load(key: string, task: () => Promise<void>) {
    if (loadingKeys.has(key)) return
    setLoadingKeys((prev) => new Set(prev).add(key))
    try {
      await task()
    } catch {
      toast(dict.apiErrors.ERR_FAILED_TO_FETCH_COMMENTS, 'error')
    } finally {
      setLoadingKeys((prev) => {
        const next = new Set(prev)
        next.delete(key)
        return next
      })
    }
  }

  function showRootPage(page: number) {
    if (thread?.pages.has(page)) return setRootPage(page)
    void load('root', async () => {
      const { comments, total } = await reader.roots(page)
      setThread(
        (prev) => prev && { ...prev, total, pages: new Map(prev.pages).set(page, comments) },
      )
      setRootPage(page)
    })
  }

  function toggleBranch(id: string, flat: boolean) {
    if (openPages.has(id)) return setBranchPage(id, 0)
    if (thread?.branches.has(id)) return setBranchPage(id, 1)
    void load(id, async () => {
      const rows = await reader.branch(id, flat)
      setThread((prev) => prev && { ...prev, branches: new Map(prev.branches).set(id, rows) })
      setBranchPage(id, 1)
    })
  }

  function handlePreSubmit(content: string, target: ReplyTarget | null) {
    if (!content.trim() || pending.current || !thread || loadingKeys.has('root')) return
    if (target && loadingKeys.has(target.branchId)) return
    pending.current = { content, target }
    if (captchaRequired) setShowCaptcha(true)
    else void handleSubmit()
  }

  async function handleSubmit(captchaId?: string) {
    if (!pending.current || !thread || submitting.current || (captchaRequired && !captchaId)) return
    const { content, target } = pending.current
    submitting.current = true
    setShowCaptcha(false)
    setLoading(true)
    try {
      // Read a still-collapsed branch before creating a reply. Its two-row preview
      // is never a substitute for the complete list of siblings.
      const lastPage = Math.floor(thread.total / PAGE_SIZE) + 1
      let existing: PostComment[] = []
      if (target) {
        const cached = thread.branches.get(target.branchId)
        if (cached) existing = cached
        else if (target.parent._count?.replies) {
          existing = await reader.branch(target.branchId, target.flat)
        }
      } else if (thread.total % PAGE_SIZE) {
        existing = thread.pages.get(lastPage) ?? (await reader.roots(lastPage)).comments
      }

      const data = await fetcher(`/api/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({
          content,
          parentId: target?.parent.id,
          ...(captchaRequired && captchaId ? { captchaId } : {}),
        }),
      })
      if (data.message === 'ERR_PENDING_MODERATION') {
        toast(dict.apiErrors.ERR_PENDING_MODERATION, 'info')
      } else {
        const created = (data.comment ?? data) as PostComment
        const comment = { ...created, postId, parentId: target?.parent.id ?? null }
        setThread((prev) => prev && appendCreatedComment(prev, comment, target, existing))
        if (target) setBranchPage(target.branchId, Math.ceil((existing.length + 1) / PAGE_SIZE))
        else setRootPage(lastPage)
        setCount((prev) => prev + 1)
        setCreatedId(comment.id)
      }
      if (target) changeDraft(target.parent.id)
      else setNewComment('')
    } catch (err: unknown) {
      const code = err instanceof Error ? err.message : ''
      const errors: Record<string, string | undefined> = dict.apiErrors
      toast(errors[code] || dict.apiErrors.ERR_FAILED_TO_CREATE_COMMENT, 'error')
    } finally {
      pending.current = null
      submitting.current = false
      setLoading(false)
    }
  }

  async function handleDeleteComment(id: string) {
    if (!confirm(dict.post.confirmDeleteComment)) return
    try {
      await fetcher(`/api/posts/comments/${id}`, { method: 'DELETE' })
      const deletedAt = new Date().toISOString()
      setThread((prev) => prev && updateComment(prev, id, { deletedAt, content: '' }))
      changeDraft(id)
    } catch (err: unknown) {
      const code = err instanceof Error ? err.message : ''
      const errors: Record<string, string | undefined> = dict.apiErrors
      toast(errors[code] || dict.apiErrors.ERR_FAILED_TO_DELETE_COMMENT, 'error')
    }
  }

  function pagination(page: number, total: number, select: (value: number) => void) {
    const pages = Math.ceil(total / PAGE_SIZE)
    if (pages <= 1) return null
    const disabled = busy || loadingKeys.has('root')
    const start = Math.max(1, Math.min(page - 2, pages - 4))
    const button =
      'px-2 py-1 text-xs rounded border border-border hover:bg-accent disabled:opacity-40'
    return (
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
        <button
          aria-label={dict.common.previous}
          onClick={() => select(page - 1)}
          disabled={disabled || page === 1}
          className={button}
        >
          ‹
        </button>
        {Array.from({ length: Math.min(pages, 5) }, (_, index) => start + index).map((p) => (
          <button
            key={p}
            disabled={disabled}
            aria-current={p === page ? 'page' : undefined}
            onClick={() => select(p)}
            className={button + (p === page ? ' bg-primary text-primary-foreground' : '')}
          >
            {p}
          </button>
        ))}
        <button
          aria-label={dict.common.next}
          onClick={() => select(page + 1)}
          disabled={disabled || page >= pages}
          className={button}
        >
          ›
        </button>
      </div>
    )
  }

  function renderCommentNode(node: PostComment, depth: number, owner: string): ReactNode {
    const atLimit = depth === MAX_DEPTH
    const flat = depth === MAX_DEPTH - 1
    const branchId = atLimit ? owner : node.id
    const children = thread?.branches.get(node.id)
    const replyCount = children?.length ?? node._count?.replies ?? 0
    const page = openPages.get(node.id)
    const expanded = page !== undefined && !!children?.length
    const isLoading = loadingKeys.has(node.id)
    const toggle = () => toggleBranch(node.id, flat)
    const preview = visiblePreview(children ?? node.previewReplies ?? [])
    const shown = expanded ? children.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : []
    return (
      <div key={node.id} className="comment-node">
        <CommentItem
          comment={node}
          dict={dict}
          draft={drafts.get(node.id)}
          onDraftChange={(content) => changeDraft(node.id, content)}
          onReply={(content) =>
            handlePreSubmit(content, { parent: node, branchId, flat: flat || atLimit })
          }
          onUpdate={(updates) => setThread((prev) => prev && updateComment(prev, node.id, updates))}
          onDelete={() => handleDeleteComment(node.id)}
          busy={busy || loadingKeys.has(branchId) || loadingKeys.has('root')}
          currentUser={currentUser}
          replyToUsername={node.parentId ? authors.get(node.parentId) : null}
        />
        {!atLimit && replyCount > 0 && (
          <div className="reply-branch" data-depth={depth + 1}>
            <button
              className="reply-toggle"
              type="button"
              disabled={isLoading || busy}
              aria-expanded={expanded}
              aria-controls={'replies-' + node.id}
              onClick={toggle}
            >
              <ChevronDown size={15} aria-hidden />
              <span>
                {isLoading
                  ? dict.common.loading
                  : expanded
                    ? dict.community.hideReplies
                    : dict.community.showReplies}
              </span>
              {!isLoading && <span className="branch-count">{replyCount}</span>}
            </button>
            {!expanded && preview.length > 0 && (
              <div className="reply-preview">
                {preview.map((child) => (
                  <button
                    type="button"
                    key={child.id}
                    onClick={toggle}
                    disabled={isLoading || busy}
                  >
                    <Avatar
                      src={child.author?.avatarUrl}
                      username={child.author?.username || '?'}
                      size={20}
                    />
                    <strong>{child.author?.username}</strong>
                    {Array.isArray(child.author?.badges) &&
                      child.author.badges.map((b) => (
                        <BadgeChip key={b.id} badge={b} dict={dict} compact />
                      ))}
                    <span>{child.content}</span>
                  </button>
                ))}
              </div>
            )}
            <div id={'replies-' + node.id} className="reply-children" hidden={!expanded}>
              {shown.map((child) => renderCommentNode(child, depth + 1, node.id))}
              {expanded && pagination(page, replyCount, (p) => setBranchPage(node.id, p))}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4" id="comment-input-area">
      <h3 className="text-lg font-bold text-foreground mb-4">
        {dict.post.comments} ({count})
      </h3>
      <HumanVerificationDialog
        isOpen={showCaptcha}
        onClose={() => {
          pending.current = null
          setShowCaptcha(false)
        }}
        purpose="comment"
        onVerified={handleSubmit}
      />
      <div className="comment-composer flex gap-4">
        <Avatar src={currentUser?.avatarUrl} username={currentUser?.username || '?'} size={32} />
        <div className="flex-1 space-y-3">
          <textarea
            value={newComment}
            disabled={busy}
            onChange={(e) => setNewComment(e.target.value)}
            className="w-full rounded-lg border border-border bg-background p-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary min-h-[100px] resize-y text-foreground"
            placeholder={dict.post.writeComment}
            aria-label={dict.post.writeComment}
          />
          <div className="flex justify-end">
            <button
              onClick={() => handlePreSubmit(newComment, null)}
              disabled={!thread || busy || loadingKeys.has('root') || !newComment.trim()}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {dict.post.postComment}
            </button>
          </div>
        </div>
      </div>
      {failed ? (
        <div role="alert" className="text-center text-muted py-4">
          {dict.apiErrors.ERR_FAILED_TO_FETCH_COMMENTS}
          <button
            className="ml-2 underline"
            onClick={() => {
              setFailed(false)
              setRetry((value) => value + 1)
            }}
          >
            {dict.community.retry}
          </button>
        </div>
      ) : !thread ? (
        <span role="status" className="text-xs text-muted">
          {dict.common.loading}
        </span>
      ) : thread.total === 0 ? (
        <div className="text-center text-muted py-4">{dict.community.noReplies}</div>
      ) : (
        <div className="comment-list" aria-busy={loadingKeys.has('root')}>
          {thread.pages.get(rootPage)?.map((root) => renderCommentNode(root, 0, root.id))}
          {pagination(rootPage, thread.total, showRootPage)}
        </div>
      )}
    </div>
  )
}
