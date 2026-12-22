import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { boardTheme, postDate, postExcerpt, postTitle } from '../src/lib/community.ts'

test('post previews keep text but remove Markdown attachment and link targets', () => {
  const example = '# 开发记录\n\n**正文** [手册](/wikis/guide) ![附件](/uploads/messages/post.webp)'
  assert.equal(postExcerpt(example, '图片'), '开发记录 正文 手册 [图片]')
  assert.equal(postExcerpt('Axon_V2.6_EXP 与 a_b'), 'Axon_V2.6_EXP 与 a_b')
  assert.equal(postExcerpt('![pic](/uploads/post.png)'), '[Image]')
  assert.equal(postExcerpt('a'.repeat(1000)).length, 240)
  assert.equal(postTitle({ title: 'A', highlight: { title: '<em>社区</em>指南' } }), '社区指南')
})

test('feed dates do not vary with the server locale or timezone', () => {
  assert.equal(postDate('2026-12-22T00:01:00.000Z', 'en'), 'Dec 22, 2026')
  assert.equal(postDate('2026-12-22T00:01:00.000Z', 'zh'), '2026年12月22日')
  assert.equal(postDate('bad timestamp', 'zh'), '')
  assert.equal(boardTheme('权威信息发布'), 'news')
  assert.equal(boardTheme('New board'), 'general')
})

test('community labels are bilingual and brand assets are local', async () => {
  const read = (name) => readFile(new URL('../' + name, import.meta.url))
  const labels = async (locale) => JSON.parse(await read('src/i18n/dictionaries/' + locale + '.json')).community
  const zh = await labels('zh')
  const en = await labels('en')
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort())
  for (const copy of [zh, en]) assert.ok(Object.values(copy).every((value) => value.trim()))
  const mark = await read('public/icon.svg')
  assert.match(mark.toString(), /#FF6333/i)
  assert.deepEqual([...(await read('src/app/favicon.ico')).subarray(0, 4)], [0, 0, 1, 0])
  for (const name of ['coast', 'coast-night']) {
    const image = await read('public/' + name + '.webp')
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
    assert.ok(image.length < 500 * 1024)
  }
})
