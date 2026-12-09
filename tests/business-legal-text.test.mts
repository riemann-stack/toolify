/* 부가세·프리랜서 종합소득세·자동차 세금·자동차 유지비·관부가세 — 문구 속 법정 수치의 단일 소스(lib) 연결 회귀 테스트 (node:test)
   실행: npx tsx --test tests/business-legal-text.test.mts
   - 페이지·계산기·문구 조각 파일에 지금의 lib 값(krVat·krIncomeTax 사업소득 신고 기준·krExpenseRates·krYellowUmbrella·
     krVehicleTax·krCustoms)을 손으로 다시 치지 않는다 — 법이 바뀌면 lib 한 파일만 고치게. 금지 문구도 lib 값으로 만든다.
   - 같은 숫자가 법정 수치가 아닌 뜻(예시 입력·수수료·시세·도구의 판단 기준)으로도 쓰이는 파일은 그 파일에서만 맨 숫자를 빼고
     법정 수치를 가리키는 꼴('부가가치율 20%'·'매년 5%'·'초과 200원'·'주세 30%'·'부가세 10%')로 막는다 — 겹치는 글자를 줄마다 적었다.
   - 인적용역 원천징수 3%·0.3%·3.3%(2027.1.1 지급분부터 2%·0.2%·2.2%)는 tests/tax-legal-text.test.mts가 막는다(여기서 다시 막지 않는다).
   (2026-12-04) */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { man, noHandTyped, pctText, rateForms, wonForms } from './legalText.mjs'
import * as VT from '../lib/krVat'
import {
  BOOKKEEPING_TAX_CREDIT, BRACKETS_2026, DEPENDENT_PARENT_MIN_AGE, FILING_PENALTY, HUMAN_SERVICE_WITHHOLDING_CHANGE, INSTALLMENT_PAYMENT,
  LOCAL_INCOME_TAX_RATIO, PENSION_CREDIT_INCOME_CUT, REFUND_CLAIM_YEARS, STANDARD_TAX_CREDIT_NON_WAGE,
} from '../lib/krIncomeTax'
import {
  PENSION_CREDIT_RATE_HIGH, PENSION_CREDIT_RATE_LOW, PENSION_SAVINGS_LIMIT, PENSION_TOTAL_LIMIT, PERSONAL_DEDUCTION, dependentIncomeRuleFor,
} from '../lib/krYearEndTax'
import {
  BOOK_REQUIRED_REVENUE, ESTIMATED_INCOME_RULES, FAITHFUL_REPORT_REVENUE, HUMAN_SERVICE_BOOK_THRESHOLD, HUMAN_SERVICE_SIMPLE_LIMIT,
  SIMPLE_EXCESS_MULTIPLIER, SIMPLE_EXCESS_THRESHOLD,
} from '../lib/krExpenseRates'
import { YELLOW_UMBRELLA_TIERS_BY_YEAR } from '../lib/krYellowUmbrella'
import * as VH from '../lib/krVehicleTax'
import * as CU from '../lib/krCustoms'
import * as VU from '../app/tools/finance/vat/vatUtils'
import * as FU from '../app/tools/finance/freelance-tax/freelanceTaxUtils'
import * as CD from '../app/tools/finance/car-tax/carTaxData'
import * as CC from '../app/tools/finance/car-cost/carCostUtils'
import * as CS from '../app/tools/life/customs/customsUtils'

/** 금액의 '억'·'천만' 꼴 — '1.5억'·'3억원'·'1억 5천만'·'4천만' (wonForms의 '1억 5,000만원'과 함께 쓴다) */
function eokForms(v: number): string[] {
  if (v < 1e8) return v % 1e7 === 0 ? [`${v / 1e7}천만`] : []
  const e = +(v / 1e8).toFixed(2), whole = Math.floor(v / 1e8), rest = v % 1e8
  const out = [`${e}억`, `${e}억원`, `${e}억 원`]
  if (rest && rest % 1e7 === 0) out.push(`${whole}억 ${rest / 1e7}천만`, `${whole}억${rest / 1e7}천만`)
  return out
}
/** 금액을 문구에 쓰는 꼴 전부 */
const krw = (v: number) => [...wonForms(v), ...eokForms(v)]
/** 코드 속 숫자 꼴 — 45_000_000 */
const codeNum = (v: number) => v.toLocaleString('en-US').replace(/,/g, '_')
/** 아주 작은 비율 — 0.0007 → '0.07%', 0.00022 → '0.022%' (pctText는 소수 둘째 자리에서 자른다) */
const finePct = (r: number) => `${+(r * 100).toFixed(4)}%`
/** 그 파일에서 다른 뜻으로 쓰이는 글자를 뺀 목록 — 빼려는 글자가 목록에 없으면 실패(목록이 바뀌면 이 줄도 다시 본다) */
function except(list: string[], ...drop: string[]): string[] {
  for (const d of drop) assert.ok(list.includes(d), `빼려는 '${d}'가 금지 목록에 없다`)
  return list.filter(b => !drop.includes(b))
}

