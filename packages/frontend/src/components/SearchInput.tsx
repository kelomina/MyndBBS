'use client'

import { Search, X } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useTranslation } from './TranslationProvider'

function SearchBox({ placeholder }: { placeholder: string }) {
  const q = useSearchParams().get('q') ?? ''
  const { common } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.key !== '/' ||
        event.metaKey || event.altKey || event.ctrlKey || document.querySelector('dialog[open]') ||
        (event.target instanceof HTMLElement && (event.target.isContentEditable ||
          event.target.closest('input,textarea,select,[role="textbox"]')))) return
      event.preventDefault()
      setExpanded(true)
      input.current?.select()
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  useEffect(() => {
    if (expanded) input.current?.focus()
  }, [expanded])

  function close() {
    setExpanded(false)
    input.current?.blur()
    trigger.current?.focus()
  }

  return (
    <div className="global-search" data-open={expanded}>
      <button className="icon-tool search-trigger" type="button" ref={trigger}
        title={common.search} aria-expanded={expanded} aria-label={common.search}
        onClick={() => setExpanded(true)}><Search size={19} /></button>
      <form action="/search" role="search" method="get" className="search-form"
        onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); close() } }}
        onSubmit={event => {
          if (!input.current?.value.trim()) { event.preventDefault(); input.current?.focus() }
        }}>
        <button type="submit" className="icon-tool" aria-label={common.search} title={common.search}>
          <Search size={17} aria-hidden />
        </button>
        <input key={q} type="search" name="q" autoComplete="off" aria-label={placeholder}
          placeholder={placeholder} ref={input} defaultValue={q} required />
        <kbd aria-hidden>/</kbd>
        <button type="button" className="icon-tool search-close" title={common.close}
          aria-label={common.close} onClick={close}><X size={19} /></button>
      </form>
    </div>
  )
}

export function SearchInput({ placeholder }: { placeholder: string }) {
  return <Suspense fallback={<div className="global-search" />}><SearchBox placeholder={placeholder} /></Suspense>
}
