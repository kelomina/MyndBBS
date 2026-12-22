jest.mock('../src/db', () => ({ prisma: {} }))

import { PluginApplicationService } from '../src/application/system/PluginApplicationService'

function fixture() {
  let row: { id: string; pluginId: string; desiredState: string } | null = {
    id: 'row-1', pluginId: 'example', desiredState: 'DISABLED',
  }
  let failCommit = false
  let reinstallAfterCommit = false
  let transactions = 0
  const remove = jest.fn(async () => ({ pluginId: 'example', state: 'DELETED', healthy: false }))
  const db = {
    $transaction: async (callback: (tx: unknown) => Promise<unknown>) => {
      transactions++
      let draft = row ? { ...row } : null
      const tx = {
        $queryRaw: async () => [{ locked: true }],
        plugin: {
          findUnique: async () => draft,
          delete: async () => { draft = null },
        },
      }
      const result = await callback(tx)
      if (failCommit) throw new Error('commit failed')
      row = draft
      if (reinstallAfterCommit && transactions === 1)
        row = { id: 'row-2', pluginId: 'example', desiredState: 'DISABLED' }
      return result
    },
  }
  const service = new PluginApplicationService({ remove } as never, db as never)
  return {
    service, remove,
    getRow: () => row,
    failCommit: () => { failCommit = true },
    reinstall: () => { reinstallAfterCommit = true },
  }
}

describe('plugin removal', () => {
  test('does not remove files if database commit fails', async () => {
    const f = fixture()
    f.failCommit()
    await expect(f.service.remove('example')).rejects.toThrow('commit failed')
    expect(f.getRow()).not.toBeNull()
    expect(f.remove).not.toHaveBeenCalled()
  })

  test('cleans files after the database transaction commits', async () => {
    const f = fixture()
    f.remove.mockImplementation(async () => {
      expect(f.getRow()).toBeNull()
      return { pluginId: 'example', state: 'DELETED', healthy: false }
    })
    await expect(f.service.remove('example')).resolves.toEqual({ pluginId: 'example', deleted: true })
    expect(f.remove).toHaveBeenCalledTimes(1)
  })

  test('retains files when the plugin is reinstalled before cleanup', async () => {
    const f = fixture()
    f.reinstall()
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await f.service.remove('example')
      expect(f.remove).not.toHaveBeenCalled()
      expect(f.getRow()?.id).toBe('row-2')
      expect(warning).toHaveBeenCalled()
    } finally { warning.mockRestore() }
  })

  test('records cleanup failure without claiming the committed database deletion failed', async () => {
    const f = fixture()
    f.remove.mockRejectedValueOnce(new Error('control unavailable'))
    const log = jest.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await expect(f.service.remove('example')).resolves.toEqual({ pluginId: 'example', deleted: true })
      expect(f.getRow()).toBeNull()
      expect(log).toHaveBeenCalled()
    } finally { log.mockRestore() }
  })
})
