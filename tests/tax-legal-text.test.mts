/* 주택 보유세·배당·연봉·연말정산·프리랜서 원천징수·양도세 — 문구 속 법정 수치의 단일 소스(lib) 연결 회귀 테스트 (node:test)
   실행: npx tsx --test tests/tax-legal-text.test.mts
   - 페이지·계산기·문구 조각 파일에 지금의 lib 값을 손으로 다시 치지 않는다(법이 바뀌면 lib 한 파일만 고치게).
     금지 문구도 lib 값으로 만든다 — 값이 바뀌면 바뀐 값이 금지된다.
   - 여러 곳에서 같이 쓰는 문구 조각(*Utils.ts)은 lib 표에서 만든다.
   DSR·카드 할부는 tests/loan-legal-text.test.mts. (2026-12-03)
   2026.12.2 국회 통과 세법 개정(2027년부터 바뀌는 월세 한도·청년 공제율·부양가족 소득요건·카드 추가한도·종부세)도
   같은 방식으로 막는다 — 새 값은 연도 키 표(rentLimitFor·dependentIncomeRuleFor·COMP_REFORM·COMP_RATE_SCHEDULE)에서. (2026-12-04) */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  COMP_CREDIT_CAP, COMP_DEDUCT_GENERAL, COMP_DEDUCT_ONEHOUSE, COMP_ELDER_STEPS, COMP_FMV_RATIO, COMP_GENERAL_BANDS, COMP_HEAVY_BANDS,
  COMP_LONGHOLD_STEPS, COMP_RATE_SCHEDULE, COMP_REFORM, COMP_RURAL_RATE, HOLDING_TAX_INSTALLMENT_OVER, LOCAL_EDU_RATE,
  PROP_BURDEN_CAP_STEPS, PROP_FMV_GENERAL, PROP_FMV_ONEHOUSE_STEPS, PROP_LUMP_SUM_MAX, PROP_STD_TOP_RATE, URBAN_AREA_RATE,
} from '../lib/krPropertyTax'
import {
  BURDEN_CAP_TEXT, CREDIT_CAP_TEXT, DEDUCT_GENERAL, DEDUCT_ONE, ELDER_TEXT, FMV_ONEHOUSE_RANGE, FMV_ONEHOUSE_TEXT, LONGHOLD_TEXT,
  RATE_BELOW_HEAVY, RATE_GENERAL_ABOVE, RATE_GENERAL_RANGE, RATE_HEAVY_ABOVE, RATE_HEAVY_TOP, pctText, rateText,
} from '../app/tools/finance/property-holding-tax/propertyHoldingTaxUtils'
import { ISA_ANNUAL_LIMIT, ISA_MIN_HOLD_YEARS } from '../lib/krFinancialIncomeTax'
import {
  ANNUITY_PCT, CREDIT_HIGH_PCT, CREDIT_LOW_PCT, HIGH_DIV_RATE_RANGE, HIGH_DIV_YEARS, ISA_FREE_RANGE, ISA_PCT, PENSION_AGE, TAX_ACCOUNTS, US_PCT, manEok,
} from '../app/tools/finance/dividend/dividendUtils'
import {
  HUMAN_SERVICE_WITHHOLDING_CHANGE, LOCAL_INCOME_TAX_RATIO, NONTAX_CHILDCARE_MAX_AGE, NONTAX_MEAL_MONTHLY, NONTAX_PRODUCTION_OVERTIME,
  WITHHOLDING_CHILD_AGE, humanServiceWithholdingTotalAt,
} from '../lib/krIncomeTax'
import { MONTHLY_WORK_HOURS, WORK_HOURS_WEEK } from '../lib/krInsuranceRates'
import * as Y from '../lib/krYearEndTax'
import {
  CARD_RATES_SHORT, DONATION_CUT_TEXT, MEDICAL_UNLIMITED_WHO, PENSION_RATE_TEXT, RENT_CAP_TEXT, RENT_RATE_TEXT,
} from '../app/tools/finance/year-end-tax/yearEndTaxUtils'
import {
  CG_BASIC_DEDUCTION, CG_LONG_RESIDENCE_DEDUCTION, LTSD_RESIDENCE_CREDIT, MULTI_HOUSE_SURCHARGE, MULTI_HOUSE_SURCHARGE_RELIEF,
  ltsdTable1Rate, ltsdTable2HoldRate, ltsdTable2LiveRate,
} from '../lib/krCapitalGainsTax'

