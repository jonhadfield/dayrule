import { describe, expect, it } from 'vitest'
import {
  helpNavigation,
  isPublicPageNavigation,
  privacyNavigation,
  termsNavigation,
} from './sw-navigation'

describe('sw public page navigation', () => {
  it('matches help index and topics', () => {
    expect(helpNavigation.test('/help')).toBe(true)
    expect(helpNavigation.test('/help/')).toBe(true)
    expect(helpNavigation.test('/help/data')).toBe(true)
    expect(helpNavigation.test('/helpfulness')).toBe(false)
    expect(helpNavigation.test('/today')).toBe(false)
  })

  it('matches privacy and terms only as whole paths', () => {
    expect(privacyNavigation.test('/privacy')).toBe(true)
    expect(privacyNavigation.test('/privacy/')).toBe(true)
    expect(privacyNavigation.test('/privacy-policy')).toBe(false)
    expect(termsNavigation.test('/terms')).toBe(true)
    expect(termsNavigation.test('/today')).toBe(false)
  })

  it('flags public pages for the SPA denylist', () => {
    expect(isPublicPageNavigation('/help/data')).toBe(true)
    expect(isPublicPageNavigation('/privacy')).toBe(true)
    expect(isPublicPageNavigation('/terms')).toBe(true)
    expect(isPublicPageNavigation('/inbox')).toBe(false)
    expect(isPublicPageNavigation('/api/health')).toBe(false)
  })
})
