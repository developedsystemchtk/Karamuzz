// แคชเฉพาะไฟล์ของแอปเอง ไม่แตะ /api, Supabase หรือ YouTube
const V = 'karamuzz-v2'
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(['/', '/icon-192.png'])).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url)
  if (r.headers.has('range')) return // วิดีโอขอเป็นช่วง (Safari) ปล่อยให้เบราว์เซอร์โหลดเอง
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return
  if (r.mode === 'navigate') { // เปิดหน้าใหม่: ลองเน็ตก่อน ถ้าไม่ได้ใช้เปลือกแอปที่แคชไว้
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put('/', cp)); return res }).catch(() => caches.match('/')))
    return
  }
  e.respondWith(caches.match(r).then(hit => {
    const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)) } return res }).catch(() => hit)
    return hit || net
  }))
})
