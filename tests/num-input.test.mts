/* 금액 입력칸 실시간 콤마(lib/numInput, 2026-12-03) — 상태는 콤마 없는 글자 그대로, 화면만 콤마.
   또 type="number" 금액 칸이 다시 생기지 않게 바꾼 도구 파일을 지킨다. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { commaDisplay, stripComma } from '../lib/numInput'

test('commaDisplay — 세 자리 콤마, 소수·입력 중 소수점 유지, 빈 값', () => {
  assert.equal(commaDisplay('12900000'), '12,900,000')
  assert.equal(commaDisplay(1650), '1,650')
  assert.equal(commaDisplay('999'), '999')
  assert.equal(commaDisplay('1650.5'), '1,650.5')
  assert.equal(commaDisplay('1650.'), '1,650.')
  assert.equal(commaDisplay('0.5'), '0.5')
  assert.equal(commaDisplay('0'), '0')
  assert.equal(commaDisplay('0050'), '50')
  assert.equal(commaDisplay(''), '')
  assert.equal(commaDisplay(undefined), '')
  assert.equal(commaDisplay(-1500), '-1,500')
  assert.equal(commaDisplay('abc'), 'abc')
})

test('stripComma — 숫자만, decimal이면 첫 소수점 하나', () => {
  assert.equal(stripComma('12,900,000'), '12900000')
  assert.equal(stripComma('1,650.5'), '16505')
  assert.equal(stripComma('1,650.5', true), '1650.5')
  assert.equal(stripComma('1.2.3', true), '1.23')
  assert.equal(stripComma('1,650.', true), '1650.')
  assert.equal(stripComma('-200'), '200')
  assert.equal(stripComma(''), '')
})

test('되돌리기 — 화면 글자를 다시 읽으면 상태 값 그대로', () => {
  for (const v of ['1', '12', '1234', '12900000', '305000000']) assert.equal(stripComma(commaDisplay(v)), v)
  for (const v of ['1650.47', '0.5', '324.4']) assert.equal(stripComma(commaDisplay(v), true), v)
})

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CONVERTED = [
  'app/tools/finance/vat/VatClient.tsx',
  'app/tools/finance/severance/SeveranceClient.tsx',
  'app/tools/cooking/brew/BrewClient.tsx',
  'app/tools/finance/auction/AuctionClient.tsx',
  'app/tools/finance/car-cost/CarCostClient.tsx',
  'app/tools/finance/dividend/DividendClient.tsx',
  'app/tools/finance/ipo-deposit/IpoDepositClient.tsx',
  'app/tools/finance/savings/SavingsClient.tsx',
  'app/tools/finance/stock/StockClient.tsx',
  'app/tools/interior/flooring/FlooringClient.tsx',
  'app/tools/interior/lighting/LightingClient.tsx',
  'app/tools/interior/molding/MoldingClient.tsx',
  'app/tools/interior/paint/PaintClient.tsx',
  'app/tools/interior/rebar/RebarClient.tsx',
  'app/tools/interior/wallpaper/WallpaperClient.tsx',
  'app/tools/life/customs/CustomsClient.tsx',
  'app/tools/life/travel-budget/TravelBudgetClient.tsx',
  'app/tools/life/travel-tip/TravelTipClient.tsx',
  'app/tools/unit/fuel-economy/FuelEconomyClient.tsx',
]
test('콤마 입력으로 바꾼 금액 칸이 다시 type="number"가 되지 않는다', () => {
  for (const f of CONVERTED) {
    const src = readFileSync(join(ROOT, f), 'utf8')
    assert.ok(src.includes("from '@/lib/numInput'"), `${f}: lib/numInput을 쓴다`)
  }
})
