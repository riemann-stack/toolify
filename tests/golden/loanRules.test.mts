/* 골든 테스트 — 주택담보대출 규제 (lib/krLoanRules.ts + finance/auction 래퍼), 금액 단위 만원
   근거: 10·15 주택시장 안정화 대책(2025.10.16 시행) — 규제지역 LTV 무주택 40%·유주택 0%(생애최초 70%),
         수도권·규제지역 주담대 상한 시가 15억↓ 6억 / 25억↓ 4억 / 초과 2억, 스트레스 금리 하한 3%p.
         비규제지역 LTV 70% (다주택·주택임대·매매사업자 60%). 은행권 DSR 40%.
   [손계산 — calcLoan] 낙찰가 5억(50,000만) · LTV 70% · 연 4% · 30년 · 연소득 6,000만 · 기존 상환 0
     LTV 한도 35,000만 / DSR: 월 200만(6,000 × 0.4 ÷ 12) 상환 가능 → 4%·360개월 역산 ≈ 41,892.3만 → LTV가 한도 */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import * as rules from '../../lib/krLoanRules'
import * as auction from '../../app/tools/finance/auction/auctionUtils'
import * as dsr from '../../app/tools/finance/dsr/dsrUtils'

describe('규제 수치', () => {
  test('LTV·스트레스·DSR 상수', () => {
    assert.deepEqual(
      [rules.LTV_NON_REGULATED, rules.LTV_NON_REGULATED_MULTI, rules.LTV_REGULATED_NO_HOME, rules.LTV_REGULATED_HAS_HOME, rules.LTV_REGULATED_FIRST_TIME],
      [70, 60, 40, 0, 70],
    )
    assert.deepEqual([rules.STRESS_RATE_REGULATED, rules.STRESS_RATE_DEFAULT], [3.0, 1.5])
    assert.equal(rules.DSR_LIMIT_RATIO, 0.4)
  })
  test('auction 재수출 = lib 값', () => {
    for (const k of ['LTV_NON_REGULATED', 'LTV_NON_REGULATED_MULTI', 'LTV_REGULATED_NO_HOME', 'LTV_REGULATED_HAS_HOME', 'STRESS_RATE_REGULATED', 'STRESS_RATE_DEFAULT'] as const) {
      assert.equal(auction[k], rules[k], k)
    }
  })
})

describe('recommendLtv', () => {
  test('비규제: 무주택·1주택 70 / 2주택↑·사업자 60', () => {
    const f = (homesOwned: number, business = false) => rules.recommendLtv({ regulated: false, homesOwned, business })
    assert.deepEqual([f(0), f(1), f(2), f(3), f(0, true)], [70, 70, 60, 60, 60])
  })
  test('규제: 무주택 40 / 유주택·사업자 0', () => {
    const f = (homesOwned: number, business = false) => rules.recommendLtv({ regulated: true, homesOwned, business })
    assert.deepEqual([f(0), f(1), f(2), f(0, true)], [40, 0, 0, 0])
  })
  test('auction 지역·명의 래퍼', () => {
    assert.deepEqual((['live1', 'own1', 'multi2', 'multi3', 'corp'] as const).map(o => auction.recommendLtv('normal', o)), [70, 70, 60, 60, 60])
    for (const region of ['adjusted', 'speculative'] as const) {
      assert.deepEqual((['live1', 'own1', 'multi2', 'multi3', 'corp'] as const).map(o => auction.recommendLtv(region, o)), [40, 0, 0, 0, 0], region)
    }
  })
})

describe('스트레스 금리·주담대 상한', () => {
  test('recommendStressRate', () => {
    assert.equal(rules.recommendStressRate(true), 3)
    assert.equal(rules.recommendStressRate(false), 1.5)
    assert.equal(auction.recommendStressRate('normal'), 1.5)
    assert.equal(auction.recommendStressRate('adjusted'), 3)
  })
  test('금액 상한 경계: 15억 6억 / 15억+ 4억 / 25억 4억 / 25억+ 2억', () => {
    assert.deepEqual([0, 150_000, 150_000.01, 250_000, 250_000.01, 1e9].map(rules.mortgagePriceCapMan), [60_000, 60_000, 40_000, 40_000, 20_000, 20_000])
    assert.equal(rules.mortgagePriceCapMan(NaN), 20_000)
  })
  test('비규제지역은 상한 없음', () => {
    assert.equal(rules.mortgageCapMan(300_000, false), Infinity)
    assert.equal(rules.mortgageCapMan(300_000, true), 20_000)
    assert.equal(auction.mortgageCapMan(300_000, 'normal'), Infinity)
    assert.equal(auction.mortgageCapMan(160_000, 'speculative'), 40_000)
  })
})

