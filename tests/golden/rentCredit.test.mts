/* 골든 테스트 — 월세 세액공제(지급연도 기준)·전세대출 소득공제 절세액
   (lib/krYearEndTax.ts rentLimitFor·rentCreditRate, app/tools/finance/rent-jeonse/rentJeonseUtils.ts)
   근거: 조세특례제한법 §95의2①(월세 세액공제) — 2026.12.2 국회 통과 개정(재정경제부 「2026년 세제개편안」 상세본 26쪽):
     · 공제대상 월세 한도 연 1,000만원 → 1,400만원 (2027.1.1 이후 지급하는 월세분부터)
     · 청년(15~34세) 공제율 17% — 2027.1.1~2029.12.31 지급분, 총급여 5,500만원 초과 8,000만원 이하 구간도 17%
     · 공제율은 그대로 총급여 5,500만원 이하 17%, 8,000만원 이하 15%, 초과 0 (종합소득 요건은 계산기 입력 없음)
   소득세법 §52④(주택임차차입금 원리금상환액 소득공제) — 상환액의 40%, 연 400만원 한도.

   [손계산]
   · 월세 연 1,800만원·총급여 5,000만원: 2026년 지급 min(1,000만, 1,800만) × 17% = 1,700,000
                                         2027년 지급 min(1,400만, 1,800만) × 17% = 2,380,000
   · 총급여 6,000만원·월세 연 1,800만원: 2026년 1,000만 × 15% = 1,500,000 (청년이어도 2026년 지급분은 15%)
       2027~2029년 청년 1,400만 × 17% = 2,380,000 / 청년 아님 1,400만 × 15% = 2,100,000 / 2030년 청년 2,100,000
   · 월세 연 777만 7,777원·총급여 5,000만원·2027년: 7,777,777 × 17% = 1,322,222.09 → 원 미만 버림 1,322,222
   · 지급연도(rentCreditPayYear): 계산하는 날부터 12개월 가운데 더 많은 달이 속한 해 —
       7월 31일은 7~12월 6개월 vs 다음 해 1~6월 6개월 → 그해, 8월 1일부터는 다음 해 7개월 → 다음 해
   · 전세대출 원리금 연 1,200만원·총급여 5,000만원: 공제 min(400만, 1,200만 × 40%) = 400만
       과세표준 근사 5,000만 − 근로소득공제 1,225만 − 본인 150만 − 4대보험 본인 9.7174%(4,858,700) = 31,391,300
       산출세액 31,391,300 × 15% − 126만 = 3,448,695 → 공제 후 27,391,300 → 2,848,695, 차이 600,000 × 1.1 = 660,000
     원리금 500만원이면 공제 200만 → 300,000 × 1.1 = 330,000
     2027년 요율(국민연금 각 5%·장기요양 0.4997%)이면 4대보험 본인 9.9947%(4,997,350) → 과세표준 근사 31,252,650 —
       공제 전후 모두 15% 구간이라 절세액은 같다(660,000). approxTaxBase는 해를 생략하면 오늘의 해 요율이라 골든은 해를 넘긴다. */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { rentCreditRate, rentLimitFor, RENT_LIMIT, YEAR_END_TAX_YEAR } from '../../lib/krYearEndTax'
import {
  approxTaxBase, jeonseLoanDeduction, monthlyTaxCredit, rentCreditPayYear,
} from '../../app/tools/finance/rent-jeonse/rentJeonseUtils'

const MAN = 10_000

