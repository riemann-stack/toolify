/* 금융상품·대출 계산기 — 법정·공식 수치의 단일 소스 연결 회귀 테스트 (node:test, 2026-12-04)
   실행: npx tsx --test tests/finance-legal-text.test.mts
   - lib 값 고정: 증권거래세·해외주식 양도세(lib/krSecuritiesTax), ISA·연금계좌·청년 적금(lib/krFinancialIncomeTax),
     연금계좌 세액공제·주택청약 소득공제(lib/krYearEndTax), 중도상환수수료·할부 철회 기간(lib/krLoanRules) — 조문 원문 대조값.
   - 계산 상수(주식 거래세·중도상환수수료 기간·DSR 한도 판정·저축 상품 한도)가 lib에서 나온다.
   - 예·적금·저축액·복리·대출이자·주식 물타기·공모주·카드 할부 계산기 문구에 lib 값을 손으로 다시 치지 않는다.
     금지 문구도 lib 값으로 만든다. DSR 계산기·카드 할부의 법정 최고금리·항변권은 tests/loan-legal-text가 본다. */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { man, wonForms, noHandTyped } from './legalText.mjs'
import {
  SECURITIES_TX_TAX_SCHEDULE, securitiesTxTaxAt, krSellTaxRate,
  FOREIGN_STOCK_CGT_RATE, FOREIGN_STOCK_CGT_LOCAL_RATE, FOREIGN_STOCK_CGT_TOTAL_RATE, STOCK_CGT_BASIC_DEDUCTION,
} from '../lib/krSecuritiesTax'
import {
  GENERAL_INTEREST_TAX_RATE, GENERAL_FIN_TAX_PCT, WITHHOLDING_PCT, LOCAL_TAX_PCT, COMPREHENSIVE_TAX_THRESHOLD,
  TAX_ROUNDING_UNIT, RURAL_SPECIAL_TAX_RATIO, US_DIVIDEND_TREATY_RATE, TAX_FREE_SAVINGS, FIN_COMPREHENSIVE_LOOKBACK_YEARS,
  ISA_ANNUAL_LIMIT, ISA_TAX_FREE_LIMIT, ISA_SEPARATE_TAX_RATE, ISA_MIN_HOLD_YEARS, ISA_MIN_AGE, ISA_MIN_AGE_WITH_EARNED_INCOME,
  PENSION_ANNUITY_START_AGE, PENSION_ANNUITY_WITHHOLDING_RATE, PENSION_ANNUITY_RATES_BY_AGE, pensionAnnuityRateAt,
  PRIVATE_PENSION_SEPARATE_LIMIT, PRIVATE_PENSION_ELECTIVE_RATE, PENSION_OTHER_INCOME_RATE, PENSION_ACCOUNT_ANNUAL_LIMIT,
  YOUTH_FUTURE_SAVINGS, YOUTH_LEAP_ACCOUNT, ratePct, withLocalTax, withholdInterestTax,
} from '../lib/krFinancialIncomeTax'
import {
  PENSION_SAVINGS_LIMIT, PENSION_TOTAL_LIMIT, PENSION_CREDIT_GROSS_CUT, PENSION_CREDIT_INCOME_CUT,
  PENSION_CREDIT_RATE_HIGH, PENSION_CREDIT_RATE_LOW, HOUSING_SUBSCRIPTION_DEDUCTION,
} from '../lib/krYearEndTax'
import {
  DSR_LIMIT_RATIO, DSR_LIMIT_RATIO_NONBANK, LTV_NON_REGULATED, LTV_REGULATED_NO_HOME, LTV_REGULATED_FIRST_TIME,
  MORTGAGE_CAP_TIERS_MAN, PREPAYMENT_FEE_MAX_YEARS, INSTALLMENT_WITHDRAWAL_DAYS,
} from '../lib/krLoanRules'
import { GIFT_DEDUCTION, GIFT_DEDUCTION_PERIOD_YEARS } from '../lib/krInheritanceTax'
import {
  KR_TRANSACTION_TAX_RATE, KR_TX_TAX_PCT, US_CGT_PCT, US_CGT_DEDUCTION_MAN, US_DIVIDEND_PCT, US_STOCK,
} from '../app/tools/finance/stock/stockUtils'
import {
  DSR_LIMIT_PCT, DSR_LIMIT_NONBANK_PCT, LTV_PCT, PREPAY_FEE_YEARS, PREPAY_FEE_WINDOW, mortgageCapTiersText, calcDSR, prepaymentFeeAt,
} from '../app/tools/finance/loan/loanUtils'
import { SAVINGS_TAX, TAX_PRODUCTS } from '../app/tools/finance/savings/savingsUtils'

