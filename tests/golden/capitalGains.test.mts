/* 골든 테스트 — 1세대1주택 양도소득세 (capital-gains-tax 계산기 · lib/krCapitalGainsTax · 누진세율 lib/krIncomeTax)
   근거: 소득세법 §89①3호·시행령 §154·§156(비과세, 고가주택 12억)·시행령 §160(안분)·§95②(장기보유특별공제 표1·표2)·
         §103(기본공제)·§104①(세율, 단기 70%·60%), 지방세법 §103의3(지방소득세 = 산출세액 × 10%).
         2026년 세법 개정(2026.12.2 국회 본회의 의결, 재정경제부 「2026년 세제개편안」 상세본 68쪽):
         2027.1.1 이후 양도분부터 10년 이상 거주한 양도가액 30억원 이하 1세대1주택 기본공제 연 2,500만원(§103 단서).
   누진세율(과표): 1,400만↓ 6% · 5,000만↓ 15%(누진공제 126만) · 8,800만↓ 24%(576만) · 1.5억↓ 35%(1,544만) ·
                  3억↓ 38%(1,994만) · 5억↓ 40%(2,594만) · 10억↓ 42%(3,594만) · 초과 45%(6,594만)
   [손계산] 1주택 · 10억 취득 · 보유 10년 · 거주 10년 · 필요경비 0
     15억 양도: 차익 5억 × (15억 − 12억) ÷ 15억 = 1억 · 표2 80% → 공제 8,000만 · 양도소득금액 2,000만
       2026.12.31 양도: 과표 2,000만 − 250만 = 1,750만 → 1,400만 × 6% + 350만 × 15% = 1,365,000 + 지방 136,500 = 1,501,500
       2027.1.1 양도:  기본공제 2,500만이 2,000만을 모두 덮음 → 과표 0 → 0원
     25억 양도: 차익 15억 × 13/25 = 7.8억 · 80% → 6.24억 · 양도소득금액 1.56억
       2026: 과표 1억5,350만 × 38% − 1,994만 = 38,390,000 + 3,839,000 = 42,229,000
       2027: 과표 1억3,100만 × 35% − 1,544만 = 30,410,000 + 3,041,000 = 33,451,000
     30억 양도: 차익 20억 × 18/30 = 12억 · 80% → 2.4억
       2026: 과표 2억3,750만 × 38% − 1,994만 = 70,310,000 + 7,031,000 = 77,341,000
       2027: 과표 2억1,500만 × 38% − 1,994만 = 61,760,000 + 6,176,000 = 67,936,000 (차이 2,250만 × 38% × 1.1 = 9,405,000)
     25억·2027·거주 9년: 표2 보유 40% + 거주 36% = 76% → 7.8억 × 24% = 1.872억 − 250만 = 1억8,470만
                        × 38% − 1,994만 = 50,246,000 + 5,024,600 = 55,270,600
     다주택(25억·2027): 비과세·안분 없음 · 표1 10년 20% → 15억 − 3억 = 12억 − 250만 = 11억9,750만
                        × 45% − 6,594만 = 472,935,000 + 47,293,500 = 520,228,500
     분양권(25억·2027, 보유 1년 이상): 공제 없음 · 15억 − 250만 = 14억9,750만 × 60% = 898,500,000 + 89,850,000 = 988,350,000
     12억 양도(8억 취득·보유 3년·거주 3년): 비과세 → 0
     15억 · 보유 10년 · 거주 0(비조정 취득 — 비과세 요건은 충족): 1억 × 표1 20% → 8,000만 − 250만 = 7,750만
                        × 24% − 576만 = 12,840,000 + 1,284,000 = 14,124,000
     15억 · 거주요건 미충족: 비과세 없음 · 5억 × 표1 20% → 4억 − 250만 = 3억9,750만 × 40% − 2,594만 = 133,060,000 + 13,306,000 = 146,366,000
     15억 · 보유 1년 6개월: 비과세 없음 · 5억 − 250만 = 4억9,750만 × 60% = 298,500,000 + 29,850,000 = 328,350,000
     15억 · 보유 6개월: × 70% = 348,250,000 + 34,825,000 = 383,075,000 */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  calcCapitalGains, type CapitalGainsInput,
} from '../../app/tools/finance/capital-gains-tax/capitalGainsUtils'
import {
  CG_BASIC_DEDUCTION, CG_LONG_RESIDENCE_DEDUCTION, cgBasicDeductionAt,
  LTSD_ONE_HOUSE_PERIODS, LTSD_OTHER_HOUSE_PERIODS, LTSD_LIMITS, MULTI_HOUSE_SURCHARGE_RELIEF, ELDERLY_ONE_HOUSE_RELIEF,
} from '../../lib/krCapitalGainsTax'

