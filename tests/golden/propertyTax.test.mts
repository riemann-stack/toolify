/* 골든 테스트 — 주택 보유세: 재산세 + 종합부동산세 (lib/krPropertyTax.ts, 2026)
   기대값은 법정 산식 손계산값 (도시지역분 포함, 고령·장기보유 공제 없음이 기본).
   · 재산세 과표 = 공시가격 × 공정시장가액비율(1세대1주택 43/44/45%, 그 외 60%) — 지방세법 시행령 §109
   · 재산세 표준세율 §111①3호: 6천만↓ 0.1% / 1.5억↓ 6만+0.15% / 3억↓ 19.5만+0.25% / 초과 57만+0.4%
     1세대1주택 특례세율 §111의2 (공시 9억 이하): 0.05% / 3만+0.1% / 12만+0.2% / 42만+0.35%
   · 도시지역분 과표 × 0.14%, 지방교육세 본세 × 20%
   · 종부세 과표 = (공시 합계 − 9억, 1세대1주택 12억) × 60%. 세율 종부세법 §9 (2주택↓ 0.5~2.7%, 3주택↑ 12억 초과분 2~5%)
   · 재산세 중복분 공제 (종부세법 시행령 §4의3①)
       = 부과된 재산세 × (종부세 과표 × 재산세 공정시장가액비율 × 0.4%) ÷ 표준세율 재산세 상당액
   · 농어촌특별세 = 종부세 결정세액 × 20%

   [손계산]
   2주택 합산 15억: 재산세 과표 9억 → 57만 + 6억×0.4% = 2,970,000 / 도시 1,260,000 / 교육 594,000
                    종부세 과표 3.6억 → 150만 + 0.6억×0.7% = 1,920,000
                    중복분 = 3.6억 × 60% × 0.4% = 864,000 → 결정 1,056,000 + 농특 211,200 = 1,267,200
   1주택 20억:      재산세 과표 20억×45% = 9억 (공시 9억 초과 → 표준세율) 2,970,000
                    종부세 과표 (20−12)억×60% = 4.8억 → 150만 + 1.8억×0.7% = 2,760,000
                    중복분 = 4.8억 × 45% × 0.4% = 864,000 → 결정 1,896,000 + 농특 379,200 = 2,275,200
                    ※ 분자 비율을 1주택 특례 45%로 보는 해석. 시행령이 가리키는 비율이 일반 60%라면 1,929,600
                      (finance-2 followup R5 — law.go.kr 원문 미확인. 확인 후 이 값을 함께 고칠 것)
   주택별 [7.5억, 7.5억]: 주택마다 과표 4.5억 → 57만 + 1.5억×0.4% = 1,170,000 / 도시 630,000 / 교육 234,000
                    = 2,034,000 × 2 = 4,068,000. 종부세는 합산 15억과 같음(분모 2,340,000 = 부과 재산세 → 864,000) */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  calcHoldingTax, calcPropertyTax, calcCompTax, propertyFmvRatio, compElderRate, compLongHoldRate,
  compRatesFor, compTaxWithRates, COMP_REFORM,
  type HoldingTaxInput,
} from '../../lib/krPropertyTax'

const EOK = 100_000_000
const holding = (o: Partial<HoldingTaxInput>) =>
  calcHoldingTax({ publicPrice: 0, houses: 1, oneHouse: true, urbanArea: true, holdYears: 0, age: 0, ...o })

