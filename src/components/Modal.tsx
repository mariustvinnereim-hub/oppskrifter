import { useEffect, useRef, type ReactNode } from 'react'

export default function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="modal" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="modal-body stack">
        <div className="row between">
          <h2>{title}</h2>
          <button type="button" className="icon" aria-label="×" onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