const EOK = 100_000_000
const BASE: CapitalGainsInput = {
  salePrice: 15 * EOK, acquirePrice: 10 * EOK, expenses: 0,
  holdYears: 10, liveYears: 10, oneHouse: true, liveReqMet: true, propertyType: 'house', saleDate: '2026-12-31',
}
const tax = (o: Partial<CapitalGainsInput>) => calcCapitalGains({ ...BASE, ...o })

describe('capital-gains-tax 기본공제 — 양도일 기준(2027.1.1 이후 10년 거주 1주택 2,500만)', () => {
  test('기준값', () => {
    assert.equal(CG_BASIC_DEDUCTION, 2_500_000)
    assert.deepEqual(
      { ...CG_LONG_RESIDENCE_DEDUCTION },
      { from: '2027-01-01', amount: 25_000_000, minLiveYears: 10, maxSalePrice: 3_000_000_000 },
    )
  })
  test('15억 양도 — 2026.12.31 1,501,500 → 2027.1.1 0원', () => {
    const a = tax({})
    assert.deepEqual([a.taxableGain, a.ltsdRate, a.ltsd, a.gainIncome], [100_000_000, 0.8, 80_000_000, 20_000_000])
    assert.deepEqual([a.basicDeduction, a.longResidenceDeduction, a.taxBase], [2_500_000, false, 17_500_000])
    assert.deepEqual([a.computedTax, a.localTax, a.totalTax], [1_365_000, 136_500, 1_501_500])
    const b = tax({ saleDate: '2027-01-01' })
    assert.deepEqual([b.basicDeduction, b.longResidenceDeduction, b.taxBase, b.totalTax], [25_000_000, true, 0, 0])
  })
  test('25억 양도 — 42,229,000 → 33,451,000', () => {
    assert.equal(tax({ salePrice: 25 * EOK }).totalTax, 42_229_000)
    const b = tax({ salePrice: 25 * EOK, saleDate: '2027-01-01' })
    assert.deepEqual([b.taxBase, b.computedTax, b.localTax, b.totalTax], [131_000_000, 30_410_000, 3_041_000, 33_451_000])
  })
  test('30억 경계 — 30억은 확대, 30억 1원은 250만', () => {
    assert.equal(tax({ salePrice: 30 * EOK }).totalTax, 77_341_000)
    const at = tax({ salePrice: 30 * EOK, saleDate: '2027-01-01' })
    assert.deepEqual([at.basicDeduction, at.totalTax], [25_000_000, 67_936_000])
    const over = tax({ salePrice: 30 * EOK + 1, saleDate: '2027-01-01' })
    assert.equal(over.basicDeduction, 2_500_000)
    assert.equal(over.longResidenceDeduction, false)
  })
  test('거주 9년은 250만, 10년부터 2,500만', () => {
    const nine = tax({ salePrice: 25 * EOK, liveYears: 9, saleDate: '2027-01-01' })
    assert.deepEqual([nine.basicDeduction, nine.ltsdRate, nine.totalTax], [2_500_000, 0.76, 55_270_600])
    assert.equal(tax({ salePrice: 25 * EOK, liveYears: 10, saleDate: '2027-01-01' }).basicDeduction, 25_000_000)
  })
  test('1세대1주택이 아니거나 분양권이면 250만', () => {
    const multi = tax({ salePrice: 25 * EOK, oneHouse: false, saleDate: '2027-01-01' })
    assert.deepEqual([multi.basicDeduction, multi.ltsdTable, multi.ltsdRate, multi.totalTax], [2_500_000, 1, 0.2, 520_228_500])
    const presale = tax({ salePrice: 25 * EOK, propertyType: 'presale', saleDate: '2027-01-01' })
    assert.deepEqual([presale.basicDeduction, presale.shortTerm, presale.totalTax], [2_500_000, 'presale', 988_350_000])
  })
  test('양도일 경계·형식 — 날짜 앞 10자리로 비교, 빈 값은 250만', () => {
    const at = (saleDate: string) => cgBasicDeductionAt({ saleDate, oneHouse: true, liveYears: 10, salePrice: 25 * EOK })
    assert.equal(at('2026-12-31'), 2_500_000)
    assert.equal(at('2027-01-01'), 25_000_000)
    assert.equal(at('2027-01-01T00:00:00'), 25_000_000)
    assert.equal(at(''), 2_500_000)
    assert.equal(cgBasicDeductionAt({ saleDate: '2027-01-01', oneHouse: true, liveYears: 10, salePrice: 0 }), 2_500_000)
  })
})