describe('calcHoldingTax — followup 골든값', () => {
  test('2주택 합산 15억 → 종부세 1,267,200 (중복분 864,000)', () => {
    const r = holding({ publicPrice: 15 * EOK, houses: 2, oneHouse: false })
    assert.deepEqual(
      [r.property.taxBase, r.property.baseTax, r.property.urbanTax, r.property.eduTax, r.property.total],
      [9 * EOK, 2_970_000, 1_260_000, 594_000, 4_824_000],
    )
    assert.equal(r.comp.taxBase, 3.6 * EOK)
    assert.equal(r.comp.computedTax, 1_920_000)
    assert.equal(r.comp.propOverlap, 864_000)
    assert.equal(r.comp.decidedTax, 1_056_000)
    assert.equal(r.comp.ruralTax, 211_200)
    assert.equal(r.comp.total, 1_267_200)
    assert.equal(r.total, 6_091_200)
    assert.deepEqual(r.perHouse, [])      // 단일 입력이면 주택별 내역 없음
  })
  test('1주택 20억 → 종부세 2,275,200 (특례비율 45% 해석)', () => {
    const r = holding({ publicPrice: 20 * EOK })
    assert.equal(r.property.fmvRatio, 0.45)
    assert.equal(r.property.specialRate, false)   // 공시 9억 초과 → 특례세율 없음
    assert.equal(r.property.baseTax, 2_970_000)
    assert.equal(r.comp.deduction, 12 * EOK)
    assert.equal(r.comp.computedTax, 2_760_000)
    assert.equal(r.comp.propOverlap, 864_000)
    assert.equal(r.comp.total, 2_275_200)
  })
  test('주택별 공시가격 [7.5억, 7.5억] → 재산세 합계 4,068,000, 종부세 1,267,200', () => {
    const r = holding({ publicPrices: [7.5 * EOK, 7.5 * EOK], houses: 2, oneHouse: false })
    assert.deepEqual(r.perHouse.map(p => p.total), [2_034_000, 2_034_000])
    assert.equal(r.property.baseTax, 2_340_000)
    assert.equal(r.property.total, 4_068_000)
    assert.equal(r.comp.propOverlap, 864_000)
    assert.equal(r.comp.total, 1_267_200)
    assert.equal(r.total, 5_335_200)
  })
  test('publicPrices의 0·음수·NaN 항목은 무시하고 publicPrice는 합계로 대체', () => {
    const a = holding({ publicPrice: 1, publicPrices: [7.5 * EOK, 0, -1, NaN, 7.5 * EOK], houses: 2, oneHouse: false })
    const b = holding({ publicPrices: [7.5 * EOK, 7.5 * EOK], houses: 2, oneHouse: false })
    assert.deepEqual(a, b)
  })
})

describe('재산세 경계', () => {
  test('1세대1주택 공정시장가액비율 3억/6억 경계 · 다주택 60%', () => {
    assert.equal(propertyFmvRatio(3 * EOK, true), 0.43)
    assert.equal(propertyFmvRatio(3 * EOK + 1, true), 0.44)
    assert.equal(propertyFmvRatio(6 * EOK, true), 0.44)
    assert.equal(propertyFmvRatio(6 * EOK + 1, true), 0.45)
    assert.equal(propertyFmvRatio(3 * EOK, false), 0.6)
  })
  test('특례세율은 공시 9억 이하만: 9억 787,500 / 9억+1원 990,000', () => {
    const at = calcPropertyTax(9 * EOK, true, true)
    assert.equal(at.specialRate, true)
    assert.equal(at.taxBase, 405_000_000)
    assert.equal(at.baseTax, 787_500)     // 42만 + 1.05억 × 0.35%
    const over = calcPropertyTax(9 * EOK + 1, true, true)
    assert.equal(over.specialRate, false)
    assert.equal(over.baseTax, 990_000)   // 57만 + 1.05억 × 0.4%
  })
  test('1주택 3억: 과표 1.29억 → 특례 99,000 · 도시 180,600 · 교육 19,800', () => {
    const r = calcPropertyTax(3 * EOK, true, true)
    assert.deepEqual([r.taxBase, r.baseTax, r.urbanTax, r.eduTax, r.total], [129_000_000, 99_000, 180_600, 19_800, 299_400])
  })
  test('도시지역 아님 → 도시지역분 0 · 0원 → 0', () => {
    assert.equal(calcPropertyTax(15 * EOK, false, false).urbanTax, 0)
    assert.equal(calcPropertyTax(0, true, true).total, 0)
  })
})