/** 소득세율 → 지방소득세 포함 퍼센트 (0.15 → 16.5) */
const pctL = (rate: number) => ratePct(withLocalTax(rate))
/** 비율 → 퍼센트 숫자 (0.4 → 40) */
const pctN = (r: number) => +(r * 100).toFixed(2)

describe('lib 값 — 조문 원문 대조(2026-12-04)', () => {
  test('증권거래세: 코스피 0.05% + 농특세 0.15% · 코스닥 0.20% · 코넥스 0.10% (2026.1.1~, 시행령 §5·농특세법 §5①5호)', () => {
    assert.deepEqual(SECURITIES_TX_TAX_SCHEDULE.at(-1), { from: '2026-01-01', kospi: 0.0005, kospiRuralTax: 0.0015, kosdaq: 0.002, konex: 0.001 })
    assert.equal(krSellTaxRate('kospi'), 0.002)
    assert.equal(krSellTaxRate('konex'), 0.001)
    assert.throws(() => securitiesTxTaxAt('2025-12-31'), /표에 없다/)
  })
  test('코스피(거래세 + 농특세) = 코스닥 매도세 — 주식 계산기는 두 시장을 한 값으로 쓴다(갈라지면 시장 선택을 넣는다)', () => {
    assert.equal(krSellTaxRate('kospi'), krSellTaxRate('kosdaq'))
  })
  test('해외주식 양도세 20% + 지방소득세 2% = 22%, 기본공제 250만원 (소득세법 §104①12호·§103①2호, 지방세법 §103의3②12호)', () => {
    assert.deepEqual([FOREIGN_STOCK_CGT_RATE, FOREIGN_STOCK_CGT_LOCAL_RATE, FOREIGN_STOCK_CGT_TOTAL_RATE], [0.2, 0.02, 0.22])
    assert.equal(STOCK_CGT_BASIC_DEDUCTION, 2_500_000)
  })
  test('중도상환수수료 3년 (금융소비자보호법 §20①4호나목1) · 할부 청약철회 7일 (할부거래법 §8①1호)', () => {
    assert.equal(PREPAYMENT_FEE_MAX_YEARS, 3)
    assert.equal(INSTALLMENT_WITHDRAWAL_DAYS, 7)
  })
  test('ISA 가입 나이 19세·근로소득 있으면 15세 (조특법 §91의18①) · 금융소득종합과세 직전 3개 과세기간 (§129의2①)', () => {
    assert.deepEqual([ISA_MIN_AGE, ISA_MIN_AGE_WITH_EARNED_INCOME, FIN_COMPREHENSIVE_LOOKBACK_YEARS], [19, 15, 3])
    assert.equal(TAX_FREE_SAVINGS.seniorAge, 65)
  })
  test('연금수령 원천징수 70세 미만 5%·80세 미만 4%·80세 이상 3% (소득세법 §129①5호의2) — 첫 칸 = 기본 연금소득세율', () => {
    assert.deepEqual(PENSION_ANNUITY_RATES_BY_AGE.map(t => [t.underAge, t.rate]), [[70, 0.05], [80, 0.04], [Infinity, 0.03]])
    assert.equal(PENSION_ANNUITY_RATES_BY_AGE[0].rate, PENSION_ANNUITY_WITHHOLDING_RATE)
    assert.deepEqual([55, 69, 70, 79, 80, 95].map(pensionAnnuityRateAt), [0.05, 0.05, 0.04, 0.04, 0.03, 0.03])
  })
  test('사적연금 분리과세 1,500만원·초과 시 15% 선택 · 연금외수령 기타소득 15% · 연금계좌 납입 한도 1,800만원', () => {
    assert.equal(PRIVATE_PENSION_SEPARATE_LIMIT, 15_000_000)
    assert.equal(PRIVATE_PENSION_ELECTIVE_RATE, 0.15)
    assert.equal(PENSION_OTHER_INCOME_RATE, 0.15)
    assert.equal(PENSION_ACCOUNT_ANNUAL_LIMIT, 18_000_000)
    assert.deepEqual([0.15, 0.12, 0.05, 0.04, 0.03].map(pctL), [16.5, 13.2, 5.5, 4.4, 3.3])
  })
  test('연금계좌 세액공제 고율 기준 종합소득 4,500만원 (소득세법 §59의3①) · 주택청약 소득공제 40%·300만원·총급여 7천만원·2025년부터 배우자 (조특법 §87②)', () => {
    assert.equal(PENSION_CREDIT_INCOME_CUT, 45_000_000)
    assert.deepEqual({ ...HOUSING_SUBSCRIPTION_DEDUCTION }, { rate: 0.4, annualLimit: 3_000_000, grossCut: 70_000_000, spouseFromYear: 2025 })
  })
  test('청년미래적금(§91의25) 19~34세·연 600만원·3년·2028년까지 / 청년도약계좌(§91의22) 840만원·5년·2025년 가입 끝', () => {
    assert.deepEqual([YOUTH_FUTURE_SAVINGS.minAge, YOUTH_FUTURE_SAVINGS.maxAge, YOUTH_FUTURE_SAVINGS.annualLimit, YOUTH_FUTURE_SAVINGS.termYears], [19, 34, 6_000_000, 3])
    assert.deepEqual(YOUTH_FUTURE_SAVINGS.joinUntil, { y: 2028, m: 12, d: 31 })
    assert.deepEqual([YOUTH_LEAP_ACCOUNT.minAge, YOUTH_LEAP_ACCOUNT.maxAge, YOUTH_LEAP_ACCOUNT.annualLimit, YOUTH_LEAP_ACCOUNT.termYears], [19, 34, 8_400_000, 5])
    assert.deepEqual(YOUTH_LEAP_ACCOUNT.joinUntil, { y: 2025, m: 12, d: 31 })
  })
})

