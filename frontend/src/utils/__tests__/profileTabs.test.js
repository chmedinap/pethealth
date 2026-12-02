import { describe, it, expect } from 'vitest'
import { profileTab } from '../profileTabs'

describe('profileTab', () => {
  it('keeps a known tab', () => {
    expect(profileTab('vaccines')).toBe('vaccines')
    expect(profileTab('observations')).toBe('observations')
  })
  it('falls back to checkups for missing or unknown values', () => {
    expect(profileTab(null)).toBe('checkups')
    expect(profileTab('admin')).toBe('checkups')
    expect(profileTab('constructor')).toBe('checkups')
  })
})