describe('종부세 경계', () => {
  test('기본공제 경계: 1주택 12억·2주택 9억은 비과세', () => {
    assert.equal(holding({ publicPrice: 12 * EOK }).comp.taxable, false)
    assert.equal(holding({ publicPrice: 9 * EOK, houses: 2, oneHouse: false }).comp.taxable, false)
    assert.equal(holding({ publicPrice: 12 * EOK + 10 }).comp.taxable, true)
  })
  test('oneHouse=true라도 2주택이면 1주택 혜택(12억 공제·세액공제) 없음', () => {
    const r = holding({ publicPrice: 15 * EOK, houses: 2, oneHouse: true, age: 70, holdYears: 15 })
    assert.equal(r.comp.deduction, 9 * EOK)
    assert.equal(r.comp.creditRate, 0)
    assert.equal(r.comp.total, 1_267_200)
  })
  test('3주택 합산 30억: 중과세율 — 과표 12.6억 → 960만 + 0.6억×2% = 10,800,000, 중복분 3,024,000', () => {
    const r = holding({ publicPrice: 30 * EOK, houses: 3, oneHouse: false })
    assert.equal(r.comp.taxBase, 1_260_000_000)
    assert.equal(r.comp.computedTax, 10_800_000)
    assert.equal(r.comp.propOverlap, 3_024_000)
    assert.equal(r.comp.total, 9_331_200)
  })
  test('일반세율 누적 base 연속성 (12억·25억·50억·94억 경계)', () => {
    // 2주택 이하: 12억 960만 / 25억 2,650만 / 50억 6,400만 / 94억 1억5,200만
    const g = (base: number) => calcCompTax(base / 0.6 + 9 * EOK, 2, false, 0, 0, 1).computedTax
    assert.equal(g(12 * EOK), 9_600_000)
    assert.equal(g(25 * EOK), 26_500_000)
    assert.equal(g(50 * EOK), 64_000_000)
    assert.equal(g(94 * EOK), 152_000_000)
    // 3주택 이상: 25억 3,560만 / 50억 1억1,060만 / 94억 2억8,660만
    const h = (base: number) => calcCompTax(base / 0.6 + 9 * EOK, 3, false, 0, 0, 1).computedTax
    assert.equal(h(12 * EOK), 9_600_000)
    assert.equal(h(25 * EOK), 35_600_000)
    assert.equal(h(50 * EOK), 110_600_000)
    assert.equal(h(94 * EOK), 286_600_000)
  })
  test('고령자·장기보유 세액공제율 경계, 합산 상한 80%', () => {
    assert.deepEqual([59, 60, 64, 65, 69, 70].map(compElderRate), [0, 0.2, 0.2, 0.3, 0.3, 0.4])
    assert.deepEqual([4, 5, 9, 10, 14, 15].map(compLongHoldRate), [0, 0.2, 0.2, 0.4, 0.4, 0.5])
    const r = holding({ publicPrice: 20 * EOK, age: 70, holdYears: 15 })
    assert.equal(r.comp.creditRate, 0.8)
    assert.equal(r.comp.decidedTax, 379_200)   // (2,760,000 − 864,000) × 20%
    assert.equal(r.comp.total, 455_040)
  })
})

/* 2027년분 주택분 종부세(2026.12.2 국회 통과 종합부동산세법 개정 — 재정경제부 「2026년 세제개편안」 상세본 60~67쪽,
   2026.9.1 정부안 확정, 재경위 2026.11.30 수정). 계산기는 2026년분이고, 이 값은 보유세 해설의 2027년 예시가 쓴다.
   [손계산 — 공시가격은 2026년과 같고 공정시장가액비율은 법정 하한 70%로 본다. 산출세액 = 중복분·세액공제·농특세 전]
   · 2027년 2주택 이하: 3억↓ 0.5% / 6억↓ 0.7% / 12억↓ 1.3% / 25억↓ 1.5% / 50억↓ 2.0% / 94억↓ 2.7% / 초과 3.5%
     3주택 이상: 12억↓ 0.5·0.7·1.3% / 25억↓ 2.0% / 50억↓ 3.0% / 94억↓ 4.0% / 초과 5.0% — 2028년부터 이 표 하나
   · 1주택 20억 거주:   과표 (20 − 14)억 × 70% = 4.2억 → 150만 + 1.2억 × 0.7% = 2,340,000 (2026년 4.8억 → 2,760,000)
   · 1주택 20억 비거주: (20 − 12)억 × 70% = 5.6억 → 150만 + 2.6억 × 0.7% = 3,320,000
   · 2주택 20억(사는 집 10억): 공제 4억 + 5억 × 10/20 = 6.5억 → 과표 13.5억 × 70% = 9.45억
                    → 150만 + 210만 + 3.45억 × 1.3% = 8,085,000 (2026년 과표 6.6억 → 4,200,000)
   · 3주택 30억(사는 집 10억): 공제 4억 + 5억 × 10/30 → 과표 (30 − 5.6667)억 × 70% = 1,703,333,333
                    → 150만 + 210만 + 780만 + 5.0333억 × 2% = 21,466,667 (2026년 과표 12.6억 → 10,800,000)
   · 2028년 과표 30억: 150만 + 210만 + 780만 + 13억 × 2% + 5억 × 3% = 52,400,000
   · 2027년 일반 과표 100억: 150 + 210 + 780 + 13억×1.5% 1,950 + 25억×2% 5,000 + 44억×2.7% 11,880 + 6억×3.5% 2,100 = 220,700,000 */
