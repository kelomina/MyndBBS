import type { PostComment } from '../../../types'

export const PAGE_SIZE = 10
const PREVIEW_COUNT = 2
const PREVIEW_FETCH_COUNT = PREVIEW_COUNT * 3
const BATCH_SIZE = 100

type Page = { data: PostComment[]; total: number }
export type Thread = {
  pages: Map<number, PostComment[]>
  total: number
  branches: Map<string, PostComment[]>
}

export type ReplyTarget = {
  parent: PostComment
  // The last visible branch also holds all deeper descendants.
  branchId: string
  flat: boolean
}

export function visiblePreview(comments: PostComment[]) {
  return comments.filter((comment) => comment.deletedAt == null).slice(0, PREVIEW_COUNT)
}

function splitThread(comments: PostComment[]): Thread {
  const roots: PostComment[] = []
  const direct = new Map<string, PostComment[]>()
  for (const comment of comments) {
    if (!comment.parentId) {
      roots.push(comment)
      continue
    }
    const siblings = direct.get(comment.parentId) ?? []
    siblings.push(comment)
    direct.set(comment.parentId, siblings)
  }
  const pages = new Map<number, PostComment[]>()
  for (let i = 0; i < roots.length || i === 0; i += PAGE_SIZE) {
    pages.set(i / PAGE_SIZE + 1, roots.slice(i, i + PAGE_SIZE))
  }

  // Keep the API's ordering even if several comments share a timestamp.
  const order = new Map(comments.map((comment, index) => [comment.id, index]))
  const branches = new Map<string, PostComment[]>()
  for (const root of roots) {
    const children = direct.get(root.id) ?? []
    branches.set(root.id, children)
    for (const child of children) {
      const descendants = [...(direct.get(child.id) ?? [])]
      for (const next of descendants) descendants.push(...(direct.get(next.id) ?? []))
      branches.set(child.id, descendants.sort((a, b) => order.get(a.id)! - order.get(b.id)!))
    }
  }
  return { pages, total: roots.length, branches }
}

const chronological = (a: PostComment, b: PostComment) =>
  Date.parse(a.createdAt) - Date.parse(b.createdAt)

/**
 * CommentsSection reads small discussions in one batch when possible. Large posts
 * page roots and load only the selected branches. The public API may return fewer
 * than the requested rows, so advance by actual rows and detect a clamped skip.
 */
export function commentReader(postId: string, request: (url: string) => Promise<Page>) {
  const url = '/api/posts/' + encodeURIComponent(postId) + '/comments?'
  const read = (parent: string | null | undefined, skip: number, take: number) =>
    request(
      url +
        (parent === undefined ? '' : 'parentId=' + encodeURIComponent(String(parent)) + '&') +
        'skip=' +
        skip +
        '&take=' +
        take,
    )

  async function readAll(parent: string | undefined, first: Page) {
    const rows = new Map<string, PostComment>()
    let result = first
    let skip = 0
    while (true) {
      const previous = rows.size
      for (const comment of result.data) rows.set(comment.id, comment)
      skip += result.data.length
      if (rows.size >= result.total) return [...rows.values()]
      if (rows.size === previous) throw new Error('ERR_FAILED_TO_FETCH_COMMENTS')
      result = await read(parent, skip, BATCH_SIZE)
    }
  }

  async function withPreviews(comments: PostComment[]): Promise<PostComment[]> {
    // Bound concurrent preview requests when a large branch has many active replies.
    if (comments.length > PAGE_SIZE) {
      const result: PostComment[] = []
      for (let i = 0; i < comments.length; i += PAGE_SIZE) {
        result.push(...(await withPreviews(comments.slice(i, i + PAGE_SIZE))))
      }
      return result
    }
    return Promise.all(
      comments.map(async (comment) => {
        if (!comment._count?.replies) return comment
        try {
          const { data } = await read(comment.id, 0, PREVIEW_FETCH_COUNT)
          return { ...comment, previewReplies: visiblePreview(data) }
        } catch {
          // An unavailable preview must not hide its parent or prevent a later retry.
          return comment
        }
      }),
    )
  }

  async function roots(page: number) {
    const { data, total } = await read(null, (page - 1) * PAGE_SIZE, PAGE_SIZE)
    return { comments: await withPreviews(data), total }
  }

  async function initial(count: number): Promise<Thread> {
    if (count <= BATCH_SIZE) {
      const first = await read(undefined, 0, BATCH_SIZE)
      if (first.total <= BATCH_SIZE) return splitThread(await readAll(undefined, first))
    }
    const { comments, total } = await roots(1)
    return { pages: new Map([[1, comments]]), total, branches: new Map() }
  }

  async function branch(branchId: string, flat: boolean) {
    const queue = [branchId]
    const seen = new Set(queue)
    const rows: PostComment[] = []
    for (const id of queue) {
      const children = await readAll(id, await read(id, 0, BATCH_SIZE))
      for (const child of children) {
        if (seen.has(child.id)) continue
        seen.add(child.id)
        rows.push(child)
        if (flat && child._count?.replies) queue.push(child.id)
      }
    }
    return flat ? rows.sort(chronological) : withPreviews(rows)
  }

  return { initial, roots, branch }
}

export function appendCreatedComment(
  thread: Thread,
  comment: PostComment,
  target: ReplyTarget | null,
  existing: PostComment[],
): Thread {
  const append = (rows: PostComment[]) =>
    rows.some((row) => row.id === comment.id) ? rows : [...rows, comment]
  if (target) {
    const branches = new Map(thread.branches)
    branches.set(target.branchId, append(branches.get(target.branchId) ?? existing))
    return { ...thread, branches }
  }
  const pages = new Map(thread.pages)
  const page = Math.floor(thread.total / PAGE_SIZE) + 1
  const rows = pages.get(page) ?? existing
  const updated = append(rows)
  pages.set(page, updated)
  return { ...thread, pages, total: thread.total + updated.length - rows.length }
}

export function updateComment(thread: Thread, id: string, updates: Partial<PostComment>): Thread {
  function update(rows: PostComment[]): PostComment[] {
    return rows.map((row) => {
      if (row.id === id) return { ...row, ...updates }
      if (!row.previewReplies?.some((reply) => reply.id === id)) return row
      return { ...row, previewReplies: visiblePreview(update(row.previewReplies)) }
    })
  }
  return {
    ...thread,
    pages: new Map([...thread.pages].map(([page, rows]) => [page, update(rows)])),
    branches: new Map([...thread.branches].map(([parent, rows]) => [parent, update(rows)])),
  }
}
