import { describe, it, expect } from 'vitest'
import sample from '../public/data/filings.json'
import { parseText } from '../src/domain/schema'
import { project, review } from '../src/domain/engine'
import { longHistory } from '../src/domain/presets'
import { change, paise, readDate, groupFY, readFY, money, pct } from '../src/domain/values'
const data = parseText(JSON.stringify(sample))
const r = review(data),
  filed = project(r, false),
  assumed = project(r, true)
const check = (...filings: unknown[]) => review({ company: 'Example', filings })
const account = sample.filings[1]
describe('Tarangini records', () => {
  it('reconciles the complete series', () => {
    expect(r.unique).toHaveLength(18)
    expect(
      filed.map((p) => [
        p.year,
        p.revenue == null ? null : p.revenue / 1e7,
        p.profit == null ? null : p.profit / 1e7,
      ]),
    ).toEqual([
      [2016, 18.4, -3.1],
      [2017, 96.4, 4.1],
      [2018, 214.7, 18.2],
      [2019, 198.3, -22.6],
      [2020, null, null],
      [2021, 412.9, 29.8],
      [2022, 638, 54],
      [2023, 8.91, 0.77],
      [2024, 1124.6, 102.3],
    ])
    expect(r.issues.filter((i) => i.status === 'Review').map((i) => i.code)).toEqual([
      'units',
      'gap',
      'loan',
    ])
    expect(r.raised).toBe(450000000)
    expect(r.returns.at(-1)?.shareholders).toBe(5)
  })
  it('retains two original rows for one normalized ID', () => {
    expect(r.issues.find((i) => i.code === 'duplicate')?.rows).toEqual([6, 7])
    expect(filed[2].account?.iso).toBe('2019-10-29')
    expect(data.filings).toEqual(sample.filings)
  })
  it('keeps reporting periods separate from dates and board events', () => {
    expect(filed[3].account?.iso).toBe('2021-01-12')
    expect(r.timeline.get(2020)?.map((f) => f.id)).toEqual(['S1130', 'S1131'])
    expect(filed[5].growth).toBeNull()
    expect(r.timeline.get(2019)?.map((f) => f.id)).toEqual(['S1190', 'S1102', 'S1129'])
    expect(r.issues.find((i) => i.code === 'loan')?.detail).toContain('204 days')
  })
  it('keeps the explicit revision even if input is reversed', () => {
    const reversed = review({ ...data, filings: [...sample.filings].reverse() })
    expect(reversed.series[5].account?.id).toEqual('S1171')
    expect(r.issues.find((i) => i.code === 'revision')?.rows).toEqual([12, 13])
  })
  it('changes only the suspected year and dependent rates', () => {
    expect(assumed.filter((p) => p.adjusted).map((p) => p.year)).toEqual([2023])
    expect(assumed[7].revenue).toEqual(8910000000)
    expect(assumed[7].profit).toEqual(770000000)
    expect(pct(assumed[7].growth)).toBe('+39.66%')
    expect(pct(assumed[8].growth)).toBe('+26.22%')
    expect(pct(filed[8].growth)).toBe('+12,521.77%')
    expect(project(r, false)).toEqual(filed)
  })
})
describe('safe handling of other files', () => {
  it('rejects empty, invalid or structurally incorrect input', () => {
    for (const s of [
      '',
      '[}',
      '',
      'null',
      '[]',
      '{"company":"x","filings":{}}',
      '{"company":"","filings":[]}',
    ])
      expect(() => parseText(s)).toThrow()
    expect(check().years).toHaveLength(0)
  })
  it('validates dates without UTC drift', () => {
    expect(groupFY(readDate('2024-03-31'))).toBe(2023)
    expect(groupFY(readDate('2024-04-01'))).toBe(2024)
    expect(readDate('29/02/2024')).toBe('2024-02-29')
    for (const d of ['2023-02-29', '04/05/2022', 'bad']) expect(() => readDate(d)).toThrow()
    expect(() => readFY('2019-21')).toThrow()
  })
  it('excludes wrong or incomplete filings without losing valid siblings', () => {
    const mixed = check(null, { ...account, unit: 'USD' }, { form: 'Unsupported' }, account)
    expect(mixed.issues.filter((i) => i.code === 'invalid')).toHaveLength(3)
    expect(mixed.series).toHaveLength(1)
  })
  it('withholds disputed amounts', () => {
    expect(check(account, { ...account, revenue: 0 }).unique).toHaveLength(0)
    expect(check(account, { ...account, id: 'alt' }).series[0].revenue).toBeNull()
  })
  it('refuses unsafe precision and unusable growth bases', () => {
    expect(paise(1.13)).toEqual(113)
    expect(paise(-0.00000001, 'crores')).toEqual(-10)
    expect(() => paise(0.001)).toThrow()
    expect(() => paise(1e10, 'crores')).toThrow()
    expect(money(11246000000, 'lakhs')).toBe('₹1,124.6 L')
    expect(change(-1, 4)).toBeNull()
    expect(change(1, 0)).toBeNull()
    expect(change(1, -1)).toBeNull()
  })
  it('handles a 600-filing company without inventing extra periods', () => {
    const history = review(parseText(longHistory()))
    expect(history.unique).toHaveLength(600)
    expect(history.series).toHaveLength(60)
    expect(history.years).toHaveLength(60)
  })
})