describe('계산 상수는 lib에서', () => {
  test('주식: 거래세 = 코스피 매도세, 해외주식 양도세·공제·배당 원천징수', () => {
    assert.equal(KR_TRANSACTION_TAX_RATE, krSellTaxRate('kospi'))
    assert.equal(KR_TX_TAX_PCT, (krSellTaxRate('kospi') * 100).toFixed(2))
    assert.deepEqual([US_CGT_PCT, US_CGT_DEDUCTION_MAN, US_DIVIDEND_PCT], [ratePct(FOREIGN_STOCK_CGT_TOTAL_RATE), man(STOCK_CGT_BASIC_DEDUCTION), ratePct(US_DIVIDEND_TREATY_RATE)])
    assert.equal(US_STOCK.capitalGainsRate, FOREIGN_STOCK_CGT_TOTAL_RATE)
    assert.equal(US_STOCK.annualDeduction, STOCK_CGT_BASIC_DEDUCTION)
  })
  test('대출: 중도상환수수료 기간 = 법정 기간, 그 뒤 상환은 0원', () => {
    assert.equal(PREPAY_FEE_YEARS, PREPAYMENT_FEE_MAX_YEARS)
    assert.equal(PREPAY_FEE_WINDOW, PREPAYMENT_FEE_MAX_YEARS * 12)
    assert.ok(prepaymentFeeAt(10_000_000, 1, PREPAY_FEE_WINDOW - 1, 360) > 0)
    assert.equal(prepaymentFeeAt(10_000_000, 1, PREPAY_FEE_WINDOW, 360), 0)
  })
  test('대출: DSR·LTV 퍼센트와 한도 판정 경계', () => {
    assert.deepEqual([DSR_LIMIT_PCT, DSR_LIMIT_NONBANK_PCT], [pctN(DSR_LIMIT_RATIO), pctN(DSR_LIMIT_RATIO_NONBANK)])
    assert.deepEqual({ ...LTV_PCT }, { nonRegulated: LTV_NON_REGULATED, regulated: LTV_REGULATED_NO_HOME, firstTime: LTV_REGULATED_FIRST_TIME })
    const at = (pct: number) => calcDSR({ annualIncome: 100_000_000, yearlyPayment: pct * 1_000_000, otherYearlyDebt: 0 }).riskLevel
    assert.notEqual(at(DSR_LIMIT_PCT), 'over')
    assert.equal(at(DSR_LIMIT_PCT + 0.01), 'over')
    assert.equal(mortgageCapTiersText(' · ').split(' · ').length, MORTGAGE_CAP_TIERS_MAN.length)
  })
  test('저축액: 절세 상품 한도·기간·세율 = lib', () => {
    const T = SAVINGS_TAX
    assert.equal(T.interestRate, GENERAL_INTEREST_TAX_RATE)
    assert.deepEqual([T.interestPct, T.withholdPct, T.localPct], [GENERAL_FIN_TAX_PCT, WITHHOLDING_PCT, LOCAL_TAX_PCT])
    assert.deepEqual([T.isa.yearMan, T.isa.freeMan, T.isa.freeSavingMan, T.isa.sepPct, T.isa.holdYears],
      [ISA_ANNUAL_LIMIT / 1e4, ISA_TAX_FREE_LIMIT.general / 1e4, ISA_TAX_FREE_LIMIT.saving / 1e4, ratePct(ISA_SEPARATE_TAX_RATE), ISA_MIN_HOLD_YEARS])
    assert.deepEqual([T.pension.saveMan, T.pension.totalMan, T.pension.highPct, T.pension.lowPct, T.pension.startAge],
      [PENSION_SAVINGS_LIMIT / 1e4, PENSION_TOTAL_LIMIT / 1e4, pctL(PENSION_CREDIT_RATE_HIGH), pctL(PENSION_CREDIT_RATE_LOW), PENSION_ANNUITY_START_AGE])
    assert.deepEqual([T.pension.maxCreditMan, T.pension.maxCreditTotalMan], [99, 148.5])   // 600만·900만 × 16.5%
    assert.deepEqual([T.house.yearMan, T.house.ratePct, T.house.maxMan, T.house.grossCut], [300, 40, 120, '7천만'])
    const p = Object.fromEntries(TAX_PRODUCTS.map(x => [x.id, x]))
    assert.deepEqual([p.youth_future.yearlyMaxMan, p.youth_future.durationYears], [YOUTH_FUTURE_SAVINGS.annualLimit / 1e4, YOUTH_FUTURE_SAVINGS.termYears])
    assert.deepEqual([p.isa.yearlyMaxMan, p.pension_save.yearlyMaxMan, p.irp.yearlyMaxMan, p.house.yearlyMaxMan, p.youth_jump.yearlyMaxMan],
      [ISA_ANNUAL_LIMIT / 1e4, PENSION_SAVINGS_LIMIT / 1e4, PENSION_TOTAL_LIMIT / 1e4, HOUSING_SUBSCRIPTION_DEDUCTION.annualLimit / 1e4, YOUTH_LEAP_ACCOUNT.annualLimit / 1e4])
  })
  test('저축액 적금 예시: 세후 = 은행 원천징수(소득세·지방소득세 각각 10원 미만 절사)', () => {
    assert.equal(227_500 - withholdInterestTax(227_500, 'general').total, 192_470)
  })
})

