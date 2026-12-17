// Loaded by the service worker. A new version replaces the files the open app
// is using, so it waits for the app to say when (src/lib/appUpdate.ts). Pages
// from before that code existed do not answer: then it takes over at once.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const answers = pages.map(
        (page) =>
          new Promise((resolve) => {
            const { port1, port2 } = new MessageChannel()
            port1.onmessage = () => resolve(true)
            setTimeout(() => resolve(false), 1500)
            page.postMessage({ type: 'WILL_YOU_SWITCH' }, [port2])
          }),
      )
      if (!(await Promise.all(answers)).includes(true)) self.skipWaiting()
    })(),
  )
})
