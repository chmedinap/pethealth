import { describe, it, expect } from 'vitest'
import { niceTicks, widenRange } from '../chart'

describe('niceTicks', () => {
  it('entre 4 y 6 marcas que cubren el rango', () => {
    for (const [min, max] of [[0, 108.6], [26.2, 29.6], [0.4, 1.2], [5, 5.1], [-3, 12]]) {
      const t = niceTicks(min, max)
      expect(t.length).toBeGreaterThanOrEqual(4)
      expect(t.length).toBeLessThanOrEqual(6)
      expect(t[0]).toBeLessThanOrEqual(min)
      expect(t.at(-1)).toBeGreaterThanOrEqual(max)
    }
  })
  it('no inventa negativos para datos positivos', () => {
    expect(niceTicks(0, 108.6)[0]).toBe(0)
  })
})

describe('widenRange', () => {
  it('widens a narrow range around its middle to the minimum span', () => {
    // Milo: 26.8–29.1 kg with a 20 % minimum → about 25.0–30.9, so a 2 kg change is no longer a cliff
    const [lo, hi] = widenRange(26.8, 29.1, 0.2)
    expect(hi - lo).toBeCloseTo(29.1 * 0.2)
    expect((lo + hi) / 2).toBeCloseTo((26.8 + 29.1) / 2)
  })
  it('leaves a range that is already wide enough', () => {
    expect(widenRange(4.2, 9.3, 0.2)).toEqual([4.2, 9.3])
  })
  it('never goes below zero when the data is not negative', () => {
    expect(widenRange(0.1, 0.2, 2)[0]).toBe(0)
  })
  it('keeps negative data negative', () => {
    expect(widenRange(-2, -1, 2)).toEqual([-2.5, -0.5])
  })
})