describe('2027년분 종부세 세율표·산출세액(2026년 세법 개정)', () => {
  const R = COMP_REFORM
  const r26 = compRatesFor(2026), r27 = compRatesFor(2027), r28 = compRatesFor(2028)
  test('연도별 세율표 — 2026년 전은 2026년 표, 2028년부터 한 표', () => {
    assert.equal(compRatesFor(2025).year, 2026)
    assert.equal(compRatesFor(2031).year, 2028)
    assert.deepEqual(r27.general, [0.005, 0.007, 0.013, 0.015, 0.02, 0.027, 0.035])
    assert.deepEqual(r27.heavy, [0.005, 0.007, 0.013, 0.02, 0.03, 0.04, 0.05])
    assert.deepEqual(r28.general, r28.heavy)
    assert.deepEqual(r28.general, r27.heavy)
  })
  test('2026년 표를 넣으면 계산기 산출세액과 같다', () => {
    for (const [price, houses] of [[20 * EOK, 2], [15 * EOK, 2], [30 * EOK, 3], [103 * EOK, 2], [170 * EOK, 3]] as const) {
      const c = calcCompTax(price, houses, false, 0, 0, 1)
      assert.equal(compTaxWithRates(c.taxBase, houses >= 3 ? r26.heavy : r26.general), c.computedTax, `${price / EOK}억 ${houses}주택`)
    }
    assert.equal(compTaxWithRates(0, r27.general), 0)
    assert.equal(compTaxWithRates(-1, r27.general), 0)
  })
  test('보유세 해설 예시 — 2027년 과세표준·산출세액', () => {
    const live1 = (20 * EOK - R.deductOneHouseLive) * R.fmvFloor
    const noLive1 = (20 * EOK - R.deductOneHouseNoLive) * R.fmvFloor
    const two = (20 * EOK - (R.deductOtherBase + R.deductOtherLiveShare * (10 / 20))) * R.fmvFloor
    const three = (30 * EOK - (R.deductOtherBase + R.deductOtherLiveShare * (10 / 30))) * R.fmvFloor
    assert.equal(Math.round(live1), 420_000_000)
    assert.equal(Math.round(noLive1), 560_000_000)
    assert.equal(Math.round(two), 945_000_000)
    assert.equal(Math.round(three), 1_703_333_333)
    assert.equal(compTaxWithRates(live1, r27.general), 2_340_000)
    assert.equal(compTaxWithRates(noLive1, r27.general), 3_320_000)
    assert.equal(compTaxWithRates(two, r27.general), 8_085_000)
    assert.equal(compTaxWithRates(three, r27.heavy), 21_466_667)
    // 1주택 13억 비거주: 2027년분은 공시가격 합계 14억 이하라 과세 대상 아님(2026년은 과표 0.6억 → 300,000)
    assert.ok(!(13 * EOK > R.oneHouseThreshold))
    assert.equal(calcCompTax(13 * EOK, 1, true, 0, 0, 1).computedTax, 300_000)
  })
  test('높은 구간 — 2027년 일반 100억·2028년 30억', () => {
    assert.equal(compTaxWithRates(100 * EOK, r27.general), 220_700_000)
    assert.equal(compTaxWithRates(30 * EOK, r28.general), 52_400_000)
  })
})
