import { describe, expect, it } from 'vitest'
import { formatSen, ringgitToSen, senToRinggit, sumSen } from './money'

describe('money', () => {
  it('converts ringgit to sen', () => {
    expect(ringgitToSen('35.00')).toBe(3500)
    expect(ringgitToSen('0.05')).toBe(5)
    expect(ringgitToSen(200)).toBe(20000)
  })

  it('rejects invalid ringgit amounts', () => {
    expect(() => ringgitToSen('35.001')).toThrow()
    expect(() => ringgitToSen('abc')).toThrow()
  })

  it('converts sen to ringgit', () => {
    expect(senToRinggit(3500)).toBe(35)
    expect(() => senToRinggit(35.5)).toThrow()
  })

  it('sums integer sen', () => {
    expect(sumSen([100, 250, 5])).toBe(355)
  })

  it('formats sen as Malaysian ringgit', () => {
    expect(formatSen(3500)).toBe('RM 35.00')
    expect(formatSen(-125)).toBe('-RM 1.25')
  })
})
