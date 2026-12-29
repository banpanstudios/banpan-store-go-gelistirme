'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

type ConfirmOptions = { title?: string; message: string; confirmLabel?: string; cancelLabel?: string }
type Pending = ConfirmOptions & { resolve: (value: boolean) => void }

/**
 * In-page replacement for window.confirm. Browsers silently block native dialogs inside
 * embedded previews, which made sign-in, sign-up and sign-out do nothing.
 */
export function useConfirm(): [(options: ConfirmOptions | string) => Promise<boolean>, ReactNode] {
  const [pending, setPending] = useState<Pending | null>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  const confirm = useCallback((options: ConfirmOptions | string) => new Promise<boolean>((resolve) => {
    setPending({ ...(typeof options === 'string' ? { message: options } : options), resolve })
  }), [])

  const close = useCallback((value: boolean) => {
    setPending((current) => {
      current?.resolve(value)
      return null
    })
  }, [])

  useEffect(() => {
    if (!pending) return
    confirmRef.current?.focus()
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') close(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [pending, close])

  const dialog = pending ? (
    <div className="confirm-backdrop" onClick={() => close(false)}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message" className="confirm-card" onClick={(event) => event.stopPropagation()}>
        <h2 id="confirm-title">{pending.title ?? 'Onaylıyor musunuz?'}</h2>
        <p id="confirm-message">{pending.message}</p>
        <div className="confirm-actions">
          <button type="button" className="confirm-cancel" onClick={() => close(false)}>{pending.cancelLabel ?? 'Vazgeç'}</button>
          <button type="button" ref={confirmRef} className="confirm-ok" onClick={() => close(true)}>{pending.confirmLabel ?? 'Devam et'}</button>
        </div>
      </section>
    </div>
  ) : null

  return [confirm, dialog]
}
