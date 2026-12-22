import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  appendCreatedComment,
  commentReader,
  updateComment,
  visiblePreview,
} from '../src/app/p/[id]/commentThread.ts'

const row = (id, parentId = null, replies = 0) => ({
  id: String(id),
  parentId: parentId === null ? null : String(parentId),
  content: 'Text ' + id,
  createdAt: new Date(1000 * id).toISOString(),
  _count: { replies },
})
const ids = (rows) => rows.map((item) => item.id)

function fixture(comments, limit = 20) {
  const requests = []
  const reader = commentReader('post', async (url) => {
    const query = new URL(url, 'http://localhost').searchParams
    const parent = query.get('parentId')
    const start = Number(query.get('skip'))
    const take = Number(query.get('take'))
    requests.push([parent, start, take])
    const rows = comments.filter((item) => parent === null || String(item.parentId) === parent)
    return { data: rows.slice(start, start + Math.min(limit, take)), total: rows.length }
  })
  return { reader, requests }
}

test('a small thread keeps chronological descendants with their true parents at depth two', async () => {
  const rows = [row(0), row(1, 0), row(2, 1), row(3, 2), row(4, 1), row(5, 3), row(6, 0)]
  const { reader, requests } = fixture(rows)
  const thread = await reader.initial(rows.length)
  assert.deepEqual(requests, [[null, 0, 100]])
  assert.deepEqual(ids(thread.pages.get(1)), ['0'])
  assert.deepEqual(ids(thread.branches.get('0')), ['1', '6'])
  assert.deepEqual(ids(thread.branches.get('1')), ['2', '3', '4', '5'])
  assert.equal(thread.branches.get('1').at(-1).parentId, '3')
  assert.equal(thread.branches.has('2'), false)
})

test('a reply to an already flattened node stays on the same branch and is inserted once', async () => {
  const rows = [row(0), row(1, 0), row(2, 1), row(3, 2)]
  const { reader } = fixture(rows)
  const thread = await reader.initial(rows.length)
  const target = { parent: rows[3], branchId: '1', flat: true }
  const created = row(4, 3)
  const updated = appendCreatedComment(thread, created, target, [])
  const repeated = appendCreatedComment(updated, created, target, [])
  assert.deepEqual(ids(repeated.branches.get('1')), ['2', '3', '4'])
  assert.equal(repeated.branches.get('1').at(-1).parentId, '3')
  assert.equal(repeated.branches.has('3'), false)
  assert.deepEqual(ids(thread.branches.get('1')), ['2', '3'])
})

test('root pagination advances by returned rows and appends to the correct final page', async () => {
  const { reader, requests } = fixture(Array.from({ length: 30 }, (_, i) => row(i)))
  const thread = await reader.initial(30)
  assert.deepEqual(
    requests.map((request) => request[1]),
    [0, 20],
  )
  assert.equal(thread.pages.get(3).length, 10)
  const updated = appendCreatedComment(thread, row(30), null, [])
  assert.deepEqual(ids(updated.pages.get(4)), ['30'])
  assert.equal(updated.total, 31)
  const next = appendCreatedComment(updated, row(31), null, [])
  assert.deepEqual(ids(next.pages.get(4)), ['30', '31'])
  assert.equal(next.total, 32)
})

test('large threads keep two visible previews and preserve all siblings on the first reply', async () => {
  const rows = [
    row(0, null, 4),
    { ...row(1, 0), deletedAt: 'deleted' },
    row(2, 0),
    row(3, 0),
    row(4, 0),
  ]
  const { reader, requests } = fixture(rows)
  const thread = await reader.initial(101)
  assert.deepEqual(requests, [
    ['null', 0, 10],
    ['0', 0, 6],
  ])
  const parent = thread.pages.get(1)[0]
  assert.deepEqual(ids(parent.previewReplies), ['2', '3'])
  const siblings = await reader.branch('0', false)
  const updated = appendCreatedComment(
    thread,
    row(5, 0),
    { parent, branchId: '0', flat: false },
    siblings,
  )
  assert.deepEqual(ids(updated.branches.get('0')), ['1', '2', '3', '4', '5'])
  const deleted = updateComment(updated, '2', { deletedAt: 'deleted', content: '' })
  assert.deepEqual(ids(deleted.branches.get('0')), ['1', '2', '3', '4', '5'])
  assert.deepEqual(ids(visiblePreview(deleted.branches.get('0'))), ['3', '4'])
  assert.deepEqual(ids(deleted.pages.get(1)[0].previewReplies), ['3'])
  const edited = updateComment(deleted, '3', { content: 'Edited' })
  assert.equal(edited.pages.get(1)[0].previewReplies[0].content, 'Edited')
  assert.equal(edited.branches.get('0')[2].content, 'Edited')
})

test('deep pagination fetches reachable descendants once and stops on repeated API pages', async () => {
  const rows = [row(1, 0, 1), row(2, 0), row(3, 1, 1), row(4, 0), row(5, 3)]
  const { reader, requests } = fixture(rows, 2)
  assert.deepEqual(ids(await reader.branch('0', true)), ['1', '2', '3', '4', '5'])
  assert.deepEqual(
    requests.map(([id, start]) => [id, start]),
    [
      ['0', 0],
      ['0', 2],
      ['1', 0],
      ['3', 0],
    ],
  )
  const stuck = commentReader('post', async () => ({ data: [row(1)], total: 2 }))
  await assert.rejects(stuck.initial(2), /ERR_FAILED_TO_FETCH_COMMENTS/)
})

test('comment creation updates local UI and keeps the verification callback', async () => {
  const source = await readFile(
    new URL('../src/app/p/[id]/CommentsSection.tsx', import.meta.url),
    'utf8',
  )
  assert.match(source, /appendCreatedComment\(prev, comment, target, existing\)/)
  assert.match(source, /parentId: target\?\.parent\.id/)
  assert.match(source, /onVerified=\{handleSubmit\}/)
  assert.doesNotMatch(source, /router\.refresh\(\)/)
})