/** 주석을 뺀 소스 — 주석의 설명용 숫자는 검사하지 않는다(URL의 '//'는 앞이 공백이 아니라 남는다) */
const code = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|\s)\/\/.*$/gm, '$1')
/** 다른 숫자에 붙지 않은 그 글자 — '45%'가 '145%'·'4.45%'에, '20만'이 '120만'에 걸리지 않게 */
const has = (src: string, bad: string) =>
  new RegExp(`(?<![0-9.,])${bad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![0-9])`).test(src)
const man = (v: number) => (v / 10_000).toLocaleString('ko-KR')
/** 원 금액을 문구에 쓰는 흔한 꼴 — '20만원'·'20만 원'·'20만'·'200,000원' */
const wonForms = (v: number) => [`${man(v)}만원`, `${man(v)}만 원`, `${man(v)}만`, `${v.toLocaleString('ko-KR')}원`]
/** 비율을 문구에 쓰는 흔한 꼴 — '15%'·'15.0%' */
const rateForms = (r: number) => [...new Set([pctText(r), rateText(r)])]

function noHandTyped(files: string[], bad: string[]) {
  for (const f of files) {
    test(f.split('/').slice(-2).join('/'), () => {
      const src = code(f)
      for (const b of bad) assert.ok(!has(src, b), `${f}에 '${b}' — lib 값을 보간하세요`)
    })
  }
}

const PH = '../app/tools/finance/property-holding-tax/'
const DV = '../app/tools/finance/dividend/'
const SA = '../app/tools/finance/salary/'
const YE = '../app/tools/finance/year-end-tax/'

