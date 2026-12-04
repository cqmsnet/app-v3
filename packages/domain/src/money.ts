/**
 * Money is always represented as integer sen.
 * RM35.00 -> 3500
 */
export type Sen = number

const RINGGIT_PATTERN = /^\d+(\.\d{1,2})?$/

export function ringgitToSen(value: string | number): Sen {
  const text = String(value).trim()

  if (!RINGGIT_PATTERN.test(text)) {
    throw new Error('Invalid ringgit amount')
  }

  const [whole = '0', fraction = ''] = text.split('.')
  const normalisedFraction = `${fraction}00`.slice(0, 2)

  return Number(whole) * 100 + Number(normalisedFraction)
}

export function senToRinggit(value: Sen): number {
  if (!Number.isInteger(value)) {
    throw new Error('Sen must be an integer')
  }

  return value / 100
}

export function sumSen(values: readonly Sen[]): Sen {
  return values.reduce((total, value) => total + value, 0)
}

export function formatSen(value: Sen): string {
  if (!Number.isInteger(value)) {
    throw new Error('Sen must be an integer')
  }

  const sign = value < 0 ? '-' : ''
  const absolute = Math.abs(value)
  const ringgit = Math.floor(absolute / 100)
  const sen = String(absolute % 100).padStart(2, '0')

  return `${sign}RM ${ringgit.toLocaleString('en-MY')}.${sen}`
}