describe('auction calcLoan — DSR 40%', () => {
  test('LTV가 한도인 경우', () => {
    const r = auction.calcLoan(50_000, 55_000, 70, 4, 30, 6_000, 0)
    assert.equal(r.ltvLimit, 35_000)
    assert.ok(Math.abs(r.dsrLimit - 41_892.3) < 0.1, String(r.dsrLimit))
    assert.equal(r.loanAmount, 35_000)
    assert.equal(r.capacityType, 'ltv')
    assert.equal(r.ownEquity, 20_000)
  })
  test('DSR 월 상환 가능액 = 연소득 × 40% ÷ 12 − 기존 상환 (금리 0이면 × 개월 수)', () => {
    const r = auction.calcLoan(100_000, 100_000, 70, 0, 10, 6_000, 50)
    assert.equal(r.dsrLimit, (6_000 * 0.4 / 12 - 50) * 120)   // 150 × 120 = 18,000
    assert.equal(r.capacityType, 'dsr')
  })
  test('규제지역 상한이 가장 작으면 cap', () => {
    const r = auction.calcLoan(200_000, 200_000, 40, 4, 30, 50_000, 0, auction.mortgageCapMan(200_000, 'adjusted'))
    assert.equal(r.loanAmount, 40_000)
    assert.equal(r.capacityType, 'cap')
  })
  test('스트레스 금리는 DSR 역산만 낮춘다 (월 상환은 원래 금리)', () => {
    const base = auction.calcLoan(100_000, 100_000, 70, 4, 30, 6_000, 0)
    const stress = auction.calcLoan(100_000, 100_000, 70, 4, 30, 6_000, 0, Infinity, 3)
    assert.ok(stress.dsrLimit < base.dsrLimit)
    assert.ok(Math.abs(stress.monthlyPayment - auction.monthlyPayment(stress.loanAmount, 4, 30)) < 1e-9)
  })
})

/* 스트레스 DSR — 금리 유형별 적용비율 (금융위원회 공고 제2026-362호 2026.6.18 표, 「스트레스 DSR 도입방안」 2023.12.27)
   [손계산] 비중 = 고정기간(금리변동주기) ÷ 만기. 3단계 혼합 80/60/40·주기 40/30/20, 1·2단계 혼합 60/40/20·주기 30/20/10
     (30% 미만 / 30~50% / 50~70%), 70% 이상 미적용, 고정기간 5년 미만은 변동형처럼 100%.
     만기 30년: 5년 = 16.7%(30% 미만), 9년 = 30%(30~50%), 15년 = 50%(50~70%), 21년 = 70%(미적용) — 도입방안 예시 '5~9년·9~15년·15~21년'.
   가산금리 = 기준 스트레스 금리 × 단계 적용률 × 유형 비율:
     3단계 혼합 1.5 × 100% × 80% = 1.2%p · 3단계 주기(수도권 3.0) 3.0 × 100% × 40% = 1.2%p
     2단계(지방 주담대 유예) 혼합 1.5 × 50% × 60% = 0.45%p · 주기 1.5 × 50% × 30% = 0.225%p */

describe('스트레스 DSR 금리 유형 적용비율', () => {
  test('비중 구간 경계 — 만기 30년', () => {
    const f = (t: 'mixed' | 'periodic', ph: 1 | 2 | 3, fy: number, ty = 30) => rules.stressRateTypeRatio(t, ph, fy, ty)
    assert.deepEqual([5, 8, 9, 14, 15, 20, 21, 30].map(y => f('mixed', 3, y)), [0.8, 0.8, 0.6, 0.6, 0.4, 0.4, 0, 0])
    assert.deepEqual([5, 8, 9, 14, 15, 20, 21, 30].map(y => f('periodic', 3, y)), [0.4, 0.4, 0.3, 0.3, 0.2, 0.2, 0, 0])
    assert.deepEqual([5, 9, 15, 21].map(y => f('mixed', 2, y)), [0.6, 0.4, 0.2, 0])
    assert.deepEqual([5, 9, 15, 21].map(y => f('periodic', 1, y)), [0.3, 0.2, 0.1, 0])
  })
  test('고정기간 5년 미만은 100%, 만기 40년·5년 주기는 30% 미만', () => {
    assert.equal(rules.stressRateTypeRatio('mixed', 3, 4, 30), 1)
    assert.equal(rules.stressRateTypeRatio('periodic', 2, 4.9, 40), 1)
    assert.equal(rules.stressRateTypeRatio('periodic', 3, 5, 40), 0.4)
    assert.equal(rules.stressRateTypeRatio('mixed', 3, 5, 0), 1)
  })
  test('계산기 유형율 = 보통 상품 구간(30% 미만) — 3단계 80/40, 1·2단계 60/30', () => {
    const p = (id: 1 | 2 | 3) => dsr.STRESS_PHASES.find(x => x.id === id)!
    assert.deepEqual((['variable', 'mixed', 'periodic', 'fixed'] as const).map(t => dsr.rateTypeFactor(t, 3)), [1, 0.8, 0.4, 0])
    assert.deepEqual((['variable', 'mixed', 'periodic', 'fixed'] as const).map(t => dsr.rateTypeFactor(t, 2)), [1, 0.6, 0.3, 0])
    const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-12, `${a} ≠ ${b}`)
    near(dsr.appliedStressRate(1.5, p(3), 'mixed'), 1.2)
    near(dsr.appliedStressRate(3.0, p(3), 'periodic'), 1.2)
    near(dsr.appliedStressRate(3.0, p(3), 'variable'), 3.0)
    near(dsr.appliedStressRate(1.5, p(2), 'mixed'), 0.45)
    near(dsr.appliedStressRate(1.5, p(2), 'periodic'), 0.225)
    near(dsr.appliedStressRate(1.5, p(1), 'mixed'), 0.225)
    assert.equal(dsr.appliedStressRate(3.0, p(3), 'fixed'), 0)
  })
})
