/* beforeinstallprompt는 React가 붙기 전에 올 수 있어, 페이지 로드 직후 붙잡아 둔다. */
(function () {
  if (window.__wimmInstallCapture) return
  window.__wimmInstallCapture = true
  window.__wimmInstall = window.__wimmInstall || { event: null }
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault()
    window.__wimmInstall.event = event
    window.dispatchEvent(new Event('wimm:installable'))
  })
  window.addEventListener('appinstalled', function () {
    window.__wimmInstall.event = null
    window.dispatchEvent(new Event('wimm:installable'))
  })
})()
