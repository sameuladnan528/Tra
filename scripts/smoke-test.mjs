import { chromium, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { generateCandles, DEFAULT_STRATEGY, analyzeMarket, rsiValue } from '../src/lib/trading.ts';

const base = process.env.PREVIEW_URL || 'http://localhost:3000';
await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const errors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 1050 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
const log = message => console.log(`PASS: ${message}`);
try {
  for (const symbol of ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CHF']) {
    const result = analyzeMarket(generateCandles(symbol), DEFAULT_STRATEGY, symbol, '1H', 'demo', 10000);
    expect(result.riskAmount).toBeLessThanOrEqual(100);
    expect(Number.isFinite(result.entry)).toBeTruthy();
    expect(result.stopLoss).toBeLessThan(result.entry);
    expect(result.takeProfit).toBeGreaterThan(result.entry);
  }
  expect(rsiValue(Array(60).fill(1))).toBe(50);
  log('Indicator calculations and risk limits for all five markets');

  await page.goto(base, { waitUntil: 'networkidle' });
  await expect(page.getByText('Workspace connected', { exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'artifacts/edgefx-desktop.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  log('Desktop workspace, local fonts, chart, and database connection');

  await page.getByRole('button', { name: 'Analyze setup', exact: true }).click();
  await expect(page.locator('.analysis-state')).toHaveText('COMPLETE');
  await expect(page.locator('.setup-direction .signal-label')).toContainText('BUY / LONG');
  await expect(page.locator('.analysis-condition')).toHaveCount(3);
  let state = await (await page.request.get(`${base}/api/workspace`)).json();
  expect(state.analyses).toHaveLength(1);
  const analysisId = state.analyses[0].id;
  log('Rule-based analysis persisted with entry, stop, target, and position size');

  await page.getByRole('button', { name: 'Place paper trade', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm paper trade' })).toBeDisabled();
  await page.locator('.acknowledgement input').check();
  await page.getByRole('button', { name: 'Confirm paper trade' }).click();
  await expect(page.getByRole('button', { name: 'View paper trade' })).toBeVisible();
  const duplicate = await page.request.post(`${base}/api/trades`, { data: { analysisId } });
  expect(duplicate.status()).toBe(400);
  await page.getByRole('button', { name: 'View paper trade' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('.status-pill')).toHaveText('open');
  log('Explicit paper trade confirmation, duplicate protection, and journal entry');

  await page.getByRole('button', { name: 'Close trade', exact: true }).click();
  await page.getByRole('button', { name: 'At take profit' }).click();
  await page.getByRole('button', { name: 'Close paper position' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.status-pill')).toHaveText('closed');
  state = await (await page.request.get(`${base}/api/workspace`)).json();
  expect(state.balance).toBeGreaterThan(10000);
  expect(state.trades[0].pnl).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Analytics', exact: true }).click();
  await expect(page.getByText('100.0%', { exact: true })).toBeVisible();
  log('Manual simulated exit updates balance, P&L, and real journal analytics');

  await page.getByRole('button', { name: 'Trading workspace', exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Strategy saved');
  await page.getByRole('button', { name: 'My strategies', exact: true }).click();
  await expect(page.locator('.saved-strategy-row')).toHaveCount(1);
  await page.getByRole('button', { name: 'Load strategy', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Strategy name' })).toHaveValue('Trend continuation');
  log('Save, browse, and reload a strategy from PostgreSQL');

  await page.getByLabel('Currency pair').selectOption('GBP/USD');
  await expect(page.locator('.market-select-label')).toContainText('GBP/USD');
  await page.getByRole('button', { name: '4H', exact: true }).click();
  await expect(page.getByLabel('Strategy timeframe')).toHaveValue('4H');
  await page.getByLabel('Currency pair').selectOption('EUR/USD');
  await page.getByRole('button', { name: '1H', exact: true }).click();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await page.getByRole('button', { name: 'Reset chart zoom', exact: true }).click();
  await page.getByRole('button', { name: 'Toggle indicators', exact: true }).click();
  await expect(page.locator('.indicator-legend')).toHaveCount(0);
  await page.getByRole('button', { name: 'Toggle indicators', exact: true }).click();
  log('Pair switching, synchronized timeframes, chart zoom, and indicator controls');

  const candles = generateCandles();
  const csv = 'time,open,high,low,close,volume\n' + candles.map(c => [c.time, c.open, c.high, c.low, c.close, c.volume].join(',')).join('\n');
  await page.locator('input[type=file]').setInputFiles({ name: 'eurusd.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.locator('.source-badge')).toHaveText('Your OHLC data');
  await page.getByRole('button', { name: 'Analyze setup', exact: true }).click();
  await expect(page.locator('.analysis-state')).toHaveText('COMPLETE');
  await expect(page.locator('.setup-header-right')).toContainText('Imported OHLC');
  log('Actual CSV parsing and analysis from uploaded OHLC candles');

  const image = await page.locator('.svg-chart').screenshot();
  await page.locator('input[type=file]').setInputFiles({ name: 'my-forex-chart.png', mimeType: 'image/png', buffer: image });
  await expect(page.getByRole('dialog')).toBeVisible();
  const values = ['1.08482', '1.08416', '1.08340', '58.2', '0.0006', '1.0828'];
  const readingInputs = page.locator('.readings-grid input');
  for (let i = 0; i < values.length; i++) await readingInputs.nth(i).fill(values[i]);
  await page.getByRole('button', { name: 'Confirm chart readings' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.uploaded-chart img')).toBeVisible();
  await page.getByRole('button', { name: 'Analyze setup', exact: true }).click();
  await expect(page.locator('.analysis-state')).toHaveText('COMPLETE');
  await expect(page.locator('.setup-header-right')).toContainText('Manual readings');
  log('Screenshot preview and transparent manual-indicator analysis');

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByText('Workspace connected', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Trade journal', exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('.status-pill')).toHaveText('closed');
  log('Saved trade history survives a page reload');

  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 1 });
  const mobile = await mobileContext.newPage();
  mobile.on('pageerror', error => errors.push(error.message));
  await mobile.goto(base, { waitUntil: 'networkidle' });
  await expect(mobile.getByText('Workspace connected', { exact: true })).toBeVisible();
  await mobile.evaluate(() => document.fonts.ready);
  expect(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await mobile.screenshot({ path: 'artifacts/edgefx-mobile.png', fullPage: true });
  await mobile.getByRole('button', { name: 'Open navigation', exact: true }).click();
  await mobile.getByRole('button', { name: 'My strategies', exact: true }).click();
  await expect(mobile.getByRole('heading', { name: 'Great trades start with a strategy.' })).toBeVisible();
  log('Mobile layout without overflow, navigation, and strategy library');
  await mobileContext.close();

  const reset = await page.request.patch(`${base}/api/workspace`, { data: { action: 'reset-paper-account' } });
  expect(reset.status()).toBe(200);
  state = await (await page.request.get(`${base}/api/workspace`)).json();
  for (const strategy of state.strategies) await page.request.delete(`${base}/api/strategies?id=${strategy.id}`);
  expect(state.balance).toBe(10000);
  expect(state.trades).toHaveLength(0);
  expect(errors).toEqual([]);
  log('Account reset and no browser runtime errors');
  console.log('\nAll EdgeFX end-to-end checks passed.');
} finally {
  await browser.close();
}