/* ════════ 부가가치세 — lib/krVat ════════ */
const VA = VT.SIMPLIFIED_VALUE_ADDED_RATES
const vaRates = Object.values(VA) as number[]
const effOf = (r: number) => Math.round(r * VT.VAT_RATE * 1e6) / 1e6

describe('lib 값 — 부가가치세(lib/krVat)', () => {
  test('세율 10%·간이과세 1억 400만(2024.7.1~)·임대 4,800만·발급 4,800만·납부 면제 4,800만·매입 공제 0.5%', () => {
    assert.equal(VT.VAT_RATE, 0.1)
    assert.deepEqual(VT.SIMPLIFIED_TAX_LIMIT, { amount: 104_000_000, from: '2024-07-01' })
    assert.deepEqual([VT.SIMPLIFIED_RENTAL_LIMIT, VT.SIMPLIFIED_INVOICE_LIMIT.amount, VT.SIMPLIFIED_EXEMPT_LIMIT], [48_000_000, 48_000_000, 48_000_000])
    assert.equal(VT.SIMPLIFIED_INVOICE_LIMIT.from, '2021-07-01')
    assert.deepEqual(VT.SIMPLIFIED_INPUT_CREDIT, { rate: 0.005, from: '2021-07-01' })
  })
  test('업종별 부가가치율 15·20·25·30·40% (시행령 §111②)', () =>
    assert.deepEqual({ ...VA }, { retail: 0.15, manufacturing: 0.2, lodging: 0.25, construction: 0.3, finance: 0.4 }))
  test('문구 조각 — 10%·10/110·1.1·1억 400만·4,800만·0.5%', () =>
    assert.deepEqual(
      [VU.VAT_PCT, VU.VAT_FRACTION, VU.VAT_DIVISOR, VU.SIMPLIFIED_LIMIT_MAN, VU.RENTAL_LIMIT_MAN, VU.INVOICE_LIMIT_MAN, VU.EXEMPT_LIMIT_MAN, VU.INPUT_CREDIT_PCT],
      ['10%', '10/110', 1.1, '1억 400만', '4,800만', '4,800만', '4,800만', '0.5%']))
  test('간이과세 업종표 = lib 부가가치율, 실효세율 = 부가가치율 × 부가세율', () => {
    for (const r of VU.SIMPLIFIED_VAT_RATES) {
      assert.ok(vaRates.includes(r.rate), r.id)
      assert.equal(r.effective, effOf(r.rate), r.id)
    }
    assert.equal(VU.SIMPLIFIED_VAT_RATES.find(r => r.id === 'rental')?.threshold, VT.SIMPLIFIED_RENTAL_LIMIT)
  })
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 부가세 계산기', () => {
  const V = 'app/tools/finance/vat/'
  const wh: number[] = [HUMAN_SERVICE_WITHHOLDING_CHANGE.before, HUMAN_SERVICE_WITHHOLDING_CHANGE.after]
  const limits = [...new Set([VT.SIMPLIFIED_TAX_LIMIT.amount, VT.SIMPLIFIED_RENTAL_LIMIT, VT.SIMPLIFIED_INVOICE_LIMIT.amount, VT.SIMPLIFIED_EXEMPT_LIMIT])]
  const bad = [
    ...rateForms(VT.VAT_RATE), VU.VAT_FRACTION, String(VU.VAT_DIVISOR), `rate = ${VT.VAT_RATE}`, `/ ${VU.VAT_DIVISOR}`, `* ${VU.VAT_DIVISOR}`,
    ...limits.flatMap(v => [...krw(v), codeNum(v)]),
    ...rateForms(VT.SIMPLIFIED_INPUT_CREDIT.rate), String(VT.SIMPLIFIED_INPUT_CREDIT.rate),
    // 부가가치율 — 업종표 코드 꼴('rate: 0.15'·'effective: 0.015')과 문구 꼴. 결제 수수료 표(PAYMENT_FEES)의 'rate: 0.20'·'0.30'은 세율이 아니다
    ...vaRates.flatMap(r => [...rateForms(r), `부가가치율 ${pctText(r)}`, `부가가치율(${pctText(r)})`, `rate: ${r}`, `effective: ${effOf(r)}`, `effective: ${effOf(r).toFixed(3)}`]),
    ...vaRates.filter(r => !VU.PAYMENT_FEES.some(f => f.rate === r)).map(r => `rate: ${r.toFixed(2)}`),
    // 실효세율 1.5·2.5·4% — 2%·3%는 인적용역 원천징수율과 같은 글자라 tax-legal-text가 막는다
    ...vaRates.map(effOf).filter(e => !wh.includes(e)).flatMap(rateForms),
  ]
  // 페이지 '수수료 20% 플랫폼'·'네이버페이 2.5%'(예시 가정), 계산기 '매입 많음 (40%+)'(판단 기준), vatUtils 크몽 20%·탈잉 15~30%·네이버페이 2.5%(수수료)
  noHandTyped([`${V}page.tsx`], except(bad, '20%', '2.5%'))
  noHandTyped([`${V}VatClient.tsx`], except(bad, '40%'))
  noHandTyped([`${V}vatUtils.ts`], except(bad, '20%', '30%', '2.5%'))
})

