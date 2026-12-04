/* 골든 테스트 — 종합소득세 누진세율 (lib/krIncomeTax.ts, 소득세법 §55)
   구간 경계 산출세액(손계산): 1,400만 84만 / 5,000만 624만 / 8,800만 1,536만 / 1.5억 3,706만 /
   3억 9,406만 / 5억 1억7,406만 / 10억 3억8,406만 */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { progressiveTax, marginalRate, BRACKETS_2026 } from '../../lib/krIncomeTax'

const near = (a: number, b: number, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`)

describe('progressiveTax 구간 경계', () => {
  const rows: [number, number][] = [
    [14_000_000, 840_000],
    [50_000_000, 6_240_000],
    [88_000_000, 15_360_000],
    [150_000_000, 37_060_000],
    [300_000_000, 94_060_000],
    [500_000_000, 174_060_000],
    [1_000_000_000, 384_060_000],
    [2_000_000_000, 834_060_000],
  ]
  for (const [base, tax] of rows) {
    test(`${base.toLocaleString()} → ${tax.toLocaleString()}`, () => near(progressiveTax(base), tax))
  }
  test('경계 +1원은 다음 구간 한계세율만큼 증가 (누진공제 연속성)', () => {
    for (let i = 0; i < BRACKETS_2026.length - 1; i++) {
      const b = BRACKETS_2026[i].upTo
      near(progressiveTax(b + 1) - progressiveTax(b), BRACKETS_2026[i + 1].rate, 1e-6)
    }
  })
  test('0·음수 → 0', () => {
    assert.equal(progressiveTax(0), 0)
    assert.equal(progressiveTax(-5_000_000), 0)
  })
})

describe('marginalRate', () => {
  test('경계 포함(이하) 규칙', () => {
    assert.equal(marginalRate(14_000_000), 0.06)
    assert.equal(marginalRate(14_000_001), 0.15)
    assert.equal(marginalRate(88_000_000), 0.24)
    assert.equal(marginalRate(88_000_001), 0.35)
    assert.equal(marginalRate(5_000_000_000), 0.45)
  })
  test('지방소득세 포함 (×1.1, 소수 4자리)', () => {
    assert.equal(marginalRate(30_000_000, { localTax: true }), 0.165)
    assert.equal(marginalRate(100_000_000, { localTax: true }), 0.385)
    assert.equal(marginalRate(2_000_000_000, { localTax: true }), 0.495)
  })
})

/* 원천징수 부가 규칙 — 지방세법 §103의13①(소득세의 100분의 10) · 소득세법 시행령 §194①(100분의 80·120 선택) */
describe('원천징수 비율 상수', async () => {
  const { LOCAL_INCOME_TAX_RATIO, WITHHOLDING_RATIO_OPTIONS } = await import('../../lib/krIncomeTax')
  const { LOCAL_TAX_RATE } = await import('../../lib/krYearEndTax')
  test('지방소득세 = 소득세의 10%, 연말정산 lib과 같은 값', () => {
    assert.equal(LOCAL_INCOME_TAX_RATIO, 0.1)
    assert.equal(LOCAL_TAX_RATE, LOCAL_INCOME_TAX_RATIO)
  })
  test('원천징수 비율 선택지 80·100·120%', () => {
    assert.deepEqual([...WITHHOLDING_RATIO_OPTIONS], [0.8, 1, 1.2])
  })
})

/* 인적용역 사업소득 원천징수 — 소득세법 §129①3호. 2026년 세법 개정(2026.12.2 국회 의결): 2027.1.1 이후 지급분부터 3% → 2%.
   [손계산] 지방소득세 = 소득세의 10% → 2026년까지 3% + 0.3% = 3.3%, 2027년부터 2% + 0.2% = 2.2%.
   100만원 지급: 2026.12.31 지급 33,000원(30,000 + 3,000) / 2027.1.1 지급 22,000원(20,000 + 2,000) */
describe('인적용역 원천징수세율(지급일 기준)', async () => {
  const { humanServiceWithholdingRateAt, humanServiceWithholdingTotalAt, HUMAN_SERVICE_WITHHOLDING_SETTLED } = await import('../../lib/krIncomeTax')
  test('2026.12.31 지급 3% · 2027.1.1 지급 2% (날짜·연도)', () => {
    assert.equal(humanServiceWithholdingRateAt('2026-12-31'), 0.03)
    assert.equal(humanServiceWithholdingRateAt('2027-01-01'), 0.02)
    assert.equal(humanServiceWithholdingRateAt('2027-01-01T09:00:00'), 0.02)
    assert.equal(humanServiceWithholdingRateAt(2026), 0.03)
    assert.equal(humanServiceWithholdingRateAt(2027), 0.02)
    assert.equal(humanServiceWithholdingRateAt(2030), 0.02)
  })
  test('지방소득세 포함 3.3% → 2.2%, 100만원이면 33,000 → 22,000', () => {
    assert.equal(humanServiceWithholdingTotalAt(2026), 0.033)
    assert.equal(humanServiceWithholdingTotalAt('2027-01-01'), 0.022)
    assert.equal(Math.round(1_000_000 * humanServiceWithholdingTotalAt('2026-12-31')), 33_000)
    assert.equal(Math.round(1_000_000 * humanServiceWithholdingTotalAt('2027-01-01')), 22_000)
  })
  test('연말정산 대상 인적용역은 3% 그대로', () => {
    assert.equal(HUMAN_SERVICE_WITHHOLDING_SETTLED, 0.03)
  })
})
