import { supabase } from '../../lib/supabase'
import { HAJJ_BOT_URL } from './hajjBot'

/** Past chats with the Mutawwif. The bot keeps them, so the website, this app
 *  and the phone app all show the same list. */
export type PastChat = { id: string; name: string; at: string }
export type PastMessage = { id: string; role: 'user' | 'assistant'; content: string }

async function call(path: string, method: 'GET' | 'DELETE' = 'GET') {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token
  if (!token) throw new Error('Please sign in to see your chats.')
  const res = await fetch(`${HAJJ_BOT_URL}/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new Error('Could not load your chats. Please try again.')
  return res.json()
}

export async function listChats(): Promise<PastChat[]> {
  const body = (await call('conversations')) as { conversations: { id: string; name: string; message_count: number; last_message_at: string | null; updated_at: string }[] }
  return body.conversations.filter((c) => c.message_count > 0).map((c) => ({ id: c.id, name: c.name, at: c.last_message_at ?? c.updated_at }))
}

export async function loadChat(id: string): Promise<PastMessage[]> {
  const body = (await call(`messages/${id}?limit=200`)) as { messages: { id: string; role: 'user' | 'ai'; content: string }[] }
  return body.messages.map((m) => ({ id: m.id, role: m.role === 'ai' ? 'assistant' : 'user', content: m.content }))
}

export async function deleteChat(id: string): Promise<void> {
  await call(`conversations/${id}`, 'DELETE')
}

/** "Today", "Yesterday", "Previous 7 days", "Older", newest first. */
export function groupByDay(chats: PastChat[], now = new Date()): { label: string; chats: PastChat[] }[] {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const day = 86_400_000
  const label = (at: number) => (at >= midnight ? 'Today' : at >= midnight - day ? 'Yesterday' : at >= midnight - 7 * day ? 'Previous 7 days' : 'Older')
  const groups: { label: string; chats: PastChat[] }[] = []
  for (const c of [...chats].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))) {
    const l = label(Date.parse(c.at))
    const last = groups[groups.length - 1]
    if (last?.label === l) last.chats.push(c)
    else groups.push({ label: l, chats: [c] })
  }
  return groups
}
