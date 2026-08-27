import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

/**
 * Compress server-rendered HTML responses at runtime. The static assets get
 * precompressed siblings at build time, but the HTML document is rendered per
 * request and would otherwise leave the server uncompressed, keeping tens of
 * kilobytes on the critical path of every navigation.
 *
 * Brotli quality 5 is used instead of the default (11) because the document
 * is compressed on every request: it compresses this payload within a couple
 * of milliseconds while staying close to the maximum-quality output size.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', (response, { event }) => {
    if (typeof response.body !== 'string' || response.body.length < 1024) {
      return
    }
    const acceptEncoding = String(
      event.node.req.headers['accept-encoding'] || ''
    )
    const body = Buffer.from(response.body)
    if (/\bbr\b/.test(acceptEncoding)) {
      response.body = brotliCompressSync(body, {
        params: {
          [constants.BROTLI_PARAM_QUALITY]: 5,
          [constants.BROTLI_PARAM_SIZE_HINT]: body.length,
        },
      })
      response.headers['content-encoding'] = 'br'
    } else if (/\bgzip\b/.test(acceptEncoding)) {
      response.body = gzipSync(body, { level: 6 })
      response.headers['content-encoding'] = 'gzip'
    } else {
      return
    }
    response.headers.vary = 'Accept-Encoding'
    delete response.headers['content-length']
  })
})