/* ════════ 종합소득세(사업소득) — lib/krIncomeTax·krYearEndTax·krExpenseRates·krYellowUmbrella ════════ */
describe('lib 값 — 종합소득세 사업소득 신고 기준', () => {
  test('세율표 8단계 6~45%·누진공제', () =>
    assert.deepEqual(BRACKETS_2026.map(b => [b.upTo, b.rate, b.deduction]), [
      [14_000_000, 0.06, 0], [50_000_000, 0.15, 1_260_000], [88_000_000, 0.24, 5_760_000], [150_000_000, 0.35, 15_440_000],
      [300_000_000, 0.38, 19_940_000], [500_000_000, 0.4, 25_940_000], [1_000_000_000, 0.42, 35_940_000], [Infinity, 0.45, 65_940_000],
    ]))
  test('기장세액공제 20%·100만·분할납부 1,000만·2개월·가산세·경정청구 5년·직계존속 60세·연금 4,500만·표준세액공제 7만', () => {
    assert.deepEqual(BOOKKEEPING_TAX_CREDIT, { rate: 0.2, cap: 1_000_000 })
    assert.deepEqual(INSTALLMENT_PAYMENT, { over: 10_000_000, months: 2 })
    assert.deepEqual({ ...FILING_PENALTY }, {
      noFiling: 0.2, fraudNoFiling: 0.4, bookRequiredRevenueRate: 0.0007, latePaymentDaily: 0.00022, noBookkeeping: 0.2, noBookkeepingExemptBelow: 48_000_000,
    })
    assert.deepEqual([REFUND_CLAIM_YEARS, DEPENDENT_PARENT_MIN_AGE, PENSION_CREDIT_INCOME_CUT, STANDARD_TAX_CREDIT_NON_WAGE], [5, 60, 45_000_000, 70_000])
  })
  test('장부(3억·1.5억·7,500만)·성실신고(15억·7.5억·5억)·추계 1/2·3.4·2.8·인적용역 4,000만·1.4·3,600만', () => {
    assert.deepEqual({ ...BOOK_REQUIRED_REVENUE }, { trade: 300_000_000, manufacturing: 150_000_000, service: 75_000_000 })
    assert.deepEqual({ ...FAITHFUL_REPORT_REVENUE }, { trade: 1_500_000_000, manufacturing: 750_000_000, service: 500_000_000 })
    assert.deepEqual({ ...ESTIMATED_INCOME_RULES }, { bookRequiredBaseRateFactor: 0.5, multiplierBookRequired: 3.4, multiplierSimpleBook: 2.8 })
    assert.deepEqual([SIMPLE_EXCESS_THRESHOLD, SIMPLE_EXCESS_MULTIPLIER, HUMAN_SERVICE_SIMPLE_LIMIT, HUMAN_SERVICE_BOOK_THRESHOLD], [40_000_000, 1.4, 36_000_000, 75_000_000])
  })
  test('노란우산 소득공제 한도표 — 2024년 500·300·200만, 2025년~ 600·500·400·200만', () =>
    assert.deepEqual(
      Object.fromEntries(Object.entries(YELLOW_UMBRELLA_TIERS_BY_YEAR).map(([y, t]) => [y, t.map(x => [x.upTo, x.limit])])),
      {
        2024: [[40_000_000, 5_000_000], [100_000_000, 3_000_000], [Infinity, 2_000_000]],
        2025: [[40_000_000, 6_000_000], [60_000_000, 5_000_000], [100_000_000, 4_000_000], [Infinity, 2_000_000]],
      }))
  test('문구 조각 — 150만·600만·7만·4,000만·100만·10%·1/2·16.5%·13.2%', () => {
    assert.deepEqual(
      [FU.PERSONAL_DEDUCTION_MAN, FU.PENSION_LIMIT_MAN, FU.STANDARD_CREDIT_MAN, FU.EXCESS_THRESHOLD_MAN, FU.DEPENDENT_INCOME_LIMIT_MAN, FU.LOCAL_TAX_PCT, FU.BOOK_REQ_BASE_FRACTION],
      ['150만', '600만', '7만', '4,000만', '100만', '10%', '1/2'])
    assert.deepEqual(FU.PENSION_CREDIT_TOTAL, { high: 0.165, low: 0.132 })
    assert.deepEqual([FU.pensionCreditPct(PENSION_CREDIT_INCOME_CUT), FU.pensionCreditPct(PENSION_CREDIT_INCOME_CUT + 1)], ['16.5%', '13.2%'])
  })
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 프리랜서 종합소득세 계산기', () => {
  const F = 'app/tools/finance/freelance-tax/'
  const yu = Object.values(YELLOW_UMBRELLA_TIERS_BY_YEAR).flat()
  // 100만(기장세액공제 한도·부양가족 소득요건)은 '매출이 100만 원 늘면' 같은 예시와 겹쳐 한도·이하 꼴만 막는다
  const hundred = [...new Set([BOOKKEEPING_TAX_CREDIT.cap, dependentIncomeRuleFor(FU.FREELANCE_TAX_YEAR).incomeLimit])].flatMap(v => [
    `${man(v)}만원 이하`, `${man(v)}만 원 이하`, `${man(v)}만 이하`, `${man(v)}만원 한도`, `${man(v)}만 원 한도`, `한도 ${man(v)}만`, `${v.toLocaleString('ko-KR')}원`,
  ])
  const won = [...new Set([
    ...BRACKETS_2026.map(b => b.upTo).filter(Number.isFinite), ...BRACKETS_2026.map(b => b.deduction).filter(d => d > 0),
    PERSONAL_DEDUCTION, STANDARD_TAX_CREDIT_NON_WAGE, INSTALLMENT_PAYMENT.over, FILING_PENALTY.noBookkeepingExemptBelow,
    PENSION_CREDIT_INCOME_CUT, PENSION_SAVINGS_LIMIT, PENSION_TOTAL_LIMIT,
    ...Object.values(BOOK_REQUIRED_REVENUE), ...Object.values(FAITHFUL_REPORT_REVENUE),
    SIMPLE_EXCESS_THRESHOLD, HUMAN_SERVICE_SIMPLE_LIMIT, HUMAN_SERVICE_BOOK_THRESHOLD,
    ...yu.map(t => t.upTo).filter(Number.isFinite), ...yu.map(t => t.limit),
  ])]
  const rates = [...new Set([
    ...BRACKETS_2026.map(b => b.rate), BOOKKEEPING_TAX_CREDIT.rate, FILING_PENALTY.noFiling, FILING_PENALTY.fraudNoFiling, FILING_PENALTY.noBookkeeping,
    LOCAL_INCOME_TAX_RATIO, PENSION_CREDIT_RATE_HIGH, PENSION_CREDIT_RATE_LOW, FU.PENSION_CREDIT_TOTAL.high, FU.PENSION_CREDIT_TOTAL.low,
  ])]
  const bad = (amounts: number[]) => [
    ...amounts.flatMap(krw), ...rates.flatMap(rateForms), ...hundred,
    finePct(FILING_PENALTY.bookRequiredRevenueRate), finePct(FILING_PENALTY.latePaymentDaily),
    `${BRACKETS_2026.length}단계`, `${INSTALLMENT_PAYMENT.months}개월`, `${DEPENDENT_PARENT_MIN_AGE}세`,
    `${REFUND_CLAIM_YEARS}년 이내`, `${REFUND_CLAIM_YEARS}년 안에`, `기준경비율의 ${FU.BOOK_REQ_BASE_FRACTION}`,
    String(ESTIMATED_INCOME_RULES.multiplierBookRequired), String(ESTIMATED_INCOME_RULES.multiplierSimpleBook), String(SIMPLE_EXCESS_MULTIPLIER),
    ...[PENSION_CREDIT_INCOME_CUT, PERSONAL_DEDUCTION].map(codeNum),
  ]
  noHandTyped([`${F}page.tsx`, `${F}freelanceTaxUtils.ts`], bad(won))
  // 계산기의 매출 빠른 선택 칩(5,000만원·1억원·1.5억원)은 예시 입력이라 그 세 금액은 계산기 파일에서 빼고 본다
  const chips = [50_000_000, 100_000_000, 150_000_000]
  for (const c of chips) assert.ok(won.includes(c), `칩 금액 ${c}가 금지 금액 목록에 없다`)
  noHandTyped([`${F}FreelanceTaxClient.tsx`], bad(won.filter(v => !chips.includes(v))))
})

