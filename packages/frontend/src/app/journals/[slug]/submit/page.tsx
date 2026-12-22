'use client'

import Link from 'next/link'
import { useTranslation } from '../../../../components/TranslationProvider'
import { FormEvent, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'

export default function SubmitJournalPage() {
  const { community: copy } = useTranslation()
  const params = useParams<{ slug: string }>(); const router = useRouter()
  const [title, setTitle] = useState(''); const [abstract, setAbstract] = useState(''); const [file, setFile] = useState<File | null>(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  async function onSubmit(event: FormEvent) {
    event.preventDefault(); setError('')
    if (!file || file.type !== 'application/pdf' || !file.name.toLowerCase().endsWith('.pdf')) { setError(copy.pdfOnly); return }
    if (file.size >= 20 * 1024 * 1024) { setError(copy.pdf); return }
    setBusy(true)
    try {
      const journalRes = await fetch(`/api/journals/by-slug/${encodeURIComponent(decodeURIComponent(params.slug))}`); if (!journalRes.ok) throw new Error(copy.missingJournal)
      const journal = await journalRes.json() as { id: string }
      const draftRes = await fetch(`/api/journals/${journal.id}/submissions`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'include', body: JSON.stringify({ title, abstract: abstract || null }) }); if (!draftRes.ok) throw new Error(copy.createError)
      const draft = await draftRes.json() as { id: string; currentVersionId: string }
      const body = new FormData(); body.append('file', file); body.append('versionId', draft.currentVersionId); body.append('journalId', journal.id)
      const fileRes = await fetch(`/api/submissions/${draft.id}/file`, { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'include', body }); if (!fileRes.ok) throw new Error(copy.uploadError)
      const submitRes = await fetch(`/api/submissions/${draft.id}/submit`, { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'include' }); if (!submitRes.ok) throw new Error(copy.submitError)
      router.push(`/journals/${encodeURIComponent(decodeURIComponent(params.slug))}`)
    } catch (e) { setError(e instanceof Error ? e.message : copy.submitError) } finally { setBusy(false) }
  }
  return (
    <main className="writer-page writer-width">
      <div className="writer-head">
        <Link href={`/journals/${encodeURIComponent(decodeURIComponent(params.slug))}`} className="text-sm text-muted">
          &larr; {decodeURIComponent(params.slug)}
        </Link>
        <h1>{copy.submit}</h1>
      </div>
      <form onSubmit={onSubmit} className="submit-paper">
        <label>{copy.paperTitle}
          <input required maxLength={200} value={title} onChange={e => setTitle(e.target.value)} />
        </label>
        <label>{copy.abstract}
          <textarea maxLength={5000} value={abstract} onChange={e => setAbstract(e.target.value)} rows={7} />
        </label>
        <label>{copy.pdf}
          <input required type="file" accept="application/pdf,.pdf"
            onChange={e => setFile(e.target.files?.[0] ?? null)} />
        </label>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <button disabled={busy} className="compose-link">{busy ? copy.sending : copy.submit}</button>
      </form>
    </main>
  )
}
