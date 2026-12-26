self.addEventListener('push', (event) => {
  let notice = { title: 'BANPAN Store Go', body: 'Hey yeni bir bildirimin var. Merak etmiyormusun?', url: '/' }
  try {
    if (event.data) notice = { ...notice, ...event.data.json() }
  } catch {}
  event.waitUntil(self.registration.showNotification(notice.title, {
    body: notice.body,
    icon: '/icon-light-32x32.png',
    badge: '/icon-light-32x32.png',
    data: { url: typeof notice.url === 'string' && notice.url.startsWith('/') ? notice.url : '/' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => new URL(client.url).origin === self.location.origin)
    if (existing) return existing.focus().then(() => existing.navigate(target))
    return self.clients.openWindow(target)
  }))
})
