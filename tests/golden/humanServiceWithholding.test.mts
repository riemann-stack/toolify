/* 골든 테스트 — 인적용역 사업소득(프리랜서·알바 '3.3%') 원천징수세율, 지급일 기준 (lib/krIncomeTax humanServiceWithholding*)
   근거: 소득세법 §129①3호(사업소득 원천징수세율) + 지방세법 §103의13(특별징수 = 소득세의 10%).
         2026년 세법 개정(소득세법 일부개정, 2026.12.2 국회 본회의 의결): 2027.1.1 이후 지급하는 소득분부터 3% → 2%.
   [손계산]
     2026.12.31 지급 → 3% + 0.3% = 3.3% / 2027.1.1 지급 → 2% + 0.2% = 2.2%
     부가세 계산기 실입금 역산(프리랜서 직거래 · 부가세 없음 · 수수료 0), 실입금 100만 원
       2026 지급: 1,000,000 ÷ (1 − 0.033) = 1,034,126.16… → 공급가액 1,034,126 · 원천세 34,126.16… → 34,126 · 실입금 1,000,000
       2027 지급: 1,000,000 ÷ (1 − 0.022) = 1,022,494.88… → 공급가액 1,022,495 · 원천세 22,494.89 → 22,495 · 실입금 1,000,000
     프리랜서 종합소득세(귀속연도 2026 = 2026년 지급분): 매출 6,000만 원 자동 원천징수
       소득세분 3% = 1,800,000 · 지방소득세 포함 3.3% = 1,980,000 — 2027년 지급분이었다면 2.2% = 1,320,000(660,000 적음)
     부동소수 함정: 90,000 × 0.022 = 1,979.9999999999998 → 버림하면 1,979가 아니라 1,980 (floorWon)
   lib 함수의 날짜 경계(2026.12.31 3% · 2027.1.1 2%)는 tests/golden/incomeTax.test.mts '인적용역 원천징수세율(지급일 기준)' */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { humanServiceWithholdingTotalAt } from '../../lib/krIncomeTax'
import {
  FREELANCER_TAX_CHANGE, buildScenarioTable, freelancerTaxAt, reverseCalcGrossAmount, taxPct,
} from '../../app/tools/finance/vat/vatUtils'
import {
  FREELANCE_TAX_YEAR, WITHHOLDING_RATE, WITHHOLDING_TOTAL_RATE, calculate, floorWon, type CalcInputs,
} from '../../app/tools/finance/freelance-tax/freelanceTaxUtils'

describe('vat 프리랜서 원천세 — 실입금 역산', () => {
  test('지급일별 세율 (소득세 + 지방소득세)', () => {
    assert.deepEqual(freelancerTaxAt('2026-12-31'), { income: 0.03, local: 0.003, total: 0.033 })
    assert.deepEqual(freelancerTaxAt('2027-01-01'), { income: 0.02, local: 0.002, total: 0.022 })
    assert.deepEqual(FREELANCER_TAX_CHANGE, { from: '2027-01-01', year: 2027, after: { income: 0.02, local: 0.002, total: 0.022 } })
    assert.deepEqual([taxPct(0.033), taxPct(0.022), taxPct(0.003), taxPct(0.03)], ['3.3%', '2.2%', '0.3%', '3%'])
  })
  const net = (payDate: string) =>
    reverseCalcGrossAmount({ targetNet: 1_000_000, isVatExclusive: false, isFreelancer: true, platformFeeRate: 0, payDate })
  test('실입금 100만 원 — 2026.12.31 지급', () => {
    const r = net('2026-12-31')!
    assert.deepEqual([r.supplyAmount, r.withholding, r.finalReceived], [1_034_126, 34_126, 1_000_000])
    assert.ok(r.steps.some(s => s.label === '원천세 (3.3%)' && s.value === -34_126))
  })
  test('실입금 100만 원 — 2027.1.1 지급', () => {
    const r = net('2027-01-01')!
    assert.deepEqual([r.supplyAmount, r.withholding, r.finalReceived], [1_022_495, 22_495, 1_000_000])
    assert.ok(r.steps.some(s => s.label === '원천세 (2.2%)' && s.value === -22_495))
  })
  test('사업자(원천세 없음)는 지급일과 무관', () => {
    const biz = (payDate: string) =>
      reverseCalcGrossAmount({ targetNet: 1_000_000, isVatExclusive: true, isFreelancer: false, platformFeeRate: 0, payDate })!
    assert.deepEqual(biz('2026-12-31'), biz('2027-01-01'))
  })
  test('시나리오 표 — 이름과 청구액이 지급일 세율을 따른다', () => {
    const t26 = buildScenarioTable(1_000_000, '2026-12-31')
    const t27 = buildScenarioTable(1_000_000, '2027-01-01')
    assert.equal(t26[0].type, '프리랜서 (직거래, 3.3%)')
    assert.equal(t27[0].type, '프리랜서 (직거래, 2.2%)')
    assert.deepEqual([t26[0].totalCharge, t27[0].totalCharge], [1_034_126, 1_022_495])
    assert.deepEqual(t26.slice(3), t27.slice(3))   // 사업자 행 3개는 같다
  })
})

const inputs = (revenue: number, o: Partial<CalcInputs> = {}): CalcInputs => ({
  revenue, industryId: 'other', expenseMode: 'simple', bookExpenses: 0, isNewBusiness: false,
  customRates: false, customSimpleRate: 0, customBaseRate: 0,
  spouseExempt: false, dependents: 0, pensionPaid: 0, yellowUmbrella: 0, pensionSavings: 0, donations: 0,
  useStandard: false, prevYearWithholding: 0, withholdingMode: 'auto', ...o,
})

describe('freelance-tax 기납부 원천징수 — 귀속연도 지급분 세율', () => {
  test('귀속연도 2026 → 3% · 3.3%', () => {
    assert.equal(FREELANCE_TAX_YEAR, 2026)
    assert.equal(WITHHOLDING_RATE, 0.03)
    assert.equal(WITHHOLDING_TOTAL_RATE, 0.033)
  })
  test('매출 6,000만 원 자동 원천징수 — 소득세분 1,800,000 · 지방소득세 포함 1,980,000', () => {
    const r = calculate(inputs(60_000_000))
    assert.equal(r.withholding, 1_800_000)
    assert.equal(r.refund + (r.finalTax + r.localTax), 1_980_000)
    assert.equal(floorWon(60_000_000 * humanServiceWithholdingTotalAt(2027)), 1_320_000)
  })
  test('floorWon — 2.2% 곱의 부동소수 꼬리', () => {
    assert.equal(90_000 * 0.022, 1979.9999999999998)
    assert.equal(floorWon(90_000 * 0.022), 1_980)
    assert.equal(floorWon(180_000 * 0.022), 3_960)
    assert.equal(floorWon(12_345 * 0.033), 407)       // 407.385 → 407 (꼬리 보정이 올림을 만들지 않음)
    // 매출 1만~2억(1만 원 단위) 전수: 정수 연산 버림과 같다
    for (let rev = 10_000; rev <= 200_000_000; rev += 10_000) {
      for (const pm of [20, 22, 30, 33]) assert.equal(floorWon(rev * (pm / 1000)), Math.floor((rev * pm) / 1000))
    }
  })
})
