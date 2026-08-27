/**
 * Serve server-rendered HTML documents with a short, private freshness window
 * so repeat visits within it can reuse the cached document instead of paying
 * the server-render round trip again, while still picking up new deployments
 * quickly. `private` keeps per-user server-rendered pages out of shared
 * caches.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', (response) => {
    if (!response.headers['cache-control']) {
      response.headers['cache-control'] = 'private, max-age=60'
    }
  })
})