/* ════════ 자동차세·취득세 — lib/krVehicleTax ════════ */
const AGE = VH.CAR_TAX_AGE_DISCOUNT
const NB = VH.CAR_TAX_PER_CC_NON_BUSINESS
const PREPAY_MONTHS = [1, 3, 6, 9] as const
const ccText = (cc: number) => `${cc.toLocaleString('ko-KR')}cc`

describe('lib 값 — 자동차세·취득세(lib/krVehicleTax)', () => {
  test('cc당 세액(비영업 80·140·200원, 영업 18·18·19·19·24원)·전기차 10만·지방교육세 30%·차령 경감 3년차 5%씩 최대 50%', () => {
    assert.deepEqual(NB.map(b => [b.ccMax, b.perCc]), [[1000, 80], [1600, 140], [Infinity, 200]])
    assert.deepEqual(VH.CAR_TAX_PER_CC_BUSINESS.map(b => [b.ccMax, b.perCc]), [[1000, 18], [1600, 18], [2000, 19], [2500, 19], [Infinity, 24]])
    assert.deepEqual([VH.EV_ANNUAL_TAX, VH.EDU_TAX_RATE], [100_000, 0.3])
    assert.deepEqual({ ...AGE }, { fromAge: 3, perYear: 0.05, capAge: 12, max: 0.5 })
  })
  test('연납 — 이자율 5%, 1월 334/365(4.58%)·3월 275/365(3.77%)·6월 2.50%·9월 1.25% (지방세법 §128③, 평년 2026·2027)', () => {
    assert.equal(VH.PREPAY_INTEREST_RATE, 0.05)
    for (const y of [2026, 2027]) {
      assert.deepEqual(PREPAY_MONTHS.map(m => +(VH.prepayDiscountRate(m, y) * 100).toFixed(2)), [4.58, 3.77, 2.5, 1.25])
      assert.equal(VH.ANNUAL_PREPAY_DISCOUNT, Math.round(VH.prepayDiscountRate(1, y) * 1e4) / 1e4)
    }
    // 윤년 2028 — 1월 335/366, 3월 275/366: 1월은 반올림하면 같은 4.58%
    assert.deepEqual(PREPAY_MONTHS.map(m => +(VH.prepayDiscountRate(m, 2028) * 100).toFixed(2)), [4.58, 3.76, 2.5, 1.25])
  })
  test('취득세율·감면 한도·요건·서울 도시철도채권 비율', () => {
    assert.deepEqual({ ...VH.ACQUISITION_TAX_RATES }, { normal: 0.07, light: 0.04, business: 0.04, ev: 0.07, hybrid: 0.07 })
    assert.deepEqual([VH.EV_TAX_CAP, VH.LIGHT_TAX_CAP, VH.MULTI_CHILD_TAX_CAP, VH.TWO_CHILD_TAX_RATE, VH.TWO_CHILD_TAX_CAP], [1_400_000, 750_000, 1_400_000, 0.5, 700_000])
    assert.deepEqual({ ...VH.MULTI_CHILD_RELIEF }, { childUnderAge: 18, cappedMaxSeats: 6, until: '2027-12-31' })
    assert.deepEqual({ ...VH.LIGHT_CAR_FUEL_REFUND }, { annualCap: 300_000, until: '2026-12-31' })
    assert.deepEqual([VH.LIGHT_CAR_CC_UNDER, VH.DISABLED_CAR_RELIEF.maxCc], [1000, 2000])
    assert.deepEqual(VH.SEOUL_BOND_TIERS.map(t => [t.ccUnder, t.rate]), [[1600, 0.09], [2000, 0.12], [Infinity, 0.2]])
  })
  test('문구 조각 — 자동차 세금(4.6%·5%·30%·50%·차령 단계)·자동차 유지비(cc당 세액·13만·차령)', () => {
    assert.deepEqual([CD.PREPAY_PCT, CD.PREPAY_INTEREST_PCT, CD.EDU_TAX_PCT, CD.AGE_DISCOUNT_MAX_PCT, CD.AGE_DISCOUNT_STEPS],
      ['4.6%', '5%', '30%', '50%', '3년 5% · 4년 10% · … · 12년 이상 50%'])
    assert.deepEqual([CC.EDU_TAX_PCT, CC.PER_CC_SLASH, CC.AGE_FROM, CC.AGE_STEP_PCT, CC.AGE_MAX_PCT, CC.AGE_CAP], ['30%', '80/140/200', 3, '5%', '50%', 12])
    assert.equal(CC.perCcText(' · '), '1,000cc 이하 80원 · 1,600cc 이하 140원 · 1,600cc 초과 200원')
    assert.equal(CC.perCcText(' / ', true), '1,000cc 이하 80원 / 1,600cc 이하 140원 / 초과 200원')
    assert.deepEqual([CC.EV_AUTO_TAX, CC.taxManText(CC.EV_AUTO_TAX), CC.autoTaxYearlyForCC(2000)], [130_000, '13만', 520_000])
  })
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 자동차 세금 계산기', () => {
  const T = 'app/tools/finance/car-tax/'
  const evWithEdu = Math.round(VH.EV_ANNUAL_TAX * (1 + VH.EDU_TAX_RATE))
  const prepay = PREPAY_MONTHS.map(m => VH.prepayDiscountRate(m, VH.VEHICLE_TAX_RULES_YEAR))
  const bond = VH.SEOUL_BOND_TIERS
  const bad = [
    ...[...new Set([...NB, ...VH.CAR_TAX_PER_CC_BUSINESS].map(b => `${b.perCc}원`))], CC.PER_CC_SLASH,
    ...rateForms(VH.EDU_TAX_RATE), ...wonForms(evWithEdu),
    ...rateForms(AGE.perYear), ...rateForms(AGE.max), `${AGE.fromAge}년차`, `${AGE.capAge}년 이상`,
    ...rateForms(VH.PREPAY_INTEREST_RATE), ...rateForms(VH.ANNUAL_PREPAY_DISCOUNT),
    ...prepay.flatMap(r => [pctText(r), `${(r * 100).toFixed(2)}%`, `${(r * 100).toFixed(1)}%`]),
    ...[...new Set(Object.values(VH.ACQUISITION_TAX_RATES))].flatMap(rateForms),
    ...[...new Set([VH.EV_TAX_CAP, VH.LIGHT_TAX_CAP, VH.MULTI_CHILD_TAX_CAP, VH.TWO_CHILD_TAX_CAP, VH.LIGHT_CAR_FUEL_REFUND.annualCap])].flatMap(wonForms),
    ...rateForms(VH.TWO_CHILD_TAX_RATE), `${VH.MULTI_CHILD_RELIEF.childUnderAge}세`, `${VH.MULTI_CHILD_RELIEF.cappedMaxSeats}인승`,
    `${ccText(VH.LIGHT_CAR_CC_UNDER)} 미만`, `${VH.LIGHT_CAR_CC_UNDER}cc`, `${ccText(VH.DISABLED_CAR_RELIEF.maxCc)} 이하`,
    ...bond.flatMap(t => rateForms(t.rate)),
    ...bond.filter(t => Number.isFinite(t.ccUnder)).map(t => `${ccText(t.ccUnder)} 미만`), `${ccText(bond[bond.length - 2].ccUnder)} 이상`,
    ...rateForms(VT.VAT_RATE), String(1 + VT.VAT_RATE),
  ]
  const ev = VH.EV_ANNUAL_TAX
  noHandTyped([`${T}page.tsx`, `${T}CarTaxClient.tsx`], [...bad, ...wonForms(ev)])
  // carTaxData 절약 팁의 '연 10만원+ 차이'(어림값)와 겹쳐 전기차 본세 10만은 정액·본세 꼴로 막는다
  noHandTyped([`${T}carTaxData.ts`], [...bad, `${ev.toLocaleString('ko-KR')}원`, `정액 ${man(ev)}만`, `전기차 ${man(ev)}만`, `${man(ev)}만원 (본세)`])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 자동차 유지비 계산기', () => {
  const O = 'app/tools/finance/car-cost/'
  const top = NB[NB.length - 1].perCc
  const bad = [
    ...NB.slice(0, -1).map(b => `${b.perCc}원`), `초과 ${top}원`, CC.PER_CC_SLASH,
    ...rateForms(VH.EDU_TAX_RATE), ...wonForms(CC.EV_AUTO_TAX),
    // 도움말의 배기량별 예시 세액(1,000·1,600·2,000·3,000cc)과 차종 비교 기본값은 계산 함수 값으로
    ...[1000, 1600, 2000, 3000].map(cc => CC.taxManText(CC.autoTaxYearlyForCC(cc))),
    `carTaxYearly: ${codeNum(CC.EV_AUTO_TAX)}`, `carTaxYearly: ${codeNum(CC.autoTaxYearlyForCC(2000))}`,
    `${AGE.fromAge}년차`, `${AGE.capAge}년 이상`, ...rateForms(AGE.max),
    `매년 ${pctText(AGE.perYear)}`, `${pctText(AGE.perYear)}씩`, `${pctText(AGE.perYear)} 경감`, `공제율 ${pctText(VH.PREPAY_INTEREST_RATE)}`,
    ...rateForms(VH.ANNUAL_PREPAY_DISCOUNT),
  ]
  noHandTyped([`${O}page.tsx`], bad)
  // 페이지의 '할부 연 5%'(구매 방식 비교 예시 금리)와 계산기의 '완속 약 200원'(충전 단가 시세)은 그 파일에서만 맨 숫자를 뺀다
  noHandTyped([`${O}CarCostClient.tsx`], [...bad, ...rateForms(AGE.perYear)])
  noHandTyped([`${O}carCostUtils.ts`], [...bad, ...rateForms(AGE.perYear), `${top}원`])
})

