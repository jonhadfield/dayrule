/**
 * Navigation URL patterns for the service worker (src-sw/sw.ts).
 * Keep help/legal off the SPA index.html fallback so /help stays public.
 */
export const helpNavigation = /^\/help(?:\/|$)/
export const privacyNavigation = /^\/privacy(?:\/|$)/
export const termsNavigation = /^\/terms(?:\/|$)/

export function isPublicPageNavigation(pathname: string): boolean {
  return (
    helpNavigation.test(pathname) ||
    privacyNavigation.test(pathname) ||
    termsNavigation.test(pathname)
  )
}
