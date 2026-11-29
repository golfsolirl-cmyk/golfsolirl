/**
 * Disable iOS Safari page pinch / gesture zoom. Leaflet map containers set
 * touch-action: none when activated so map pinch/scroll zoom still works.
 */
;(function () {
  document.addEventListener(
    'gesturestart',
    function (event) {
      event.preventDefault()
    },
    { passive: false }
  )
  document.addEventListener(
    'gesturechange',
    function (event) {
      event.preventDefault()
    },
    { passive: false }
  )
  document.addEventListener(
    'gestureend',
    function (event) {
      event.preventDefault()
    },
    { passive: false }
  )
})()
