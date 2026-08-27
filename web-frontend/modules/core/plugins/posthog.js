import { nextTick } from 'vue'
import { useNuxtApp, useRouter, useRuntimeConfig } from '#imports'

export default defineNuxtPlugin(() => {
  const router = useRouter()
  const runtimeConfig = useRuntimeConfig()
  const nuxtApp = useNuxtApp()

  const projectApiKey = runtimeConfig.public.posthogProjectApiKey
  const host = runtimeConfig.public.posthogHost

  if (!import.meta.client || (!projectApiKey && !host)) {
    return
  }

  // The analytics SDK is not needed for anything the user sees, so it is
  // imported dynamically instead of being bundled into the entry chunk that
  // competes with first paint. Events raised before it resolves are handled
  // once the import settles because the router hook is only registered then.
  import('posthog-js').then(({ default: posthog }) => {
    posthog.init(projectApiKey, {
      api_host: host,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      autocapture: {
        css_selector_allowlist: ['[ph-autocapture]'],
      },
    })

    nuxtApp.provide('posthog', posthog)

    // Capture the landing page view that happened before the SDK loaded.
    const capturePageView = (to) => {
      nextTick(() => {
        const isAuthenticated = nuxtApp.$store.getters['auth/isAuthenticated']
        const userId = nuxtApp.$store.getters['auth/getUserId']
        const userEmail = nuxtApp.$store.getters['auth/getUsername']

        if (
          isAuthenticated &&
          userId &&
          userId.toString() !== posthog.get_distinct_id()
        ) {
          posthog.identify(userId, { user_email: userEmail })
        }

        const preventTracking = !!to.meta.preventPageViewTracking
        if (preventTracking) {
          return
        }

        posthog.capture('$pageview', {
          $current_url: `${window.location.origin}${to.fullPath}`,
        })
      })
    }

    capturePageView(router.currentRoute.value)
    router.afterEach((to) => capturePageView(to))
  })
})
