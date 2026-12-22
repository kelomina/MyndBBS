import test from 'node:test'
import assert from 'node:assert/strict'
import { createDraftQueue } from '../src/app/compose/draftQueue.ts'

test('saves execute in order and a failed save does not block later saves', async () => {
  const queue = createDraftQueue()
  const events = []
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const first = queue.save(async () => { events.push('first start'); await gate; events.push('first end') })
  const failed = queue.save(async () => { events.push('failed'); throw new Error('offline') })
  const last = queue.save(async () => { events.push('last') })
  await Promise.resolve()
  assert.deepEqual(events, ['first start'])
  release()
  await first
  await assert.rejects(failed, /offline/)
  await last
  assert.deepEqual(events, ['first start', 'first end', 'failed', 'last'])
})

test('clear waits for an active save, skips stale saves and permits later edits', async () => {
  const queue = createDraftQueue()
  const events = []
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const active = queue.save(async () => { events.push('active'); await gate })
  await Promise.resolve()
  const stale = queue.save(async () => { events.push('stale') })
  const clear = queue.clear(async () => { events.push('clear') })
  const next = queue.save(async () => { events.push('new') })
  release()
  await Promise.all([active, stale, clear, next])
  assert.deepEqual(events, ['active', 'clear', 'new'])
})

test('publication prevents new autosaves even when deletion fails', async () => {
  const queue = createDraftQueue()
  const clear = queue.clear(async () => { throw new Error('offline') }, true)
  await assert.rejects(clear, /offline/)
  let called = false
  await queue.save(async () => { called = true })
  assert.equal(called, false)
})
