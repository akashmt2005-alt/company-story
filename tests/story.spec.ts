import { test, expect } from '@playwright/test'
import sample from '../public/data/filings.json' with { type: 'json' }
for (const width of [375, 768, 1024, 1440]) {
  test('read the full story at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    await expect(page.locator('h1')).toHaveText(sample.company)
    await expect(page.locator('.recharts-surface').first()).toBeVisible()
    await expect(page.locator('.metric-num')).toHaveText(['₹11.25 Cr', '₹1.02 Cr', '9.10%', '₹0.45 Cr'])
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
    await page.getByRole('button', { name: '₹ Lakhs' }).click()
    await page.getByRole('button', { name: 'Table view' }).click()
    const row = page.locator('tbody tr').nth(7)
    await expect(row).toContainText('₹8.91 L')
    await expect(row).toContainText('₹0.77 L')
    await page.getByRole('switch').click()
    await expect(row).toContainText('₹891.00 L')
    await expect(row).toContainText('₹77.00 L')
    await expect(page.locator('tbody tr').last()).toContainText('+26.22%')
    await expect(page.locator('tbody tr').nth(4)).toContainText('Missing')
    await page.locator('.flagItem').last().click()
    await expect(page.locator('dialog')).toContainText('204 days')
    await page.keyboard.press('Escape')
    await page.getByRole('link', { name: 'Data quality' }).click()
    await page.getByRole('searchbox').fill('S1081')
    await page.getByRole('button', { name: /Duplicate filing/ }).click()
    await expect(page.locator('pre')).toHaveCount(2)
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  })
}
test('invalid input, no filings, stress test, reset and upload', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  const load = page.getByRole('button', { name: 'Load data', exact: true }).first()
  await load.click()
  for (const name of ['Empty input', 'Malformed JSON', 'Wrong structure']) {
    await page.getByRole('button', { name }).click()
    await expect(page.getByRole('alert')).toContainText('unchanged')
    await expect(page.locator('h1')).toHaveText(sample.company)
  }
  await page.getByRole('button', { name: 'No filings' }).click()
  await expect(page.getByText('No filings to display')).toBeVisible()
  await load.click()
  await page.getByRole('button', { name: '600 filings' }).click()
  await expect(page.locator('.meta')).toContainText('600 filings')
  await expect(page.locator('.year')).toHaveCount(10)
  await page.getByRole('button', { name: 'Earlier years' }).click()
  await page.getByRole('button', { name: 'Show more years', exact: false }).click()
  await expect(page.locator('.year')).toHaveCount(20)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375)
  await load.click()
  await page.getByRole('button', { name: 'Restore sample' }).click()
  await expect(page.locator('h1')).toHaveText(sample.company)
  await load.click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'input.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ company: 'X'.repeat(200), filings: [null, sample.filings[0]] }),
    ),
  })
  await expect(page.locator('h1')).toHaveText('X'.repeat(200))
  await expect(page.locator('.flagItem')).toContainText('Invalid filing')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375)
  expect(errors).toEqual([])
})
test('inspect the chart and paste a custom file without sending it', async ({ page }) => {
  await page.goto('/')
  await page.locator('.revenue .recharts-bar-rectangle').last().hover()
  await expect(page.locator('.tooltip')).toContainText('S1266')
  await page.locator('.revenue .recharts-bar-rectangle').last().click()
  await expect(page.locator('dialog')).toContainText('S1266')
  await page.getByRole('button', { name: 'Close' }).click()
  const outgoing: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET' || req.url().includes('PrivateSentinel')) outgoing.push(req.url())
  })
  await page.locator('.load-data').click()
  await page.locator('textarea').fill(JSON.stringify({ ...sample, company: 'PrivateSentinel' }))
  await page.getByRole('button', { name: 'Load JSON', exact: true }).click()
  await expect(page.locator('h1')).toHaveText('PrivateSentinel')
  await expect(page.locator('.metric-num').first()).toHaveText('₹11.25 Cr')
  expect(outgoing).toEqual([])
})