describe('월세 세액공제 한도·공제율 — 지급연도 기준', () => {
  test('한도: 2026년 지급분까지 1,000만원, 2027년 지급분부터 1,400만원', () => {
    assert.deepEqual([2025, 2026, 2027, 2028, 2035].map(rentLimitFor), [1_000 * MAN, 1_000 * MAN, 1_400 * MAN, 1_400 * MAN, 1_400 * MAN])
    assert.equal(RENT_LIMIT, rentLimitFor(YEAR_END_TAX_YEAR))
  })
  test('총급여 경계 — 5,500만원 이하 17%, 8,000만원 이하 15%, 초과 0', () => {
    for (const payYear of [2026, 2027]) {
      assert.equal(rentCreditRate(5_500 * MAN, { payYear }), 0.17)
      assert.equal(rentCreditRate(5_500 * MAN + 1, { payYear }), 0.15)
      assert.equal(rentCreditRate(8_000 * MAN, { payYear }), 0.15)
      assert.equal(rentCreditRate(8_000 * MAN + 1, { payYear }), 0)
    }
  })
  test('청년 17% — 2027~2029년 지급분, 총급여 8,000만원 이하에서만', () => {
    const g = 6_000 * MAN
    assert.deepEqual([2026, 2027, 2029, 2030].map(payYear => rentCreditRate(g, { payYear, youth: true })), [0.15, 0.17, 0.17, 0.15])
    assert.equal(rentCreditRate(g, { payYear: 2027, youth: false }), 0.15)
    assert.equal(rentCreditRate(8_000 * MAN + 1, { payYear: 2027, youth: true }), 0)
    assert.equal(rentCreditRate(3_000 * MAN, { payYear: 2027, youth: true }), 0.17)
  })
})

describe('rent-jeonse 월세 세액공제액·지급연도', () => {
  test('지급연도 — 8월부터는 다음 해', () => {
    assert.deepEqual(
      ['2026-01-01', '2026-07-31', '2026-08-01', '2026-12-04', '2027-01-01', '2027-08-01'].map(rentCreditPayYear),
      [2026, 2026, 2027, 2027, 2027, 2028],
    )
  })
  test('연 월세 1,800만원·총급여 5,000만원 — 1,700,000 → 2,380,000', () => {
    assert.equal(monthlyTaxCredit(1_800 * MAN, 5_000 * MAN, true, { payYear: 2026 }), 1_700_000)
    assert.equal(monthlyTaxCredit(1_800 * MAN, 5_000 * MAN, true, { payYear: 2027 }), 2_380_000)
    assert.equal(monthlyTaxCredit(1_800 * MAN, 5_000 * MAN, false, { payYear: 2027 }), 0)
  })
  test('총급여 6,000만원 — 청년·지급연도별', () => {
    const at = (payYear: number, youth: boolean) => monthlyTaxCredit(1_800 * MAN, 6_000 * MAN, true, { payYear, youth })
    assert.deepEqual([at(2026, true), at(2027, true), at(2027, false), at(2029, true), at(2030, true)],
      [1_500_000, 2_380_000, 2_100_000, 2_380_000, 2_100_000])
  })
  test('한도 아래 월세는 낸 만큼, 원 미만 버림 · 총급여 8,000만원 초과 0', () => {
    assert.equal(monthlyTaxCredit(7_777_777, 5_000 * MAN, true, { payYear: 2027 }), 1_322_222)
    assert.equal(monthlyTaxCredit(1_200 * MAN, 8_000 * MAN + 1, true, { payYear: 2027, youth: true }), 0)
  })
})

describe('rent-jeonse 전세대출 원리금 소득공제 절세액', () => {
  test('과세표준 근사 — 총급여 5,000만원 = 31,391,300 (2026 요율) · 31,252,650 (2027 요율)', () => {
    assert.equal(Math.round(approxTaxBase(5_000 * MAN, 2026)), 31_391_300)
    assert.equal(Math.round(approxTaxBase(5_000 * MAN, 2027)), 31_252_650)
  })
  test('원리금 1,200만원 → 공제 400만원(한도) → 660,000 · 500만원 → 200만원 → 330,000', () => {
    assert.equal(jeonseLoanDeduction(1_200 * MAN, 5_000 * MAN), 660_000)
    assert.equal(jeonseLoanDeduction(1_200 * MAN, 5_000 * MAN, true, 2026), 660_000)
    assert.equal(jeonseLoanDeduction(1_200 * MAN, 5_000 * MAN, true, 2027), 660_000)
    assert.equal(jeonseLoanDeduction(500 * MAN, 5_000 * MAN), 330_000)
    assert.equal(jeonseLoanDeduction(1_200 * MAN, 5_000 * MAN, false), 0)
    assert.equal(jeonseLoanDeduction(0, 5_000 * MAN), 0)
  })
})
