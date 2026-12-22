import Link from 'next/link'

export function Brand({ name }: { name: string }) {
  const studio = /^KoloStudio\s*BBS$/i.test(name)
  return (
    <Link prefetch={false} className="site-brand" href="/" aria-label={name}>
      <span className="brand-mark" aria-hidden="true" />
      <span className="brand-name">{studio ? 'KoloStudio' : name}</span>
      {studio && <span className="brand-bbs">BBS</span>}
    </Link>
  )
}
