import type { RequestHandler } from 'express'
import type { ObjectStorage } from '../infrastructure/services/system/ObjectStorage'

// Never translate arbitrary request paths into private journal keys.
const image = /^\/(?:avatars\/[\w-]+|posts\/[\w-]+\/[\w-]+)\.(?:jpe?g|png|webp|gif)$/i
const message = /^\/messages\/[\w-]+\.[a-z0-9]+$/i

export function serveStoredUpload(storage: Pick<ObjectStorage, 'read'>): RequestHandler {
  return async (req, res, next) => {
    const path = req.path
    const attachment = message.test(path)
    if (!['GET', 'HEAD'].includes(req.method) || (!attachment && !image.test(path))) {
      res.sendStatus(404)
      return
    }
    try {
      const content = await storage.read('uploads' + path)
      if (!content) {
        if (attachment) res.set('Cache-Control', 'private, no-store')
        return next()
      }
      res.set({
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
        'Content-Disposition': attachment ? 'attachment' : 'inline',
        'Cache-Control': attachment ? 'private, no-store' : 'public, max-age=300, must-revalidate',
      })
      res.type(attachment ? 'application/octet-stream' : path.slice(path.lastIndexOf('.') + 1))
      res.send(content)
    } catch {
      res.set('Cache-Control', 'no-store').sendStatus(503)
    }
  }
}
