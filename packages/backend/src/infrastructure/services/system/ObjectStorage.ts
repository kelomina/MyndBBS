import { createHash } from 'node:crypto'

const digest = (data: Buffer) => createHash('sha256').update(data).digest('hex')
const maxBytes = 20 * 1024 * 1024

// Storage has no public URLs. Only the backend holds the application credential.
export class ObjectStorage {
  constructor(private readonly origin: string, private readonly token: string) {
    const url = new URL(origin)
    if (
      url.origin !== origin ||
      !(url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1')) ||
      !/^[!-~]{32,512}$/.test(token)
    ) throw new Error('ERR_STORAGE_CONFIG')
  }

  private async request(method: string, key: string, data?: Buffer) {
    if (!/^(uploads\/(avatars|posts|messages)|journals)\//.test(key) ||
        !key.split('/').every(part => /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,190}$/.test(part)))
      throw new Error('ERR_INVALID_STORAGE_KEY')
    if (data && data.length > maxBytes) throw new Error('ERR_STORAGE_SIZE')
    const response = await fetch(this.origin + '/api/storage/v1/myndbbs/' + key, {
      method, redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: 'Bearer ' + this.token,
        'Accept-Encoding': 'identity',
        ...(data ? { 'Content-Type': 'application/octet-stream', 'X-Content-SHA256': digest(data) } : {}),
      },
      ...(data ? { body: new Uint8Array(data) } : {}),
    })
    if (method === 'GET' && response.status === 200) return response
    await response.body?.cancel()
    if (method !== 'PUT' && response.status === 404) return null
    if (method === 'PUT' && [200,201,204].includes(response.status)) return response
    if (method === 'DELETE' && [200,204].includes(response.status)) return response
    throw new Error('ERR_STORAGE_UNAVAILABLE')
  }

  async put(key: string, content: Buffer) {
    await this.request('PUT', key, content)
  }

  async remove(key: string) {
    return Boolean(await this.request('DELETE', key))
  }

  async read(key: string) {
    const response = await this.request('GET', key)
    if (!response) return null
    const length = Number(response.headers.get('content-length') ?? -1)
    const hash = response.headers.get('x-content-sha256')
    if (!Number.isSafeInteger(length) || length < 0 || length > maxBytes || !hash ||
        response.headers.has('content-encoding')) {
      await response.body?.cancel()
      throw new Error('ERR_STORAGE_METADATA')
    }
    const bytes = Buffer.from(await response.arrayBuffer())
    if (bytes.length !== length || digest(bytes) !== hash) throw new Error('ERR_STORAGE_INTEGRITY')
    return bytes
  }
}

export function configuredStorage() {
  const { STORAGE_ORIGIN: origin, STORAGE_TOKEN: token } = process.env
  if (origin === undefined && token === undefined) return undefined
  if (!origin || !token) throw new Error('ERR_STORAGE_CONFIG')
  return new ObjectStorage(origin, token)
}
