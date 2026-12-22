import path from 'path'
import { configuredStorage } from './ObjectStorage'
import fs from 'fs/promises'
import { PrivateSubmissionStorage } from '../../../application/journal/SubmissionFileApplicationService'

/** Private filesystem storage for manuscript PDFs; never exposed by /uploads static serving. */
export class LocalSubmissionStorageAdapter implements PrivateSubmissionStorage {
  constructor(private readonly remote = configuredStorage()) {}
  private root(): string { return path.resolve(process.env.SUBMISSION_UPLOAD_DIR || path.join(process.cwd(), 'private-submissions')) }
  private resolveKey(key: string): string {
    const root = this.root()
    const full = path.resolve(root, key)
    if (!full.startsWith(root + path.sep)) throw new Error('ERR_INVALID_SUBMISSION_STORAGE_KEY')
    return full
  }
  public async put(key: string, content: Buffer): Promise<void> {
    if (this.remote) return this.remote.put(this.privateKey(key), content)
    const full = this.resolveKey(key)
    await fs.mkdir(path.dirname(full), { recursive: true })
    await fs.writeFile(full, content, { flag: 'wx' })
  }
  public async remove(key: string): Promise<void> {
    if (this.remote && await this.remote.remove(this.privateKey(key))) return
    try { await fs.unlink(this.resolveKey(key)) } catch (error: any) { if (error.code !== 'ENOENT') throw error }
  }
  private privateKey(key: string) {
    if (!key.startsWith('journals/')) throw new Error('ERR_INVALID_SUBMISSION_STORAGE_KEY')
    return key
  }
  public async read(key: string): Promise<Buffer> {
    const remote = await this.remote?.read(this.privateKey(key))
    return remote ?? fs.readFile(this.resolveKey(key))
  }
}
