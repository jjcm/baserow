const PRELOAD_HINT_REGEXP =
  /<link\b[^>]*\brel="(?:modulepreload|prefetch)"[^>]*>/g

/**
 * Do not emit preload/prefetch hints for the entire static import graph. The
 * renderer links every chunk the entry transitively imports, which makes the
 * browser fetch the whole application graph while the first paint is still
 * waiting on the document and its stylesheets. The entry module is loaded by
 * its own script tag and imports resolve on demand, so these hints only
 * compete with the critical path.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:html', (html) => {
    html.head = html.head.map((fragment) =>
      fragment.replace(PRELOAD_HINT_REGEXP, '')
    )
  })
})