/* ════════ 관부가세 — lib/krCustoms ════════ */
const DUTY = CU.CUSTOMS_ITEM_DUTY_RATE_PCT

describe('lib 값 — 관부가세(lib/krCustoms)', () => {
  test('면세 한도 $150·미국 목록통관 $200·수입 부가세 = 부가세율·개소세·주세·교육세·주류 1병·반품 환급 6개월·200만원', () => {
    assert.deepEqual([CU.DUTY_FREE_LIMIT_USD, CU.US_LIST_CLEARANCE_LIMIT_USD, CU.NON_LISTED_DUTY_FREE_LIMIT_USD], [150, 200, 150])
    assert.equal(CU.IMPORT_VAT_RATE, VT.VAT_RATE)
    assert.deepEqual([{ ...CU.LUXURY_EXCISE }, { ...CU.JEWELRY_EXCISE }], [{ threshold: 2_000_000, rate: 20 }, { threshold: 5_000_000, rate: 20 }])
    assert.deepEqual([CU.EXCISE_EDU_TAX_RATIO, CU.WINE_LIQUOR_TAX_PCT, CU.LIQUOR_EDU_TAX_RATIO], [0.3, 30, 0.1])
    assert.deepEqual({ ...CU.LIQUOR_DUTY_EXEMPT }, { bottles: 1, maxLiters: 1, maxUsd: 150 })
    assert.deepEqual({ ...CU.SELF_USE_REEXPORT_REFUND }, { months: 6, noDeclarationMaxKrw: 2_000_000 })
  })
  test('품목 관세율(간이값) — 의류·신발 13·가방 8·화장품 6.5·ITA·콘솔 0·치즈 36·와인 15', () =>
    assert.deepEqual(
      [DUTY.cloth_knit, DUTY.cloth_woven, DUTY.shoe_leather, DUTY.bag, DUTY.cosmetic, DUTY.laptop, DUTY.phone, DUTY.console, DUTY.toy, DUTY.cheese, DUTY.wine],
      [13, 13, 13, 8, 6.5, 0, 0, 0, 8, 36, 15]))
  test('문구 조각 — 10%·1병(1L 이하)·30%·개소세 기준', () =>
    assert.deepEqual(
      [CS.VAT_PCT, CS.LIQUOR_QTY, CS.ratioPct(CU.EXCISE_EDU_TAX_RATIO), CS.exciseText(CU.LUXURY_EXCISE), CS.exciseText(CU.JEWELRY_EXCISE, '개별소비세')],
      ['10%', '1병(1L 이하)', '30%', '1개당 200만원 초과분 개소세 20%', '1개당 500만원 초과분 개별소비세 20%']))
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 관부가세 계산기', () => {
  const C = 'app/tools/life/customs/'
  const usd = [...new Set([CU.DUTY_FREE_LIMIT_USD, CU.US_LIST_CLEARANCE_LIMIT_USD, CU.NON_LISTED_DUTY_FREE_LIMIT_USD, CU.LIQUOR_DUTY_EXEMPT.maxUsd])]
  const vat = pctText(CU.IMPORT_VAT_RATE)
  const thirty = [...new Set([pctText(CU.EXCISE_EDU_TAX_RATIO), `${CU.WINE_LIQUOR_TAX_PCT}%`])]
  const R = CU.SELF_USE_REEXPORT_REFUND
  // 관세율 8%는 TV·교환렌즈·콘솔 기본세율(이 표에 없는 품목 번호) 안내에도 쓰여 맨 숫자를 막지 않고, 0%는 '관세 0%' 꼴로만
  const dutyPcts = [...new Set(Object.values(DUTY) as number[])].filter(r => r !== 0 && r !== 8).map(r => `${r}%`)
  const bad = [
    ...usd.flatMap(v => [`$${v}`, `${v}달러`, `${v} 달러`, `USD ${v}`, `미화 ${v}`]),
    ...[CU.LUXURY_EXCISE, CU.JEWELRY_EXCISE].flatMap(e => [...wonForms(e.threshold), `${e.rate}%`, `개소세 ${e.rate}%`, `개별소비세 ${e.rate}%`]),
    ...wonForms(R.noDeclarationMaxKrw), `${R.months}개월 안에`, `${R.months}개월 이내`,
    `부가세 ${vat}`, `부가세 (${vat})`, `부가세(${vat})`, `부가세만 ${vat}`, `주세의 ${pctText(CU.LIQUOR_EDU_TAX_RATIO)}`, `주세액의 ${pctText(CU.LIQUOR_EDU_TAX_RATIO)}`,
    ...thirty.flatMap(p => [`주세 ${p}`, `주세율 ${p}`, `개소세의 ${p}`, `개별소비세의 ${p}`, `개소세액의 ${p}`]),
    CS.LIQUOR_QTY, `${CU.LIQUOR_DUTY_EXEMPT.maxLiters}L 이하`,
    ...dutyPcts, '관세 0%', '관세율 0%',
  ]
  noHandTyped([`${C}page.tsx`], [...bad, vat, ...thirty])
  // 계산기의 '±5~10% 환율 변동'(경고 기준), 품목 메모의 '가공식품 8~30%'(관세율 범위)는 그 파일에서만 맨 숫자를 뺀다
  noHandTyped([`${C}CustomsClient.tsx`], [...bad, ...thirty])
  noHandTyped([`${C}customsUtils.ts`], [...bad, vat])
})