describe('capital-gains-tax 비과세·안분·장특·단기 (2026 양도)', () => {
  test('12억 이하 비과세', () => {
    const r = tax({ salePrice: 12 * EOK, acquirePrice: 8 * EOK, holdYears: 3, liveYears: 3 })
    assert.deepEqual([r.taxFree, r.totalTax], [true, 0])
  })
  test('거주 없이 보유 10년(비조정 취득) — 안분 + 표1 20%', () => {
    const r = tax({ liveYears: 0 })
    assert.deepEqual([r.taxableGain, r.ltsdTable, r.ltsdRate, r.taxBase, r.totalTax], [100_000_000, 1, 0.2, 77_500_000, 14_124_000])
  })
  test('거주요건 미충족 — 비과세 없이 전체 차익 + 표1', () => {
    const r = tax({ liveYears: 0, liveReqMet: false })
    assert.deepEqual([r.taxableGain, r.taxBase, r.computedTax, r.totalTax], [500_000_000, 397_500_000, 133_060_000, 146_366_000])
  })
  test('단기 — 1년 이상 2년 미만 60%, 1년 미만 70%', () => {
    const u2 = tax({ holdYears: 1.5, liveYears: 1.5 })
    assert.deepEqual([u2.shortTerm, u2.computedTax, u2.totalTax], ['under2', 298_500_000, 328_350_000])
    const u1 = tax({ holdYears: 0.5, liveYears: 0.5 })
    assert.deepEqual([u1.shortTerm, u1.computedTax, u1.totalTax], ['under1', 348_250_000, 383_075_000])
    // 2027 양도라도 거주 10년 미만이면 기본공제는 그대로
    assert.equal(tax({ holdYears: 1.5, liveYears: 1.5, saleDate: '2027-01-01' }).totalTax, 328_350_000)
  })
})

describe('lib/krCapitalGainsTax 2028 개편·한시 특례 표', () => {
  const dayAfter = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    const t = new Date(y, m - 1, d + 1)
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
  }
  test('양도 시기 구간이 빈틈없이 이어진다', () => {
    for (const periods of [LTSD_ONE_HOUSE_PERIODS, LTSD_OTHER_HOUSE_PERIODS]) {
      for (let i = 1; i < periods.length; i++) assert.equal(periods[i].from, dayAfter(periods[i - 1].until!))
      assert.equal(periods[periods.length - 1].until, null)
    }
    assert.deepEqual(LTSD_ONE_HOUSE_PERIODS.map(p => p.from), LTSD_OTHER_HOUSE_PERIODS.map(p => p.from))
  })
  test('1주택 거주분 + 보유분 최대는 모든 시기 80%(상세본 57쪽)', () => {
    for (const p of LTSD_ONE_HOUSE_PERIODS) assert.equal(Math.round(((p.live?.max ?? 0) + (p.hold?.max ?? 0)) * 100), 80)
    assert.deepEqual(LTSD_ONE_HOUSE_PERIODS.map(p => [p.live?.perYear, p.hold?.perYear]), [[0.04, 0.04], [0.06, 0.02], [0.08, undefined]])
  })
  test('그 밖의 주택 — 2027까지 보유 2%(30%), 2028 거주 2%(30%)·보유 1%(15%), 2029부터 거주만', () => {
    assert.deepEqual(LTSD_OTHER_HOUSE_PERIODS.map(p => [p.live?.max ?? null, p.hold?.max ?? null]), [[null, 0.3], [0.3, 0.15], [0.3, null]])
  })
  test('공제한도 2028 20억 · 2029부터 10억, 중과 완화·고령 감면 연도', () => {
    assert.deepEqual(LTSD_LIMITS.map(l => [l.from, l.amount]), [['2028-01-01', 2_000_000_000], ['2029-01-01', 1_000_000_000]])
    assert.deepEqual(MULTI_HOUSE_SURCHARGE_RELIEF.byYear.map(y => [y.year, y.two, y.threePlus]), [[2027, 0.05, 0.1], [2028, 0.1, 0.15]])
    assert.equal(ELDERLY_ONE_HOUSE_RELIEF.minAge, 60)
    assert.deepEqual(ELDERLY_ONE_HOUSE_RELIEF.byYear.map(y => [y.year, y.aged.rate, y.younger.rate]), [[2027, 0.5, 0.25], [2028, 0.3, 0.15]])
  })
})
