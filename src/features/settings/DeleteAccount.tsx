import { useState } from 'react'
import { Button, Field, Notice, Sheet } from '../../components/ui'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../store/auth'
import { useFamily } from '../family/familyStore'

/** Deletes the signed-in account and everything in it (docs/delete_account.sql
 *  in the phone app's repository). */
export function DeleteAccount() {
  const { user, signOut } = useAuth()
  const family = useFamily((s) => s.family)
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!supabase || !user || user.isPreview) return null

  async function remove() {
    setBusy(true)
    setError(null)
    const { error } = await supabase!.rpc('delete_my_account', { p_confirm: 'DELETE' })
    if (error) {
      setBusy(false)
      setError(error.code
        ? 'Your account could not be deleted, and nothing was changed. Please try again, or write to info@salaamhaji.com.'
        : 'We could not confirm the deletion. Check your internet and try again.')
      return
    }
    await signOut().catch(() => {})
    localStorage.clear()
    window.location.replace('/')
  }

  return (
    <>
      <Button variant="ghost" className="w-full text-danger" onClick={() => { setTyped(''); setError(null); setOpen(true) }}>Delete account</Button>
      <Sheet open={open} onClose={() => !busy && setOpen(false)} title="Delete account">
        <div className="space-y-4 text-ink">
          <p>This permanently deletes <b>{user.email}</b> and:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Your name, email and profile</li>
            <li>Your trip, and your chats with the Mutawwif</li>
            <li>Your family membership, messages, locations and saved places</li>
            <li>Your ritual progress, bookmarks and preferences</li>
            <li>Your food and transport orders</li>
          </ul>
          {family?.headId === user.id && (
            <Notice tone="warn"><b>You are the head of {family.name}.</b> The whole family group will be deleted for everyone in it, including its messages and shared locations.</Notice>
          )}
          <Notice tone="warn"><b>This cannot be undone.</b> The same account is used in the Salaam Haji phone app and Hajj GPT, so you will lose access there too.</Notice>
          <Field label="Type DELETE to confirm" autoComplete="off" autoCapitalize="characters" value={typed} disabled={busy} onChange={(e) => setTyped(e.target.value)} />
          {error && <div role="alert"><Notice tone="error">{error}</Notice></div>}
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" disabled={busy} onClick={() => setOpen(false)}>Keep my account</Button>
            <Button variant="danger" className="flex-1" loading={busy} disabled={typed.trim().toUpperCase() !== 'DELETE'} onClick={remove}>Delete</Button>
          </div>
        </div>
      </Sheet>
    </>
  )
}
