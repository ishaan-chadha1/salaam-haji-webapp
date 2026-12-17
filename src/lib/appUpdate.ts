import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useRitual } from '../features/ritual/ritualStore'
import { load } from './storage'

/** The app opens from a copy on the device. A newer version downloads in the
 *  background and waits (public/sw-update.js): switching replaces the files in
 *  use, so it needs a reload. That happens straight away if the app was only
 *  just opened, otherwise on the next change of screen. Never during a ritual. */

const JUST_OPENED_MS = 15_000
const CHECK_EVERY_MS = 30 * 60_000
// Sign-in and password-reset links carry a one-time code that a reload would lose.
const openedByLink = location.hash.includes('access_token') || new URLSearchParams(location.search).has('code')

let waiting: ServiceWorker | null = null
let switching = false
let touched = false
// The saved session covers a ritual running in another tab.
const inRitual = () => useRitual.getState().session != null || load('ritual_session_v1', null) != null

function switchNow() {
  if (!waiting || switching || inRitual()) return
  switching = true
  waiting.postMessage({ type: 'SKIP_WAITING' })
}

export function startAppUpdates() {
  // A screen's file can be gone after another tab switched; a reload gets the new one.
  window.addEventListener('vite:preloadError', (e) => {
    if (inRitual() || !navigator.onLine) return
    const last = Number(sessionStorage.getItem('reloaded_at') ?? 0)
    if (Date.now() - last < 60_000) return
    sessionStorage.setItem('reloaded_at', String(Date.now()))
    e.preventDefault()
    location.reload()
  })

  const sw = navigator.serviceWorker
  if (!sw) return
  const touch = () => { touched = true }
  window.addEventListener('pointerdown', touch, { once: true, capture: true })
  window.addEventListener('keydown', touch, { once: true, capture: true })

  sw.addEventListener('message', (e) => {
    if (e.data?.type === 'WILL_YOU_SWITCH') e.ports[0]?.postMessage(true)
  })
  sw.startMessages()
  sw.addEventListener('controllerchange', () => { if (switching) location.reload() })

  sw.ready.then((reg) => {
    const found = () => {
      if (!reg.waiting) return
      waiting = reg.waiting
      if (!touched && !openedByLink && performance.now() < JUST_OPENED_MS) switchNow()
    }
    const watch = (w: ServiceWorker | null) => w?.addEventListener('statechange', () => { if (w.state === 'installed') found() })
    found()
    watch(reg.installing)
    reg.addEventListener('updatefound', () => watch(reg.installing))

    // An installed app can stay open for days: look again when it comes back to the front.
    let checked = Date.now()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - checked < CHECK_EVERY_MS) return
      checked = Date.now()
      reg.update().catch(() => {})
    })
  }).catch(() => {})
}

/** Switches to a waiting update when the user moves to another screen. */
export function useUpdateOnNavigate() {
  const { pathname } = useLocation()
  useEffect(switchNow, [pathname])
}
