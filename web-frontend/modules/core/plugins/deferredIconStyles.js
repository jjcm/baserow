import { defineNuxtPlugin } from '#app'

// Loads the icon mask stylesheet after boot. The render-blocking bundle only
// carries the icon base rules, so the artwork itself never competes with
// first paint.
export default defineNuxtPlugin(() => {
  import('@baserow/modules/core/assets/scss/icons-deferred.scss')
})