/* ── 문구 금지 목록 — 모두 lib 값으로 만든다(법이 바뀌어 lib을 고치면 바뀐 값이 금지된다) ── */
const F = 'app/tools/finance/'
const pctOf = (r: number) => `${pctN(r)}%`
const taxPct = `${GENERAL_FIN_TAX_PCT}%`
const withhold = [`소득세 ${WITHHOLDING_PCT}%`, `지방소득세 ${LOCAL_TAX_PCT}%`]
const pension = {
  save: man(PENSION_SAVINGS_LIMIT), total: man(PENSION_TOTAL_LIMIT), gross: man(PENSION_CREDIT_GROSS_CUT), income: man(PENSION_CREDIT_INCOME_CUT),
  high: pctL(PENSION_CREDIT_RATE_HIGH), low: pctL(PENSION_CREDIT_RATE_LOW), other: pctL(PENSION_OTHER_INCOME_RATE),
}
const annuityPcts = PENSION_ANNUITY_RATES_BY_AGE.map(t => pctL(t.rate))

describe('문구에 법정 수치를 손으로 치지 않는다 — 주식 물타기(증권거래세·해외주식 양도세·배당)', () => {
  const sell = krSellTaxRate('kospi')
  const gainEx = Math.round((10_000_000 - STOCK_CGT_BASIC_DEDUCTION) * FOREIGN_STOCK_CGT_TOTAL_RATE)
  noHandTyped([`${F}stock/page.tsx`, `${F}stock/StockClient.tsx`, `${F}stock/stockUtils.ts`], [
    `${(sell * 100).toFixed(2)}%`, pctOf(sell),                              // 0.20% · 0.2%
    `${ratePct(FOREIGN_STOCK_CGT_TOTAL_RATE)}%`,                              // 22%
    ...wonForms(STOCK_CGT_BASIC_DEDUCTION),                                   // 250만
    `배당세 ${ratePct(US_DIVIDEND_TREATY_RATE)}%`, `미국에서 ${ratePct(US_DIVIDEND_TREATY_RATE)}%`,
    `${man(gainEx)}만원 세금`,                                                 // 1,000만 차익 예시
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 대출이자(DSR·LTV·주담대 상한·중도상환수수료 기간)', () => {
  const y = PREPAYMENT_FEE_MAX_YEARS, w = y * 12
  const dsr = [pctN(DSR_LIMIT_RATIO), pctN(DSR_LIMIT_RATIO_NONBANK)]
  const eok = (manV: number) => `${manV / 10_000}억`
  const caps = MORTGAGE_CAP_TIERS_MAN.flatMap(t => Number.isFinite(t.upTo)
    ? [`${eok(t.upTo)} 이하 ${eok(t.cap)}`, `${eok(t.upTo)} 원 이하 ${eok(t.cap)}`] : [`초과 ${eok(t.cap)}`])
  noHandTyped([`${F}loan/page.tsx`, `${F}loan/LoanClient.tsx`, `${F}loan/loanUtils.ts`], [
    ...dsr.flatMap(p => [`DSR ${p}%`, `한도(${p}%)`, `한도 ${p}%`, `${p}% 한도`, `${p}% 초과`, `<strong>${p}%</strong>`, `dsr > ${p}`,
      `.dsr > ${p}`]),   // 계산기의 경고 판정(dsrResult.dsr > …) — has()는 앞 글자 '.'을 소수점으로 보고 'dsr > …'만으로는 건너뛴다
    ...[LTV_NON_REGULATED, LTV_REGULATED_NO_HOME, LTV_REGULATED_FIRST_TIME].flatMap(p => [`LTV ${p}%`, `구입은 ${p}%`, `<strong>${p}%</strong>`]),
    ...caps,
    `${y}년 이내`, `${y}년이 지나`, `${y}년 안에는`, `${y}년 동안`, `${y}년 경과`, `다시 ${y}년`, `(${y}년 − 경과`, `÷ ${y}년`,
    `(${w} − 경과`, `÷ ${w})`, `${w} - r.m`, `PREPAY_FEE_WINDOW = ${w}`, `30, ${w}]`,
    `월 약 ${Math.round(50_000_000 * DSR_LIMIT_RATIO / 12 / 10_000)}만 원`,   // DSR 예시(연소득 5,000만)
    '3억 5천만',                                                              // LTV 예시(5억 × 비규제 LTV)
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 저축액(이자소득세·ISA·연금계좌·주택청약·청년 적금)', () => {
  const yf = YOUTH_FUTURE_SAVINGS, yl = YOUTH_LEAP_ACCOUNT, hs = HOUSING_SUBSCRIPTION_DEDUCTION
  noHandTyped([`${F}savings/page.tsx`, `${F}savings/SavingsClient.tsx`, `${F}savings/savingsUtils.ts`], [
    taxPct, ...withhold, `1 - ${GENERAL_INTEREST_TAX_RATE}`, `세후 수익률은 약 ${(3.5 * (1 - GENERAL_INTEREST_TAX_RATE)).toFixed(1)}%`,
    `${man(ISA_ANNUAL_LIMIT)}만원`, `${man(ISA_TAX_FREE_LIMIT.general)}만원까지`, `${man(ISA_TAX_FREE_LIMIT.general)}만원 비과세`, `${man(ISA_TAX_FREE_LIMIT.general)}만원(서민형`,
    `서민형 ${man(ISA_TAX_FREE_LIMIT.saving)}만원`, `${ratePct(ISA_SEPARATE_TAX_RATE)}%`, `의무기간(${ISA_MIN_HOLD_YEARS}년)`, `의무 가입기간 ${ISA_MIN_HOLD_YEARS}년`,
    `만 ${ISA_MIN_AGE}세 이상`, `만 ${ISA_MIN_AGE_WITH_EARNED_INCOME}세 이상`, `직전 ${FIN_COMPREHENSIVE_LOOKBACK_YEARS}년`,
    `연 ${pension.save}만원`, `연금저축 ${pension.save}`, `${pension.save}만원 (세액공제`, `${pension.total}만원`, `합계 ${pension.total}`, `총 ${pension.total}`,
    `IRP ${man(PENSION_TOTAL_LIMIT - PENSION_SAVINGS_LIMIT)}`, `IRP로 ${man(PENSION_TOTAL_LIMIT - PENSION_SAVINGS_LIMIT)}만원`,
    `${pension.high}%`, `${pension.low}%`, `${pension.gross}만원`, `${pension.income}만원`, `${pension.other}%`,
    `${man(PENSION_SAVINGS_LIMIT * withLocalTax(PENSION_CREDIT_RATE_HIGH))}만원`, '148.5만원', '연 148만원',
    `만 ${PENSION_ANNUITY_START_AGE}세`,
    `${man(hs.annualLimit)}만원`, `납입액 ${pctN(hs.rate)}%`, `한도 ${pctN(hs.rate)}%`, `${man(hs.annualLimit * hs.rate)}만원`, `${hs.grossCut / 10_000_000}천만원`,
    `만 ${yf.minAge}~${yf.maxAge}세`, `만 ${yf.maxAge}세 이하`, `${yf.maxAge + 1}세부터`, `월 최대 ${man(yf.annualLimit / 12)}만원`, `월 ${man(yf.annualLimit / 12)}만원`,
    `${yf.termYears}년 만기`, `${yf.termYears}년,`, `${man(yl.annualLimit)}만원`, `${yl.termYears}년 만기`, `${yl.termYears}년 유지`, `만기(${yl.termYears}년)`, `청년도약계좌(${yl.termYears}년)`,
    `${yl.joinUntil.y}년 ${yl.joinUntil.m}월`, `${yl.joinUntil.y}.${yl.joinUntil.m}`,
    `${GIFT_DEDUCTION_PERIOD_YEARS}년 합산`,
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 복리(이자·배당 세율·ISA·연금계좌)', () => {
  noHandTyped([`${F}compound/page.tsx`, `${F}compound/CompoundClient.tsx`, `${F}compound/compoundUtils.ts`], [
    taxPct, ...withhold, `${man(COMPREHENSIVE_TAX_THRESHOLD)}만 원을 넘으면`,
    `${ratePct(ISA_SEPARATE_TAX_RATE)}%`, `납입 ${man(ISA_ANNUAL_LIMIT)}만`, `${man(ISA_TAX_FREE_LIMIT.saving)}만원까지`, `${man(ISA_TAX_FREE_LIMIT.general)}만원까지`, `의무 ${ISA_MIN_HOLD_YEARS}년`,
    `${Math.min(...annuityPcts)}~${Math.max(...annuityPcts)}%`, ...annuityPcts.map(p => `${p}%`),
    ...PENSION_ANNUITY_RATES_BY_AGE.filter(t => Number.isFinite(t.underAge)).flatMap(t => [`${t.underAge}세 미만`, `${t.underAge}세 이상`]),
    `${man(PRIVATE_PENSION_SEPARATE_LIMIT)}만원`, `${pctL(PRIVATE_PENSION_ELECTIVE_RATE)}% 분리과세`, `기타소득세 ${pension.other}%`,
    `${pension.high}%`, `${pension.low}%`, `${pension.gross}만`, `${PENSION_ANNUITY_START_AGE}세 이후`,
    `${pension.save}만`, `${pension.total}만`, `${man(PENSION_ACCOUNT_ANNUAL_LIMIT)}만`,
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 예·적금 이자(원천징수·끝수 절사·비과세종합저축·농특세)', () => {
  noHandTyped([`${F}deposit-interest/page.tsx`, `${F}deposit-interest/DepositInterestClient.tsx`, `${F}deposit-interest/depositInterestUtils.ts`], [
    taxPct, ...withhold, `${TAX_ROUNDING_UNIT}원 미만`, `${2 * TAX_ROUNDING_UNIT}원을 넘지`,
    `만 ${TAX_FREE_SAVINGS.seniorAge}세`, `${TAX_FREE_SAVINGS.seniorAge}세 이상`, `감면세액의 ${pctN(RURAL_SPECIAL_TAX_RATIO)}%`,
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 카드 할부 청약철회·공모주 가족 명의 증여', () => {
  noHandTyped([`${F}installment/page.tsx`, `${F}installment/CardInstallmentClient.tsx`], [`${INSTALLMENT_WITHDRAWAL_DAYS}일 이내`, `${INSTALLMENT_WITHDRAWAL_DAYS}일 안`])
  noHandTyped([`${F}ipo-deposit/page.tsx`, `${F}ipo-deposit/IpoDepositClient.tsx`], [
    `${GIFT_DEDUCTION_PERIOD_YEARS}년간`, ...wonForms(GIFT_DEDUCTION.minorDescendant).filter(s => !s.endsWith('만')),
  ])
})
