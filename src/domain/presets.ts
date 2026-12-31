// A deterministic, fictitious stress case with 60 years and 600 filings.
export function longHistory() {
  const filings: unknown[] = []
  for (let i = 0; i < 60; i++) {
    const y = 1965 + i,
      financial_year = y + '-' + String(y + 1).slice(-2)
    const revenue = +(25 * 1.07 ** i).toFixed(2)
    for (let j = 0; j < 8; j++) {
      const common = {
        id: 'DEMO-' + (filings.length + 1),
        filed: y + '-' + String(j + 4).padStart(2, '0') + '-11',
        financial_year: null,
      }
      if (!i && !j)
        filings.push({
          ...common,
          form: 'Incorporation',
          capital_inr: 100000,
          directors: ['Asha Kumar', 'Kiran Das'],
        })
      else
        filings.push({
          ...common,
          form: j % 2 ? 'Share allotment' : 'Loan registered',
          ...(j % 2
            ? { shares: 100, raised_inr: 10000 + i * 100 }
            : { amount_inr: 200000 + i * 1000, lender: 'Example Bank' }),
        })
    }
    filings.push({
      id: 'DEMO-' + (filings.length + 1),
      filed: y + 1 + '-10-20',
      financial_year,
      form: 'Accounts',
      unit: 'lakhs',
      revenue,
      profit: +(revenue * (i % 11 === 0 ? -0.045 : 0.085)).toFixed(2),
    })
    filings.push({
      id: 'DEMO-' + (filings.length + 1),
      filed: y + 1 + '-11-21',
      financial_year,
      form: 'Annual return',
      shareholders: 2 + i,
    })
  }
  return JSON.stringify({
    company: 'Sahyadri Manufacturing Private Limited',
    note: 'Synthetic stress test. All figures are fictional.',
    filings,
  })
}
