export const unitPower = { rupees: 2, lakhs: 7, crores: 9 } as const
export type Unit = keyof typeof unitPower
export type Display = Exclude<Unit, 'rupees'>
export const scale = (unit: Unit) => 10 ** unitPower[unit]

// Convert the decimal digits, avoiding binary multiplication and rounding in totals.
export function paise(n: number, unit: Unit = 'rupees'): number {
  const [mantissa, exp = '0'] = Math.abs(n).toString().split('e')
  const [whole, frac = ''] = mantissa.split('.')
  const power = Number(exp) + unitPower[unit] - frac.length
  if (power < 0 || power > 16)
    throw Error('Amount exceeds supported range or contains a fraction of a paisa.')
  const value = Number(whole + frac + '0'.repeat(power)) * Math.sign(n)
  if (!Number.isSafeInteger(value)) throw Error('Amount exceeds the safe range for paise.')
  return value
}
export function total(numbers: number[]) {
  if (!numbers.length) return null
  const result = numbers.reduce((a, b) => a + BigInt(b), 0n)
  return Number.isSafeInteger(Number(result)) ? Number(result) : null
}
export const fmt = (value: number, digits = 2, min = 0) =>
  value.toLocaleString('en-IN', { minimumFractionDigits: min, maximumFractionDigits: digits })
export function money(amount: number | null | undefined, display: Unit = 'rupees', fixed = false) {
  if (amount == null) return '—'
  const n = amount / scale(display)
  const precision = n !== 0 && Math.abs(n) < 0.01 ? unitPower[display] : 2
  return (
    (n < 0 ? '−' : '') +
    '₹' +
    fmt(Math.abs(n), precision, fixed ? 2 : 0) +
    { rupees: '', lakhs: ' L', crores: ' Cr' }[display]
  )
}
export const compact = (n: number) =>
  money(
    n,
    Math.abs(n) >= scale('crores') ? 'crores' : Math.abs(n) >= scale('lakhs') ? 'lakhs' : 'rupees',
  )
export const fy = (year: number) => year + '–' + String(year + 1).slice(-2)
export function readFY(input: unknown) {
  const match = typeof input === 'string' && input.trim().match(/^(\d{4})[-–](\d{2})$/)
  if (!match || +match[1] < 1000 || +match[1] > 9998 || (+match[1] + 1) % 100 !== +match[2])
    throw Error('Expected a financial year such as 2023-24.')
  return +match[1]
}
export function readDate(input: string) {
  const other = input.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (other && +other[1] <= 12 && +other[1] !== +other[2])
    throw Error('Ambiguous filing date. Use YYYY-MM-DD.')
  const iso = other ? other[3] + '-' + other[2] + '-' + other[1] : input
  const date = new Date(iso + 'T00:00:00Z')
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(iso) ||
    !Number.isFinite(date.valueOf()) ||
    date.toISOString().slice(0, 10) !== iso ||
    +iso.slice(0, 4) < 1001 ||
    +iso.slice(0, 4) > 9998
  )
    throw Error('Invalid filing date. Use YYYY-MM-DD.')
  return iso
}
export const groupFY = (iso: string) => Number(iso.slice(0, 4)) - (Number(iso.slice(5, 7)) < 4 ? 1 : 0)
const dates = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
export const dateLabel = (date: string) => dates.format(new Date(date + 'T00:00:00Z'))
export function change(value: number | null, previous: number | null) {
  if (value == null || previous == null || previous <= 0 || value < 0) return null
  return ((value - previous) / previous) * 100
}
export const pct = (n: number | null) => (n === null ? '—' : (n > 0 ? '+' : '') + fmt(n, 2, 2) + '%')
