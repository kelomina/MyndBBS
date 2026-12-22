import { expect, test, type Page } from '@playwright/test'

// The post is created by scripts/qa/seed-captcha-e2e.mjs. Only comments are mocked.
const postId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const comment = (id: string, parentId: string | null, content = id) => ({
  id,
  parentId,
  postId,
  content,
  author: {
    username: id,
    badges: [{ id: 'badge', name: 'Member', type: 'CUSTOM', icon: '⭐', color: 'orange' }],
  },
  createdAt: '2026-11-01T12:00:00Z',
})

async function openDiscussion(page: Page, verify = false, many = false) {
  await page.addInitScript(() => {
    localStorage.setItem(
      'myndbbs_cookie_consent',
      JSON.stringify({
        essential: true,
        analytics: false,
        marketing: false,
      }),
    )
  })
  const rows = [
    comment('root', null),
    comment('first', 'root'),
    comment('second', 'first'),
    comment('deep', 'second', 'https://example.org/' + 'x'.repeat(140)),
    comment('sibling', 'root'),
    comment('third', 'root'),
    comment('other', null),
  ]
  if (many) {
    for (let i = 0; i < 8; i++) rows.push(comment('extra' + i, 'first'))
  }
  const sent: { parentId?: string; content: string; captchaId?: string }[] = []
  await page.route('**/api/v1/user/profile', (route) =>
    route.fulfill({
      json: { user: { username: 'second', role: 'USER' } },
    }),
  )
  await page.route('**/api/human-verification/requirements', (route) =>
    route.fulfill({
      json: {
        enabled: verify,
        available: true,
        providerId: 'test',
        surfaces: { registration: false, post: false, comment: verify, friendRequest: false },
      },
    }),
  )
  await page.route('**/api/human-verification/challenge', (route) =>
    route.fulfill({
      status: 503,
      json: { error: 'ERR_HUMAN_VERIFICATION_UNAVAILABLE' },
    }),
  )
  await page.route('**/api/posts/comments/second', (route) =>
    route.fulfill({ json: { success: true } }),
  )
  await page.route('**/api/posts/' + postId + '/comments**', (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON()
      sent.push(body)
      if (body.content === 'pending')
        return route.fulfill({ status: 201, json: { message: 'ERR_PENDING_MODERATION' } })
      if (body.content === 'error')
        return route.fulfill({ status: 400, json: { error: 'ERR_FAILED_TO_CREATE_COMMENT' } })
      return route.fulfill({
        status: 201,
        json: comment('created' + sent.length, body.parentId ?? null, body.content),
      })
    }
    return route.fulfill({ json: { data: rows, total: rows.length } })
  })
  await page.goto('/p/' + postId + '#comments')
  await expect(page.locator('#comment-root')).toBeVisible()
  return sent
}

const toggle = (page: Page, id: string) =>
  page.locator('button[aria-controls="replies-' + id + '"]')
const trigger = (page: Page, id: string) =>
  page.locator('#comment-' + id + ' .comment-actions button[aria-expanded]')
async function expand(page: Page) {
  await toggle(page, 'root').click()
  await toggle(page, 'first').click()
}

