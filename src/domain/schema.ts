import { z } from 'zod'
import { paise, readFY, readDate, groupFY, unitPower } from './values'
export const limit = 5 * 1024 * 1024
const str = z.string().trim().min(1).max(500)
const count = z.number().int().nonnegative()
const positive = z.number().nonnegative()
const base = { id: str, filed: str, financial_year: z.string().nullish(), note: z.string().optional() }
const loan = { lender: str, amount_inr: positive }
const formSchema = z.discriminatedUnion('form', [
  z.object({
    ...base,
    form: z.literal('Accounts'),
    unit: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.enum(['lakhs', 'rupees', 'crores'])),
    revenue: z.number(),
    profit: z.number(),
  }),
  z.object({ ...base, form: z.literal('Annual return'), shareholders: count }),
  z.object({
    ...base,
    form: z.literal('Incorporation'),
    directors: z.array(str),
    capital_inr: positive,
  }),
  z.object({
    ...base,
    form: z.literal('Share allotment'),
    shares: count.positive(),
    raised_inr: positive,
  }),
  z.object({ ...base, form: z.literal('Director joined'), name: str }),
  z.object({ ...base, form: z.literal('Director left'), name: str }),
  z.object({ ...base, form: z.literal('Loan registered'), ...loan }),
  z.object({ ...base, form: z.literal('Loan repaid'), ...loan }),
])
export const datasetSchema = z.object({
  company: str,
  note: z.string().optional(),
  filings: z.array(z.unknown()).max(20000),
})
export type Dataset = z.infer<typeof datasetSchema>
export type Filing = z.infer<typeof formSchema> & { index: number; iso: string; year: number }
export type Account = Extract<Filing, { form: 'Accounts' }>
export type EventFiling = Exclude<Filing, { form: 'Accounts' | 'Annual return' }>
export function parseText(input: string): Dataset {
  if (!input.trim()) throw Error('No input. Paste a JSON object or choose a file.')
  if (new Blob([input]).size > limit) throw Error('File too large. Choose up to 5 MB.')
  let obj: unknown
  try {
    obj = JSON.parse(input.replace(/^\uFEFF/, ''))
  } catch (e) {
    const hint = String(e).match(/(line \d+ column \d+|position \d+)/i)?.[0]
    throw Error('Invalid JSON' + (hint ? ' at ' + hint : '') + '. Check quotes, commas and brackets.')
  }
  const result = datasetSchema.safeParse(obj)
  if (!result.success)
    throw Error(
      'Expected an object with a company name and a filings array (up to 20,000 records). Check ' +
        (result.error.issues[0].path.join('.') || 'the root object') +
        '.',
    )
  return result.data
}
export function parseFiling(raw: unknown, index: number): Filing {
  const result = formSchema.safeParse(raw)
  if (!result.success)
    throw Error(
      result.error.issues
        .map((i) => {
          const k = i.path.join('.')
          return k === 'form'
            ? 'Unknown or missing filing form.'
            : k === 'unit'
              ? 'Expected unit ' + Object.keys(unitPower).join(', ') + '.'
              : (k || 'Record') + ' — ' + i.message
        })
        .join(' '),
    )
  const row = result.data
  const iso = readDate(row.filed)
  const periodic = row.form === 'Accounts' || row.form === 'Annual return'
  const year = periodic || row.financial_year != null ? readFY(row.financial_year) : groupFY(iso)
  switch (row.form) {
    case 'Accounts':
      paise(row.revenue, row.unit)
      paise(row.profit, row.unit)
      break
    case 'Incorporation':
      paise(row.capital_inr)
      break
    case 'Share allotment':
      paise(row.raised_inr)
      break
    case 'Loan registered':
    case 'Loan repaid':
      paise(row.amount_inr)
      break
  }
  return { ...row, index, iso, year }
}
