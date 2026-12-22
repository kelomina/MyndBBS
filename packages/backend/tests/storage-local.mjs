import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { ObjectStorage } from '../dist/infrastructure/services/system/ObjectStorage.js'
import { LocalFileStorageAdapter } from '../dist/infrastructure/services/system/LocalFileStorageAdapter.js'
import { LocalSubmissionStorageAdapter } from '../dist/infrastructure/services/system/LocalSubmissionStorageAdapter.js'
import { serveStoredUpload } from '../dist/middleware/serveStoredUpload.js'
import express from 'express'
import { once } from 'node:events'

const origin = 'http://127.0.0.1:34782'
const remote = new ObjectStorage(origin, process.env.MYNDBBS_LOCAL_TEST_TOKEN)
const uploads = new LocalFileStorageAdapter(remote)
const submissions = new LocalSubmissionStorageAdapter(remote)
const id = randomUUID()
const keys = new Set()
const app = express()
app.use('/uploads', serveStoredUpload(remote))
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const forum = 'http://127.0.0.1:' + server.address().port
try {
  for (const upload of [
    data => uploads.saveAvatar(id, data, 'webp'),
    data => uploads.savePostImage(id, data, 'jpg'),
    data => uploads.saveFile(id + '.enc', data),
  ]) {
    const data = Buffer.from(randomUUID())
    const url = await upload(data)
    const key = url.slice(1)
    keys.add(key)
    await remote.put(key, data)
    await assert.rejects(remote.put(key, Buffer.from('conflict')))
    const response = await fetch(forum + url)
    assert.equal(response.status, 200)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), data)
    if (key.startsWith('uploads/messages')) assert.match(response.headers.get('cache-control'), /no-store/)
    const anonymous = await fetch(origin + '/api/storage/v1/myndbbs/' + key)
    assert.ok([401,403,404].includes(anonymous.status))
    if (key.startsWith('uploads/avatars')) await uploads.deleteAvatar(url)
    else if (key.startsWith('uploads/posts')) await uploads.deletePostImage(url)
    else await remote.remove(key)
    assert.equal(await remote.read(key), null)
    keys.delete(key)
    console.log(key.split('/')[1], 'passed')
  }
  const key = 'journals/' + id + '/submissions/' + id + '/versions/' + id + '/' + id + '.pdf'
  const data = Buffer.alloc(20 * 1024 * 1024, 73)
  await submissions.put(key, data)
  keys.add(key)
  assert.deepEqual(await submissions.read(key), data)
  assert.equal((await fetch(forum + '/uploads/' + key)).status, 404)
  await submissions.remove(key)
  assert.equal(await remote.read(key), null)
  keys.delete(key)
  console.log('private PDF 20 MiB passed')
} finally {
  server.close()
  for (const key of keys) await remote.remove(key)
}