for (const width of [320, 528, 1440]) {
  test('nested replies preserve true targets and separate drafts at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const sent = await openDiscussion(page)
    const preview = page.locator('.reply-preview button')
    await expect(preview).toHaveCount(2)
    await expect(preview.first().locator('[title="Member"]')).toHaveCount(1)
    const main = page.locator('.comment-composer textarea')
    await main.fill('draft for post')
    await preview.first().click()
    await expect(toggle(page, 'root')).toHaveAttribute('aria-expanded', 'true')
    await expect(preview.first().locator('[title="Member"]')).toHaveCount(1)
    await toggle(page, 'first').click()
    await expect(page.locator('#comment-deep .reply-target a')).toHaveText('@second')
    await trigger(page, 'deep').click()
    const editor = page.locator('#reply-editor-deep textarea')
    await expect(editor).toBeFocused()
    await editor.fill('   ')
    await expect(page.locator('#reply-editor-deep [type=submit]')).toBeDisabled()
    await editor.press('Escape')
    await expect(trigger(page, 'deep')).toBeFocused()
    await trigger(page, 'deep').click()
    await editor.fill('deep reply')
    await toggle(page, 'root').click()
    await toggle(page, 'root').click()
    await expect(editor).toHaveValue('deep reply')
    await editor.press(width === 1440 ? 'Meta+Enter' : 'Control+Enter')
    const created = page.locator('#replies-first > .comment-node > #comment-created1')
    await expect(created).toBeVisible()
    await expect(created.locator('.reply-target a')).toHaveText('@deep')
    await expect(page.locator('#replies-first .reply-branch')).toHaveCount(0)
    await expect(main).toHaveValue('draft for post')
    await expect(page.locator('#comment-deep')).toBeVisible()
    expect(sent).toEqual([{ parentId: 'deep', content: 'deep reply' }])
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true)
  })
}

test('collapsed and empty branches open after posting, moderation and errors stay local', async ({
  page,
}) => {
  const sent = await openDiscussion(page)
  await trigger(page, 'root').click()
  const editor = page.locator('#reply-editor-root textarea')
  await editor.fill('error')
  await editor.press('Control+Enter')
  await expect.poll(() => sent.length).toBe(1)
  await expect(editor).toBeEnabled()
  await expect(editor).toHaveValue('error')
  await editor.fill('pending')
  await editor.press('Control+Enter')
  await expect(editor).toHaveCount(0)
  await expect(page.locator('#comment-created2')).toHaveCount(0)
  await trigger(page, 'root').click()
  await editor.fill('new reply')
  await page.locator('#reply-editor-root [type=submit]').click()
  await expect(page.locator('#replies-root > .comment-node')).toHaveCount(4)
  await expect(page.locator('#comment-created3')).toBeVisible()
  await trigger(page, 'other').click()
  await page.locator('#reply-editor-other textarea').fill('first reply')
  await page.locator('#reply-editor-other [type=submit]').click()
  await expect(page.locator('#replies-other #comment-created4')).toBeVisible()
  await page.locator('.comment-composer textarea').fill('top level')
  await page.locator('.comment-composer button').click()
  await expect(page.locator('.comment-list > .comment-node > #comment-created5')).toBeVisible()
  expect(sent.at(-1)).toEqual({ content: 'top level' })
})

test('verification failure keeps the inline draft and sends no comment', async ({ page }) => {
  const sent = await openDiscussion(page, true)
  await trigger(page, 'root').click()
  const editor = page.locator('#reply-editor-root textarea')
  await editor.fill('draft')
  await editor.press('Control+Enter')
  await expect(page.getByRole('dialog').locator('[data-human-verification="error"]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(editor).toHaveValue('draft')
  expect(sent).toHaveLength(0)
})

test('the final page reveals new replies and deletion preserves descendants', async ({ page }) => {
  await openDiscussion(page, false, true)
  await expand(page)
  await trigger(page, 'deep').click()
  await page.locator('#reply-editor-deep textarea').fill('page two')
  await page.locator('#reply-editor-deep [type=submit]').click()
  const branch = page.locator('#replies-first')
  await expect(branch.locator('#comment-created1 .reply-target a')).toHaveText('@deep')
  await expect(branch.locator('[aria-current="page"]')).toHaveText('2')
  await branch.getByRole('button', { name: '1', exact: true }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.locator('#comment-second button:has(svg.lucide-trash-2)').click()
  await expect(page.locator('#comment-second .comment-actions')).toHaveCount(0)
  await expect(page.locator('#comment-deep')).toBeVisible()
  await toggle(page, 'first').click()
  await expect(page.locator('.reply-preview strong')).toHaveText(['deep', 'extra0'])
})
