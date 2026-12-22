import type { ReactNode } from 'react'

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-panel">
        <span className="brand-mark" aria-hidden />
        {children}
      </div>
    </main>
  )
}
