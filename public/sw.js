/* PWA 설치 가능 조건을 위한 최소 서비스 워커. 페이지 요청은 네트워크로 그대로 넘긴다. */
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request))
})
