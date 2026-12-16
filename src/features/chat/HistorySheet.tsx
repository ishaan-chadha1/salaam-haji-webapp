import clsx from 'clsx'
import { MessageSquare, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '../../components/ui'
import { deleteChat, groupByDay, listChats, loadChat, type PastChat, type PastMessage } from './chatHistory'

export function HistorySheet({ activeId, onClose, onOpen, onDeleted }: {
  activeId: string | null
  onClose: () => void
  onOpen: (id: string, messages: PastMessage[]) => void
  onDeleted: (id: string) => void
}) {
  const [chats, setChats] = useState<PastChat[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const refresh = useCallback(() => {
    setError(null)
    listChats().then(setChats).catch((e: Error) => setError(e.message))
  }, [])
  useEffect(() => {
    refresh()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [refresh, onClose])

  async function open(id: string) {
    setBusyId(id)
    setError(null)
    try {
      onOpen(id, await loadChat(id))
    } catch {
      setError('Could not open that chat. Please try again.')
      setBusyId(null)
    }
  }

  async function remove(id: string) {
    setBusyId(id)
    setError(null)
    try {
      await deleteChat(id)
      setChats((c) => c?.filter((x) => x.id !== id) ?? null)
      onDeleted(id)
    } catch {
      setError('Could not delete that chat. Please try again.')
    }
    setConfirmId(null)
    setBusyId(null)
  }

  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-labelledby="chat-history-title" onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80dvh] w-full max-w-md flex-col rounded-t-3xl border border-line bg-surface text-ink shadow-2xl sm:rounded-3xl">
        <header className="flex items-center justify-between border-b border-line py-3 pr-3 pl-5">
          <h2 id="chat-history-title" className="text-lg font-bold">Your chats</h2>
          <button autoFocus aria-label="Close" onClick={onClose} className="grid size-11 place-items-center rounded-full hover:bg-surface-2"><X className="size-5" /></button>
        </header>
        <div className="min-h-40 flex-1 overflow-y-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {error && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
              <span>{error}</span>
              {!chats && <Button variant="secondary" onClick={refresh}>Retry</Button>}
            </div>
          )}
          {!chats && !error && <div className="space-y-3 p-2" aria-label="Loading">{[75, 55, 65, 45].map((w) => <div key={w} className="h-5 animate-pulse rounded bg-surface-2" style={{ width: `${w}%` }} />)}</div>}
          {chats?.length === 0 && (
            <div className="grid place-items-center gap-2 py-10 text-center text-muted">
              <MessageSquare className="size-8" />
              <p>No chats yet. Ask your first question and it will be saved here.</p>
            </div>
          )}
          {chats && groupByDay(chats).map((g) => (
            <div key={g.label} className="mb-3">
              <h3 className="px-3 pt-1 pb-1.5 text-xs font-semibold text-muted">{g.label}</h3>
              <ul>
                {g.chats.map((c) => (
                  <li key={c.id} className={clsx('flex items-center rounded-xl', c.id === activeId ? 'bg-primary/15' : 'hover:bg-surface-2', busyId === c.id && 'opacity-50')}>
                    {confirmId === c.id ? (
                      <div className="flex min-h-12 w-full items-center gap-2 py-1 pr-2 pl-3 text-sm">
                        <span className="flex-1">Delete this chat?</span>
                        <button disabled={!!busyId} onClick={() => setConfirmId(null)} className="h-10 rounded-full px-3 font-semibold hover:bg-surface-2">Keep</button>
                        <button disabled={!!busyId} onClick={() => remove(c.id)} className="h-10 rounded-full bg-danger px-4 font-semibold text-white">Delete</button>
                      </div>
                    ) : (
                      <>
                        <button dir="auto" disabled={!!busyId} onClick={() => open(c.id)} aria-current={c.id === activeId || undefined} className="min-h-12 min-w-0 flex-1 truncate px-3 text-left">{c.name}</button>
                        <button disabled={!!busyId} aria-label={`Delete chat: ${c.name}`} onClick={() => setConfirmId(c.id)} className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-danger"><Trash2 className="size-4" /></button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