describe('주택 보유세 — 문구 조각은 lib 표에서', () => {
  test('1주택 공정시장가액비율·세부담 상한·세액공제 구간', () => {
    assert.equal(FMV_ONEHOUSE_TEXT.split(', ').length, PROP_FMV_ONEHOUSE_STEPS.length)
    for (const s of PROP_FMV_ONEHOUSE_STEPS) assert.ok(FMV_ONEHOUSE_TEXT.includes(pctText(s.ratio)))
    for (const s of PROP_BURDEN_CAP_STEPS) assert.ok(BURDEN_CAP_TEXT.includes(pctText(s.cap)))
    for (const s of COMP_ELDER_STEPS) assert.ok(ELDER_TEXT.includes(`${s.from}세 ${pctText(s.rate)}`))
    for (const s of COMP_LONGHOLD_STEPS) assert.ok(LONGHOLD_TEXT.includes(`${s.from}년 ${pctText(s.rate)}`))
    assert.equal(CREDIT_CAP_TEXT, pctText(COMP_CREDIT_CAP))
  })
  test('종부세 공제·세율 범위', () => {
    assert.equal(DEDUCT_ONE, `${COMP_DEDUCT_ONEHOUSE / 1e8}억`)
    assert.equal(DEDUCT_GENERAL, `${COMP_DEDUCT_GENERAL / 1e8}억`)
    assert.ok(RATE_GENERAL_RANGE.endsWith(rateText(COMP_GENERAL_BANDS[COMP_GENERAL_BANDS.length - 1].rate)))
    assert.equal(RATE_HEAVY_TOP, rateText(COMP_HEAVY_BANDS[COMP_HEAVY_BANDS.length - 1].rate))
  })
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 주택 보유세', () => {
  noHandTyped([`${PH}page.tsx`, `${PH}PropertyHoldingTaxClient.tsx`, `${PH}propertyHoldingTaxUtils.ts`], [
    FMV_ONEHOUSE_TEXT, FMV_ONEHOUSE_RANGE, BURDEN_CAP_TEXT, ELDER_TEXT, LONGHOLD_TEXT,
    RATE_GENERAL_RANGE, RATE_BELOW_HEAVY, RATE_GENERAL_ABOVE, RATE_HEAVY_ABOVE,
    ...PROP_FMV_ONEHOUSE_STEPS.map(s => pctText(s.ratio)), pctText(PROP_FMV_GENERAL), pctText(COMP_FMV_RATIO),
    ...PROP_BURDEN_CAP_STEPS.map(s => pctText(s.cap)),
    ...COMP_ELDER_STEPS.map(s => pctText(s.rate)), ...COMP_LONGHOLD_STEPS.map(s => pctText(s.rate)), CREDIT_CAP_TEXT,
    ...[...COMP_GENERAL_BANDS, ...COMP_HEAVY_BANDS].map(b => rateText(b.rate)),
    pctText(PROP_STD_TOP_RATE), pctText(URBAN_AREA_RATE), pctText(LOCAL_EDU_RATE), pctText(COMP_RURAL_RATE),
    // 일반 공제 9억은 '9억 × 2채' 같은 예시와 겹쳐 공제를 말하는 꼴만 막는다
    DEDUCT_ONE, `${DEDUCT_GENERAL}원`, `${DEDUCT_GENERAL}까지`, `${DEDUCT_GENERAL}을`, `(${DEDUCT_GENERAL}`, `${DEDUCT_GENERAL})`,
    ...wonForms(PROP_LUMP_SUM_MAX), ...wonForms(HOLDING_TAX_INSTALLMENT_OVER),
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 2027년분 종부세(2026년 세법 개정)', () => {
  // 과세 대상·기본공제(14억·12억·4억 + 5억 × 사는 집 비중)·공정시장가액비율 하한 70%·세율표·세액공제 금액 한도 800만/600만·
  // 세부담 상한 150%·부득이한 사유 최장 4년 — lib COMP_REFORM·COMP_RATE_SCHEDULE에서 보간한다.
  // 4억·5억·6억·9억은 예시 금액과 겹쳐 공제를 말하는 꼴만 막는다
  const R = COMP_REFORM
  const eok = (v: number) => `${v / 100_000_000}억`
  test('lib 값 — 14억·12억·9억·70%·150%·800만/600만·4년', () => {
    assert.deepEqual(
      [R.from, R.oneHouseThreshold, R.deductOneHouseLive, R.deductOneHouseNoLive, R.otherThreshold, R.deductOtherBase, R.deductOtherLiveShare],
      ['2027-01-01', 14e8, 14e8, 12e8, 9e8, 4e8, 5e8])
    assert.deepEqual([R.deductJointLive, R.deductJointNoLive, R.fmvFloor, R.fmvPlanMultiLater, R.burdenCap], [9e8, 6e8, 0.7, 0.8, 1.5])
    assert.deepEqual(R.creditAmountCaps.map(c => [c.year, c.cap]), [[2027, 8_000_000], [2028, 6_000_000]])
    assert.equal(R.unavoidableMoveMaxYears, 4)
    assert.deepEqual(COMP_RATE_SCHEDULE.map(r => r.year), [2026, 2027, 2028])
    // 2026년 행은 계산기가 쓰는 현행 구간표와 같아야 한다
    assert.deepEqual(COMP_RATE_SCHEDULE[0].general, COMP_GENERAL_BANDS.map(b => b.rate))
    assert.deepEqual(COMP_RATE_SCHEDULE[0].heavy, COMP_HEAVY_BANDS.map(b => b.rate))
  })
  const newRates = [...new Set(COMP_RATE_SCHEDULE.flatMap(r => [...r.general, ...r.heavy]))]
  noHandTyped([`${PH}page.tsx`, `${PH}PropertyHoldingTaxClient.tsx`, `${PH}propertyHoldingTaxUtils.ts`], [
    eok(R.oneHouseThreshold), eok(R.deductOneHouseLive), eok(R.deductOneHouseNoLive),
    `${eok(R.deductOtherBase)} + ${eok(R.deductOtherLiveShare)}`, `${eok(R.deductOtherBase)}~${eok(R.deductOtherBase + R.deductOtherLiveShare)}`,
    `거주 ${eok(R.deductJointLive)}`, `비거주 ${eok(R.deductJointNoLive)}`,
    ...newRates.map(rateText), pctText(R.fmvFloor), pctText(R.fmvPlanMultiLater), pctText(R.burdenCap),
    ...R.creditAmountCaps.flatMap(c => wonForms(c.cap)), `최장 ${R.unavoidableMoveMaxYears}년`,
  ])
})

describe('배당 — 절세 계좌 비교 카드', () => {
  test('ISA 의무 가입 기간은 lib 값(일반형·서민형 같음)', () => {
    for (const id of ['isa-saving', 'isa-general']) {
      const acc = TAX_ACCOUNTS.find(a => a.id === id)
      assert.ok(acc, id)
      assert.ok(acc.cons.includes(`${ISA_MIN_HOLD_YEARS}년 의무`), `${id}: ${acc.cons}`)
    }
  })
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 배당', () => {
  // '15%'·'2,000만'은 환율 예시(±15%)·포트폴리오 금액과 겹쳐 세율·한도를 말하는 꼴만 막는다
  noHandTyped([`${DV}page.tsx`, `${DV}DividendClient.tsx`, `${DV}dividendUtils.ts`], [
    `${ISA_PCT}%`, `${ANNUITY_PCT}%`, `${CREDIT_HIGH_PCT}%`, `${CREDIT_LOW_PCT}%`, `${US_PCT.toFixed(1)}%`, `${PENSION_AGE}세`,
    ISA_FREE_RANGE, HIGH_DIV_YEARS, HIGH_DIV_RATE_RANGE, `${ISA_MIN_HOLD_YEARS}년 의무`, `연 ${manEok(ISA_ANNUAL_LIMIT)} 한도`,
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 연봉 실수령액', () => {
  const o = NONTAX_PRODUCTION_OVERTIME
  noHandTyped([`${SA}page.tsx`, `${SA}SalaryClient.tsx`, `${SA}salaryUtils.ts`], [
    ...wonForms(NONTAX_MEAL_MONTHLY), `${NONTAX_CHILDCARE_MAX_AGE}세`,
    ...wonForms(o.annualMax), ...wonForms(o.monthlyWageMax), ...wonForms(o.prevYearGrossMax),
    ...wonForms(Y.PERSONAL_DEDUCTION), `${WITHHOLDING_CHILD_AGE.min}세`, `${WITHHOLDING_CHILD_AGE.max}세`,
    ...wonForms(Y.childTaxCredit(1)), ...wonForms(Y.childTaxCredit(2)),
    `${MONTHLY_WORK_HOURS}시간`, `주 ${WORK_HOURS_WEEK}시간`,
  ])
})

describe('연말정산 — 문구 조각은 lib 값에서', () => {
  test('연금계좌·월세 공제율, 월세 총급여 상한, 기부금 문턱, 카드 공제율, 의료비 대상', () => {
    for (const r of [Y.PENSION_CREDIT_RATE_HIGH, Y.PENSION_CREDIT_RATE_LOW]) assert.ok(PENSION_RATE_TEXT.includes(pctText(r)))
    for (const r of [Y.RENT_RATE_HIGH, Y.RENT_RATE_LOW]) assert.ok(RENT_RATE_TEXT.includes(pctText(r)))
    assert.equal(RENT_CAP_TEXT, `${Y.RENT_GROSS_CAP / 10_000_000}천만`)
    assert.equal(DONATION_CUT_TEXT, `${Y.DONATION_THRESHOLD / 10_000_000}천만`)
    for (const r of [Y.CARD_RATE_CREDIT, Y.CARD_RATE_CHECK, Y.CARD_RATE_MARKET]) assert.ok(CARD_RATES_SHORT.includes(pctText(r)))
    assert.ok(MEDICAL_UNLIMITED_WHO.includes(`${Y.MEDICAL_SENIOR_AGE}세`) && MEDICAL_UNLIMITED_WHO.includes(`${Y.MEDICAL_INFANT_MAX_AGE}세`))
  })
  test('연금계좌·월세 공제율 함수 = 총급여 경계표', () => {
    const cut = Y.PENSION_CREDIT_GROSS_CUT
    assert.equal(Y.pensionAccountCreditRate(cut), Y.PENSION_CREDIT_RATE_HIGH)
    assert.equal(Y.pensionAccountCreditRate(cut + 1), Y.PENSION_CREDIT_RATE_LOW)
    assert.equal(Y.rentCreditRate(cut), Y.RENT_RATE_LOW)
    assert.equal(Y.rentCreditRate(cut + 1), Y.RENT_RATE_HIGH)
    assert.equal(Y.rentCreditRate(Y.RENT_GROSS_CAP), Y.RENT_RATE_HIGH)
    assert.equal(Y.rentCreditRate(Y.RENT_GROSS_CAP + 1), 0)
  })
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 연말정산', () => {
  const won = [
    Y.PERSONAL_DEDUCTION, Y.DEPENDENT_INCOME_LIMIT, Y.ELDERLY_ADD, Y.DISABLED_ADD, Y.CARD_LIMIT_LOW, Y.CARD_LIMIT_HIGH, Y.CARD_LOW_GROSS_CUT,
    Y.MEDICAL_OTHERS_LIMIT, Y.PENSION_SAVINGS_LIMIT, Y.PENSION_TOTAL_LIMIT, Y.PENSION_CREDIT_GROSS_CUT, Y.RENT_GROSS_CAP, Y.RENT_LIMIT,
    Y.DONATION_THRESHOLD, Y.STANDARD_TAX_CREDIT,
  ]
  const rates = [
    Y.CARD_THRESHOLD_RATE, Y.CARD_RATE_CREDIT, Y.CARD_RATE_CHECK, Y.CARD_RATE_MARKET, Y.MEDICAL_RATE, Y.MEDICAL_FLOOR_RATE,
    Y.PENSION_CREDIT_RATE_HIGH, Y.PENSION_CREDIT_RATE_LOW, Y.RENT_RATE_HIGH, Y.RENT_RATE_LOW, Y.DONATION_RATE_HIGH, Y.DONATION_RATE_LOW,
    Y.EDUCATION_RATE, Y.LOCAL_TAX_RATE,
  ]
  // 2027년 귀속(지급)부터 바뀌는 값 — 월세 한도 1,400만, 부양가족 소득요건 300만(근로소득만 750만, 지금 500만),
  // 카드 추가한도(지금 300만/200만 → 200만/100만), 전세대출 소득공제 40%·400만, 청년 월세 17%·퇴직연금 15%(15~34세)
  const reform = [
    ...Y.RENT_LIMITS.map(r => r.amount), ...Y.DEPENDENT_INCOME_RULES.flatMap(r => [r.incomeLimit, r.wageOnlyGrossLimit]),
    Y.CARD_EXTRA_LIMIT_LOW, Y.CARD_EXTRA_LIMIT_HIGH, Y.CARD_REFORM.extraLimitLow, Y.CARD_REFORM.extraLimitHigh, Y.HOUSING_RENT_LOAN.limit,
  ]
  const reformRates = [Y.RENT_YOUTH_CREDIT.rate, Y.IRP_YOUTH_CREDIT.rate, Y.CARD_RATE_CULTURE, Y.HOUSING_RENT_LOAN.rate]
  const youthAges = [Y.RENT_YOUTH_CREDIT, Y.IRP_YOUTH_CREDIT].flatMap(a => [`${a.minAge}~${a.maxAge}세`, `${a.minAge}세~${a.maxAge}세`])
  noHandTyped([`${YE}page.tsx`, `${YE}YearEndTaxClient.tsx`, `${YE}yearEndTaxUtils.ts`], [
    ...won.flatMap(wonForms), ...rates.flatMap(rateForms),
    `${Y.ELDERLY_AGE}세`, `${Y.MEDICAL_INFANT_MAX_AGE}세`, `${Y.MEDICAL_SENIOR_AGE}세`,
    PENSION_RATE_TEXT, RENT_RATE_TEXT, CARD_RATES_SHORT, MEDICAL_UNLIMITED_WHO,
    ...[...new Set(reform)].flatMap(wonForms), ...[...new Set(reformRates)].flatMap(rateForms), ...youthAges,
  ])
})

describe('2027년부터 바뀌는 연말정산·월세 값 — lib 표', () => {
  test('월세 한도·청년 공제율·부양가족 소득요건·카드 추가한도·전세대출', () => {
    assert.deepEqual([Y.rentLimitFor(2026), Y.rentLimitFor(2027), Y.rentLimitFor(2030)], [10_000_000, 14_000_000, 14_000_000])
    assert.equal(Y.RENT_LIMIT, Y.rentLimitFor(Y.YEAR_END_TAX_YEAR))
    assert.deepEqual(Y.RENT_YOUTH_CREDIT, { fromYear: 2027, untilYear: 2029, minAge: 15, maxAge: 34, rate: 0.17 })
    assert.deepEqual(Y.IRP_YOUTH_CREDIT, { fromYear: 2027, minAge: 15, maxAge: 34, rate: 0.15 })
    assert.deepEqual(Y.dependentIncomeRuleFor(2026), { fromYear: 0, incomeLimit: 1_000_000, wageOnlyGrossLimit: 5_000_000 })
    assert.deepEqual(Y.dependentIncomeRuleFor(2027), { fromYear: 2027, incomeLimit: 3_000_000, wageOnlyGrossLimit: 7_500_000 })
    assert.equal(Y.DEPENDENT_INCOME_LIMIT, Y.dependentIncomeRuleFor(Y.YEAR_END_TAX_YEAR).incomeLimit)
    assert.deepEqual(Y.CARD_REFORM, { fromYear: 2027, extraLimitLow: 2_000_000, extraLimitHigh: 1_000_000 })
    assert.deepEqual(Y.HOUSING_RENT_LOAN, { rate: 0.4, limit: 4_000_000, spouseFromYear: 2027 })
  })
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 월세·전세 비교(월세 세액공제·전세대출 소득공제)', () => {
  // 월세 한도 1,000만 → 1,400만(2027년 지급분), 공제율 17%·15%, 총급여 5,500만·8,000만, 청년 15~34세 17%,
  // 전세대출 원리금 40%·400만 — lib/krYearEndTax에서 보간한다. '34세'만은 청년 버팀목(만 19~34세)과 겹쳐 범위 꼴만 막는다
  const RJ = '../app/tools/finance/rent-jeonse/'
  const won = [...Y.RENT_LIMITS.map(r => r.amount), Y.PENSION_CREDIT_GROSS_CUT, Y.RENT_GROSS_CAP, Y.HOUSING_RENT_LOAN.limit]
  const rates = [Y.RENT_RATE_LOW, Y.RENT_RATE_HIGH, Y.RENT_YOUTH_CREDIT.rate, Y.HOUSING_RENT_LOAN.rate]
  const y = Y.RENT_YOUTH_CREDIT
  noHandTyped([`${RJ}page.tsx`, `${RJ}RentJeonseClient.tsx`, `${RJ}rentJeonseUtils.ts`], [
    ...[...new Set(won)].flatMap(wonForms), ...[...new Set(rates)].flatMap(rateForms), `${y.minAge}~${y.maxAge}세`, `${y.minAge}세~${y.maxAge}세`,
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 프리랜서·알바 원천징수(지급일 기준)', () => {
  // 2026년 지급분 3% + 0.3% = 3.3%, 2027.1.1 지급분부터 2% + 0.2% = 2.2% — 둘 다 lib/krIncomeTax에서 보간한다.
  // '0.022'는 납부지연 가산세(하루 0.022%)와 겹쳐 비율 꼴만 막는다
  const c = HUMAN_SERVICE_WITHHOLDING_CHANGE
  const tidy = (r: number) => Math.round(r * 1e6) / 1e6
  const rates = [c.before, c.after].flatMap(r => [r, tidy(r * LOCAL_INCOME_TAX_RATIO)])
  const totals = [humanServiceWithholdingTotalAt(Number(c.from.slice(0, 4)) - 1), humanServiceWithholdingTotalAt(c.from)]
  test('lib 값 — 3.3%·2.2%', () => assert.deepEqual(totals, [0.033, 0.022]))
  const bad = [...new Set([...totals, ...rates].flatMap(rateForms)), ...[...totals.filter(t => t !== 0.022), ...rates].map(String)]
  const HP = '../app/tools/finance/hourly-pay/'
  const FT = '../app/tools/finance/freelance-tax/'
  const VT = '../app/tools/finance/vat/'
  const FI = '../app/tools/finance/4-insurance/'
  noHandTyped([
    `${HP}page.tsx`, `${HP}HourlyPayClient.tsx`, `${HP}hourlyPayUtils.ts`,
    `${FT}page.tsx`, `${FT}FreelanceTaxClient.tsx`, `${FT}freelanceTaxUtils.ts`,
    `${VT}page.tsx`, `${VT}VatClient.tsx`, `${FI}page.tsx`, `${FI}FourInsuranceClient.tsx`,
    `${SA}page.tsx`, '../app/collections/_guides/business-owner.tsx',
  ], bad)
  // vatUtils의 카드 PG 수수료 '약 2.5~3.3%'는 세율이 아니라 시나리오 이름·단계 이름 꼴과 소수만 막는다
  noHandTyped([`${VT}vatUtils.ts`], [
    ...totals.map(t => `원천세 (${pctText(t)})`), ...totals.map(t => `직거래, ${pctText(t)}`), ...[...totals.filter(t => t !== 0.022), ...rates].map(String),
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 양도세 기본공제·다주택 중과(2026년 세법 개정)', () => {
  // 기본공제 250만 · 2027.1.1 이후 양도분 10년 거주 30억 이하 1주택 2,500만(늘어난 2,250만), 중과 +20%p·+30%p와
  // 2027·2028 한시 완화(+5·10%p, +10·15%p) — lib/krCapitalGainsTax에서 보간한다
  const L = CG_LONG_RESIDENCE_DEDUCTION
  test('lib 값 — 250만·2,500만·30억·10년', () =>
    assert.deepEqual([CG_BASIC_DEDUCTION, L.amount, L.maxSalePrice, L.minLiveYears], [2_500_000, 25_000_000, 3_000_000_000, 10]))
  const eokForms = (v: number) => [`${v / 100_000_000}억원`, `${v / 100_000_000}억 원`, `${v / 100_000_000}억`]
  const pp = (r: number) => `${Math.round(r * 1000) / 10}%p`
  const surcharges = [MULTI_HOUSE_SURCHARGE.two, MULTI_HOUSE_SURCHARGE.threePlus,
    ...MULTI_HOUSE_SURCHARGE_RELIEF.byYear.flatMap(y => [y.two, y.threePlus])]
  const CG = '../app/tools/finance/capital-gains-tax/'
  noHandTyped([`${CG}page.tsx`, `${CG}CapitalGainsClient.tsx`, `${CG}capitalGainsUtils.ts`], [
    ...wonForms(CG_BASIC_DEDUCTION), ...wonForms(L.amount), ...wonForms(L.amount - CG_BASIC_DEDUCTION),
    ...eokForms(L.maxSalePrice), `${L.minLiveYears}년 이상 거주`, `${L.minLiveYears}년 거주`,
    ...[...new Set(surcharges)].map(pp),
  ])
  noHandTyped(['../app/tools/finance/real-estate/page.tsx'], [...new Set(surcharges)].map(pp))
  // 장기거주 소득공제 거주기간 인정(2028.1.1 이후 양도분, 국회 수정) — 부득이 최장 4년·어린이집 5년 이상·리모델링 50%
  const C = LTSD_RESIDENCE_CREDIT
  test('lib 값 — 부득이 4년·어린이집 5년 연 2% 최대 30%·리모델링 50%', () =>
    assert.deepEqual([C.from, C.unavoidableMoveMaxYears, C.daycare.minUseYears, C.daycare.perYear, C.daycare.max, C.remodelingShare],
      ['2028-01-01', 4, 5, 0.02, 0.3, 0.5]))
  noHandTyped([`${CG}page.tsx`], [`최장 ${C.unavoidableMoveMaxYears}년`, `${C.daycare.minUseYears}년 이상 어린이집`, `그 ${pctText(C.remodelingShare)}`])
  // 계산기의 장기보유특별공제 공제율표(2027년까지 양도분) — 표1 연 2%·최대 30%, 표2 보유·거주 연 4%·최대 40%(합계 80%), 거주 2~3년 8%
  const holdMax = ltsdTable2HoldRate(99), liveMax = ltsdTable2LiveRate(99)
  test('lib 값 — 장특 표1 6%·30%, 표2 12%·40%·80%, 거주 2년 8%', () =>
    assert.deepEqual([ltsdTable1Rate(3), ltsdTable1Rate(99), ltsdTable2HoldRate(3), holdMax, liveMax, ltsdTable2LiveRate(2)],
      [0.06, 0.3, 0.12, 0.4, 0.4, 0.08]))
  noHandTyped([`${CG}CapitalGainsClient.tsx`], [
    `보유 ${pctText(ltsdTable2HoldRate(3))} + 거주`, `${pctText(ltsdTable1Rate(99))} (한도)`, `${pctText(holdMax + liveMax)} (한도)`,
    `연 ${pctText(ltsdTable2HoldRate(3) / 3)}, 최대 ${pctText(holdMax)}`, `${pctText(ltsdTable2LiveRate(2))} 특례`,
  ])
})
