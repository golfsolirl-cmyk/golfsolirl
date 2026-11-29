/**
 * Preload responsive homepage hero images. Kept as an external file so
 * Content-Security-Policy script-src 'self' allows it (inline scripts are blocked).
 */
;(function () {
  var path = location.pathname.replace(/\/+$/, '') || '/'
  if (path !== '/') return
  ;[
    ['/images/816cf7dc-e8c0-46fe-bce3-6d0c1f7005b2-mobile.webp', '(max-width: 639px)'],
    ['/images/816cf7dc-e8c0-46fe-bce3-6d0c1f7005b2-tablet.webp', '(min-width: 640px) and (max-width: 1023px)'],
    ['/images/816cf7dc-e8c0-46fe-bce3-6d0c1f7005b2-desktop.webp', '(min-width: 1024px)']
  ].forEach(function (pair) {
    var link = document.createElement('link')
    link.rel = 'preload'
    link.as = 'image'
    link.fetchPriority = 'high'
    link.type = 'image/webp'
    link.href = pair[0]
    link.media = pair[1]
    document.head.appendChild(link)
  })
})()
