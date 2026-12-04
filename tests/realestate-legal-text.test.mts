/* 부동산·상속 도구 — 문구 속 법정·공식 수치의 단일 소스(lib) 연결 회귀 테스트 (node:test)
   실행: npx tsx --test tests/realestate-legal-text.test.mts
   - 'lib 값 —' 테스트: 문구가 기대는 lib 상수의 지금 값(근거 조문은 lib 주석). 법이 바뀌어 lib를 고치면 여기도 같이 고친다.
   - 파일별 테스트: 취득세·1주택 양도세·중개보수·부동산 수익률·경매 비용·상속증여세 계산기의 페이지·계산기·문구 조각 파일에
     지금의 lib 값을 손으로 다시 치지 않는다(법이 바뀌면 lib 한 파일만 고치게). 금지 문구도 lib 값으로 만든다.
   - 같은 숫자가 예시 금액·입력 칩·키워드로도 쓰이는 곳은 그 숫자만이 아니라 법정 수치로 쓰인 문맥('무주택자 40%')을 막는다.
   양도세 기본공제 250만·장기거주 공제·다주택 중과 %p·장특공 공제율 문구는 tests/tax-legal-text.test.mts가 막는다(여기서 다시 넣지 않음).
   (2026-12-04) */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { noHandTyped, man, wonForms, rateForms } from './legalText.mjs'
import {
  HOUSE_SURCHARGE_PCT, HOUSE_STANDARD_BRACKETS, NATIONAL_HOUSING_AREA_M2, NATIONAL_HOUSING_AREA_M2_TOWN, HOUSE_COUNT_RIGHTS_FROM,
  SAME_HOUSEHOLD_CHILD_UNDER_AGE, INHERITED_HOUSE_EXCLUDED_YEARS, LOW_VALUE_HOUSE_MAX_STD_VALUE, LOW_VALUE_HOUSE_NON_CAPITAL_FROM,
  GIFT_MARKET_VALUE_BASE_FROM, GIFT_HOUSE_HEAVY_MIN_STD_VALUE, ACQ_RATE_PCT, ACQ_FILING_DEADLINE, PROPERTY_TRANSFER_STAMP_TAX,
  HOUSE_TRANSFER_STAMP_EXEMPT_MAX, FIRST_HOME_RELIEF, FIRST_HOME_RELIEF_REVISED_FROM, calcHouseAcquisitionTax, calcNonHouseAcquisitionTax,
} from '../lib/krAcquisitionTax'
import {
  CG_HIGH_PRICE_THRESHOLD, CG_SHORT_UNDER1_RATE, CG_SHORT_UNDER2_RATE, CG_PRESALE_RATE, CG_LOCAL_TAX_RATE, CG_SHORT_TERM_YEARS,
  CG_ONE_HOUSE_MIN_HOLD_YEARS, CG_ADJUSTED_LIVE_REQUIREMENT, LTSD_MIN_HOLD_YEARS, LTSD_TABLE2_MIN_LIVE_YEARS, LTSD_TABLE2_MAX_RATE,
  CG_PRELIM_FILING_MONTHS, CG_FINAL_FILING_MONTH, CG_PRESALE_HOUSE_COUNT_FROM, MULTI_HOUSE_SURCHARGE_SUSPENSION,
  CORP_HOUSE_TRANSFER_SURCHARGE_RATE, ltsdTable2HoldRate, ltsdTable2LiveRate,
} from '../lib/krCapitalGainsTax'
import {
  LEASE_CONVERSION, BROKERAGE_VAT_PCT, MIXED_USE_HOUSE_AREA_SHARE, CURRENT_HOUSE_FEE_SCHEDULE, HOUSE_FEE_SCHEDULES,
  BROKERAGE_OVERCHARGE_PENALTY, OTHER_PROPERTY_FEE, ppmToPct, type FeeBracket,
} from '../lib/krBrokerageFee'
import {
  GIFT_DEDUCTION_PERIOD_YEARS, GIFT_DEDUCTION, GENERATION_SKIP_SURCHARGE_RATE, FILING_CREDIT_RATE, INHERITANCE_BASIC_DEDUCTION,
  INHERITANCE_LUMP_SUM_DEDUCTION, SPOUSE_INHERITANCE_DEDUCTION_MIN, SPOUSE_INHERITANCE_DEDUCTION_MAX, FUNERAL_DEDUCTION_MIN,
  FUNERAL_DEDUCTION_MAX, FINANCIAL_ASSET_DEDUCTION, COHABIT_HOME_DEDUCTION_MAX, INHERITANCE_GIFT_TAX_BRACKETS,
  GENERATION_SKIP_MINOR_LARGE, GIFT_AGGREGATION_YEARS, PRIOR_GIFT_ADDBACK_YEARS, OTHER_RELATIVE_DEGREE, MARRIAGE_BIRTH_GIFT_DEDUCTION,
  FUNERAL_DEDUCTION_PARTS, COHABIT_HOME_MIN_YEARS, SPOUSE_SPLIT_DEADLINE_MONTHS, FILING_DEADLINE_MONTHS, SPLIT_PAYMENT_OVER,
  ADULT_AGE, SPOUSE_SHARE_WEIGHT, FORCED_SHARE_DENOMINATOR, SIBLING_FORCED_SHARE_VOID_FROM,
} from '../lib/krInheritanceTax'
import { COMP_CORP_RATES, COMP_GENERAL_BANDS } from '../lib/krPropertyTax'
import { BRACKETS_2026 } from '../lib/krIncomeTax'
import {
  LTV_NON_REGULATED, LTV_NON_REGULATED_MULTI, LTV_REGULATED_NO_HOME, LTV_REGULATED_HAS_HOME, LTV_REGULATED_FIRST_TIME,
  STRESS_RATE_REGULATED, STRESS_RATE_DEFAULT,
} from '../lib/krLoanRules'
import {
  ACQ_PCT, DSR_LIMIT_PCT, MORTGAGE_CAP_TEXT, MORTGAGE_CAPS_SHORT, STAMP_TAX_BRACKETS_MAN, calcStampTax,
} from '../app/tools/finance/auction/auctionUtils'
import {
  legalShareText, reducedFracText, GIFT_ACQ_TEXT, calcInheritanceDistribution, getSpouseLegalShare, simulateSpouseDeduction,
} from '../app/tools/finance/inheritance/inheritanceUtils'

const EOK = 100_000_000
/** 5억 → '5억' */
const eok = (won: number) => `${won / EOK}억`
/** 2천만 → '2천만' (1억 미만·1천만 배수의 줄임말) */
const chun = (won: number) => `${won / 10_000_000}천만`
/** 'YYYY-MM-DD' → '2020.8.12' */
const dotDate = (iso: string) => iso.split('-').map(Number).join('.')
/** 'YYYY-MM-DD' → '2020년 8월 12일' */
const korDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${y}년 ${m}월 ${d}일` }
/** 'YYYY-MM-DD' → '2024년 4월' */
const korYM = (iso: string) => { const [y, m] = iso.split('-').map(Number); return `${y}년 ${m}월` }
const year = (iso: string) => iso.slice(0, 4)
/** 1.9억 → '1억 9,000만' */
const eokMan = (won: number) => `${Math.floor(won / EOK)}억 ${man(won % EOK)}만`
/** 비율 → '70%' (반올림 소수 한 자리, 끝 0 없음) */
const pc = (r: number) => `${Math.round(r * 1000) / 10}%`

const SP = HOUSE_SURCHARGE_PCT
const B = HOUSE_STANDARD_BRACKETS
const LV = LOW_VALUE_HOUSE_MAX_STD_VALUE
const U = CG_SHORT_TERM_YEARS
const ALR = CG_ADJUSTED_LIVE_REQUIREMENT
const SUSP = MULTI_HOUSE_SURCHARGE_SUSPENSION
/** 종합소득세 기본세율 '6~45%' (양도세 기본세율 — lib/krIncomeTax) */
const BASIC_RATES = `${Math.round(BRACKETS_2026[0].rate * 100)}~${pc(BRACKETS_2026[BRACKETS_2026.length - 1].rate)}`

describe('부동산 취득세 계산기 — 중과세율·표준세율 구간·국민주택규모·주택 수 기준일(lib/krAcquisitionTax)', () => {
  test('lib 값 — 중과 8·12%, 6억 이하 1%·9억 초과 3%, 85·100㎡, 저가주택 1억·2억(2025.1.2~)', () => {
    assert.deepEqual(SP, { two: 8, threePlus: 12 })
    assert.deepEqual(B, { low: 600_000_000, high: 900_000_000, lowPct: 1, highPct: 3 })
    assert.deepEqual([NATIONAL_HOUSING_AREA_M2, NATIONAL_HOUSING_AREA_M2_TOWN], [85, 100])
    assert.deepEqual([LV.capital, LV.nonCapital, LOW_VALUE_HOUSE_NON_CAPITAL_FROM], [100_000_000, 200_000_000, '2025-01-02'])
  })
  test('lib 값 — 주택 수 2020.8.12·같은 세대 30세 미만·상속주택 5년·증여 시가인정액 2023.1.1·증여 중과 3억·생애최초 개정 2026.1.1', () => {
    assert.deepEqual([HOUSE_COUNT_RIGHTS_FROM, SAME_HOUSEHOLD_CHILD_UNDER_AGE, INHERITED_HOUSE_EXCLUDED_YEARS], ['2020-08-12', 30, 5])
    assert.deepEqual([GIFT_MARKET_VALUE_BASE_FROM, GIFT_HOUSE_HEAVY_MIN_STD_VALUE, FIRST_HOME_RELIEF_REVISED_FROM], ['2023-01-01', 300_000_000, '2026-01-01'])
    assert.deepEqual([FIRST_HOME_RELIEF.caps.general, FIRST_HOME_RELIEF.caps.smallCapital], [2_000_000, 3_000_000])
    assert.deepEqual([ACQ_RATE_PCT.gift, ACQ_RATE_PCT.giftHeavy, ACQ_RATE_PCT.eduSharePct, ACQ_RATE_PCT.ruralSharePct], [3.5, 12, 20, 10])
  })
  test('lib 값 — 신고 60일, 소유권 이전 증서 인지세 표(주택 1억 이하 비과세)', () => {
    assert.equal(ACQ_FILING_DEADLINE.purchaseDays, 60)
    assert.deepEqual(PROPERTY_TRANSFER_STAMP_TAX.map(b => [b.over, b.upTo, b.tax]), [
      [10_000_000, 30_000_000, 20_000], [30_000_000, 50_000_000, 40_000], [50_000_000, 100_000_000, 70_000],
      [100_000_000, 1_000_000_000, 150_000], [1_000_000_000, Infinity, 350_000],
    ])
    assert.equal(HOUSE_TRANSFER_STAMP_EXEMPT_MAX, 100_000_000)
  })
  const FH = FIRST_HOME_RELIEF
  const AQ = 'app/tools/finance/acquisition-tax/'
  noHandTyped([`${AQ}page.tsx`, `${AQ}AcquisitionTaxClient.tsx`, `${AQ}acquisitionTaxUtils.ts`], [
    `${SP.two}·${SP.threePlus}%`, `${SP.two}% 중과면`, `${SP.threePlus}% 중과면`,
    `${B.low / EOK}~${B.high / EOK}억`, `1주택은 ${B.lowPct}%`, `${B.lowPct}~${B.highPct}%`,
    `${NATIONAL_HOUSING_AREA_M2}㎡`, `${NATIONAL_HOUSING_AREA_M2_TOWN}㎡`,
    dotDate(HOUSE_COUNT_RIGHTS_FROM), korDate(HOUSE_COUNT_RIGHTS_FROM), `${SAME_HOUSEHOLD_CHILD_UNDER_AGE}세 미만`,
    `상속개시일부터 ${INHERITED_HOUSE_EXCLUDED_YEARS}년`, korDate(LOW_VALUE_HOUSE_NON_CAPITAL_FROM), dotDate(LOW_VALUE_HOUSE_NON_CAPITAL_FROM),
    `${year(GIFT_MARKET_VALUE_BASE_FROM)}년부터`, `조정·${eok(GIFT_HOUSE_HEAVY_MIN_STD_VALUE)} 이상`,
    `${korDate(FIRST_HOME_RELIEF_REVISED_FROM)} 시행`, `${Number(year(FIRST_HOME_RELIEF_REVISED_FROM)) - 1}년까지 있던`,
    `${man(FH.caps.general)}만·${man(FH.caps.smallCapital)}만원`,
    `취득세의 ${ACQ_RATE_PCT.ruralSharePct}%`, `× ${ACQ_RATE_PCT.ruralSharePct}%로`,
  ])
})

describe('1주택 양도소득세 계산기 — 12억·단기세율·보유·거주·장특공 기준 연수·신고 기한(lib/krCapitalGainsTax)', () => {
  test('lib 값 — 12억·1년 미만 70%·2년 미만 60%·분양권 60%·지방소득세 10%', () =>
    assert.deepEqual([CG_HIGH_PRICE_THRESHOLD, CG_SHORT_UNDER1_RATE, CG_SHORT_UNDER2_RATE, CG_PRESALE_RATE, CG_LOCAL_TAX_RATE, U],
      [1_200_000_000, 0.7, 0.6, 0.6, 0.1, { under1: 1, under2: 2 }]))
  test('lib 값 — 비과세 보유 2년·조정지역 거주 2년(2017.8.3 이후 취득)·장특공 보유 3년·거주 2년·한도 80%', () =>
    assert.deepEqual([CG_ONE_HOUSE_MIN_HOLD_YEARS, ALR, LTSD_MIN_HOLD_YEARS, LTSD_TABLE2_MIN_LIVE_YEARS, LTSD_TABLE2_MAX_RATE],
      [2, { minLiveYears: 2, acquiredFrom: '2017-08-03' }, 3, 2, 0.8]))
  test('lib 값 — 예정신고 2개월·확정신고 5월·분양권 주택 수 2021.1.1', () =>
    assert.deepEqual([CG_PRELIM_FILING_MONTHS, CG_FINAL_FILING_MONTH, CG_PRESALE_HOUSE_COUNT_FROM], [2, 5, '2021-01-01']))
  const CG = 'app/tools/finance/capital-gains-tax/'
  /** 표2 보유분이 한도에 닿는 보유 연수(10년) */
  const T2_FULL_YEARS = Array.from({ length: 50 }, (_, i) => i + 1).find(n => ltsdTable2HoldRate(n) >= ltsdTable2HoldRate(99))
  noHandTyped([`${CG}page.tsx`, `${CG}CapitalGainsClient.tsx`, `${CG}capitalGainsUtils.ts`], [
    ...wonForms(CG_HIGH_PRICE_THRESHOLD),
    ...rateForms(CG_SHORT_UNDER1_RATE), ...rateForms(CG_SHORT_UNDER2_RATE), ...rateForms(CG_PRESALE_RATE),
    `${Math.round(CG_SHORT_UNDER1_RATE * 100)}/${pc(CG_SHORT_UNDER2_RATE)}`, BASIC_RATES,
    // '1년 미만'만으로는 공제율 구간 설명('X년 이상 X+1년 미만')에도 걸려 문맥으로 막는다
    `보유 ${U.under1}년 미만`, `>${U.under1}년 미만`, `'${U.under1}년 미만`, `${U.under1}년 미만 `, `${U.under1}년 미만이면`,
    `${U.under2}년 미만`, `${U.under1}년 이상`,
    `보유 ${CG_ONE_HOUSE_MIN_HOLD_YEARS}년`, `${CG_ONE_HOUSE_MIN_HOLD_YEARS}년 이상 보유`, `${CG_ONE_HOUSE_MIN_HOLD_YEARS}년만으로`,
    `거주 ${ALR.minLiveYears}년`, `${ALR.minLiveYears}년 이상 거주해야`, `${ALR.minLiveYears}년을 못 채우면`,
    korDate(ALR.acquiredFrom), dotDate(ALR.acquiredFrom),
    `보유 ${LTSD_MIN_HOLD_YEARS}년`, `${LTSD_MIN_HOLD_YEARS}년 이상 보유한`, `${LTSD_MIN_HOLD_YEARS}년부터`,
    `${LTSD_TABLE2_MIN_LIVE_YEARS}~${LTSD_MIN_HOLD_YEARS}년`, `${LTSD_TABLE2_MIN_LIVE_YEARS}년 이상 거주한`,
    ...rateForms(LTSD_TABLE2_MAX_RATE),
    `${year(CG_PRESALE_HOUSE_COUNT_FROM)}년 이후 취득한 분양권`,
    `지방소득세 ${pc(CG_LOCAL_TAX_RATE)}`, `${pc(CG_LOCAL_TAX_RATE)}</strong>가`,
    `${CG_PRELIM_FILING_MONTHS}개월 이내`, `<strong>${CG_PRELIM_FILING_MONTHS}개월`, `${6 + CG_PRELIM_FILING_MONTHS}월 말까지`,
    `다음 해 ${CG_FINAL_FILING_MONTH}월`, `${U.under1}년 안에`,
    `${CG_ONE_HOUSE_MIN_HOLD_YEARS}년·${LTSD_MIN_HOLD_YEARS}년·${T2_FULL_YEARS}년`, `표2 보유 ${pc(ltsdTable2HoldRate(5))} + 거주 ${pc(ltsdTable2LiveRate(5))}`,
  ])
  // 계산 코드의 기준 연수·한도 — 보유·거주 연수 비교와 공제율 한도도 lib 상수로
  // ('input.holdYears'처럼 앞이 '.'이면 has()가 건너뛰므로 '.'을 붙인 꼴도 넣는다)
  describe('계산 코드', () => noHandTyped([`${CG}capitalGainsUtils.ts`, `${CG}CapitalGainsClient.tsx`], [
    `holdYears < ${U.under1}`, `holdYears < ${U.under2}`, `holdYears >= ${CG_ONE_HOUSE_MIN_HOLD_YEARS}`, `holdYears >= ${LTSD_MIN_HOLD_YEARS}`,
    `liveYears >= ${LTSD_TABLE2_MIN_LIVE_YEARS}`,
  ].flatMap(b => [b, `.${b}`]).concat([`Math.min(${LTSD_TABLE2_MAX_RATE}`, `Math.min(${LTSD_TABLE2_MAX_RATE.toFixed(2)}`])))
})

describe('중개보수(복비) 계산기 — 월세 환산 배수·부가세·요율 경계·개정 시기·겸용 건축물(lib/krBrokerageFee)', () => {
  const S = CURRENT_HOUSE_FEE_SCHEDULE
  const OLD = HOUSE_FEE_SCHEDULES[HOUSE_FEE_SCHEDULES.length - 2]
  test('lib 값 — 월세 ×100·×70(합 5천만 미만), 부가세 10%, 겸용 건축물 주택 면적 2분의 1, 현행 요율표 2021.10.19', () => {
    assert.deepEqual(LEASE_CONVERSION, { multiplier: 100, lowMultiplier: 70, lowThreshold: 50_000_000 })
    assert.equal(BROKERAGE_VAT_PCT, 10)
    assert.deepEqual(MIXED_USE_HOUSE_AREA_SHARE, { numerator: 1, denominator: 2 })
    assert.equal(S.from, '2021-10-19')
    assert.deepEqual(BROKERAGE_OVERCHARGE_PENALTY, { prisonYears: 1, fineWon: 10_000_000 })
  })
  /** 9억원·12억원 — 원 → 문구 꼴('9억원', '5,000만원') */
  const wonText = (v: number) => (v % EOK === 0 ? `${v / EOK}억원` : `${man(v)}만원`)
  const rateAt = (bs: readonly FeeBracket[], m: number) => bs.find(b => m >= b.min && (b.max === null || m < b.max))!.ratePpm
  const firstCut = (kind: 'sale' | 'lease') => OLD[kind].map(b => b.min).find(m => rateAt(S[kind], m) < rateAt(OLD[kind], m)) ?? 0
  const edges = S.sale.filter((b, i) => i > 0 && b.ratePpm > S.sale[i - 1].ratePpm).map(b => b.min)
  test('요율이 오르는 매매 경계는 9·12·15억, 개정으로 내려간 첫 구간은 매매 6억·임대차 3억', () => {
    assert.deepEqual(edges, [900_000_000, 1_200_000_000, 1_500_000_000])
    assert.deepEqual([firstCut('sale'), firstCut('lease')], [600_000_000, 300_000_000])
  })
  const L = LEASE_CONVERSION, M = MIXED_USE_HOUSE_AREA_SHARE, PEN = BROKERAGE_OVERCHARGE_PENALTY
  const [y, m] = S.from.split('-').map(Number)
  const BF = 'app/tools/finance/brokerage-fee/'
  noHandTyped([`${BF}page.tsx`, `${BF}BrokerageFeeClient.tsx`, `${BF}brokerageFeeUtils.ts`], [
    `×${L.multiplier}`, `×${L.lowMultiplier}`, `× ${L.multiplier}`, `× ${L.lowMultiplier}`,
    `부가세 ${BROKERAGE_VAT_PCT}%`, `${BROKERAGE_VAT_PCT}% 부가세`, `중개보수의 ${BROKERAGE_VAT_PCT}%`,
    `${wonText(edges[0])}을 살짝`, ...edges.map(e => `${wonText(e)}(`), ...edges.map(e => `${wonText(e)}부터`),
    `${y}년 개정`, `${y}년 ${m}월 개정`, korDate(S.from), dotDate(S.from),
    `${M.denominator}분의 ${M.numerator}`,
    `${wonText(firstCut('sale'))} 이상 매매`, `${wonText(firstCut('lease'))} 이상 임대차`,
    `${wonText(L.lowThreshold)} 미만`, `${PEN.prisonYears}년 이하 징역`, `${wonText(PEN.fineWon)} 이하 벌금`,
    `[${edges.map(e => `${e / EOK} * EOK`).join(', ')}]`,   // 계단 예시의 경계 목록도 요율표에서
  ])
})

describe('부동산 수익률 계산기 — 취득세·양도세 안내 수치·중과 배제 기간·요율표 개정 연월', () => {
  test('lib 값 — 다주택 중과 한시 배제 2022.5.10~2026.5.9, 계약 경과조치 4·6개월', () =>
    assert.deepEqual(SUSP, { from: '2022-05-10', until: '2026-05-09', contractGraceMonths: { general: 4, listed: 6 } }))
  const NH = calcNonHouseAcquisitionTax(B.low)
  const STD_LO = calcHouseAcquisitionTax({ price: B.low, homeCount: 1, adjusted: false, over85: true })
  const STD_HI = calcHouseAcquisitionTax({ price: B.high + 1, homeCount: 1, adjusted: false, over85: true })
  const SUR2 = calcHouseAcquisitionTax({ price: B.low, homeCount: 2, adjusted: true, over85: true })
  const SUR3 = calcHouseAcquisitionTax({ price: B.low, homeCount: 3, adjusted: true, over85: true })
  test('lib 값 — 비주거 4% + 0.4% + 0.2% = 4.6%, 지방교육세 0.1~0.3%·중과 0.4%, 농특세 0.2%·0.6%·1.0%', () => {
    assert.deepEqual([NH.acquisitionRate, NH.educationRate, NH.ruralRate, NH.totalRate], [4, 0.4, 0.2, 4.6])
    assert.deepEqual([STD_LO.educationRate, STD_HI.educationRate, SUR2.educationRate, SUR3.educationRate], [0.1, 0.3, 0.4, 0.4])
    assert.deepEqual([STD_LO.ruralRate, SUR2.ruralRate, SUR3.ruralRate], [0.2, 0.6, 1])
  })
  const [fy, fm] = CURRENT_HOUSE_FEE_SCHEDULE.from.split('-').map(Number)
  const [uy, um, ud] = SUSP.until.split('-').map(Number)
  const resume = new Date(uy, um - 1, ud + 1)
  const RE = 'app/tools/finance/real-estate/'
  noHandTyped([`${RE}page.tsx`, `${RE}RealEstateClient.tsx`], [
    `${NATIONAL_HOUSING_AREA_M2}㎡`, `${NATIONAL_HOUSING_AREA_M2_TOWN}㎡`,
    `${eok(LV.capital)}원 이하 주택`, `비수도권은 ${eok(LV.nonCapital)}원`, `${eok(LV.capital)}(비수도권 ${eok(LV.nonCapital)}`,
    dotDate(LOW_VALUE_HOUSE_NON_CAPITAL_FROM),
    `${SP.two}% 중과 대신`, `(${SP.two}%)`, `(${SP.threePlus}%)`, `${SP.two}~${SP.threePlus}%`,
    `>${SP.two}%</strong>`, `>${SP.threePlus}%</strong>`, `>${B.lowPct}%</strong>`, `>${B.highPct}%</strong>`,
    `${B.lowPct}~${B.highPct}%`, `${eok(B.low)} 이하`, `${eok(B.high)} 초과`, `${B.low / EOK}~${B.high / EOK}억`,
    `(${STD_LO.educationRate}~${STD_HI.educationRate}%)`, `지방교육세 ${SUR2.educationRate}%`,
    `표준 ${STD_LO.ruralRate.toFixed(1)}%`, `중과 ${SUR2.ruralRate.toFixed(1)}%`, `중과 ${SUR3.ruralRate.toFixed(1)}%`,
    `취득세 ${NH.acquisitionRate}%에`, `지방교육세 ${NH.educationRate}%·농어촌특별세 ${NH.ruralRate}%`, pc(NH.totalRate / 100),
    `${NH.acquisitionRate}% + ${NH.educationRate}% + ${NH.ruralRate}%`,
    `${U.under1}년·${U.under2}년·${LTSD_MIN_HOLD_YEARS}년`, `${U.under1}년 미만 ${pc(CG_SHORT_UNDER1_RATE)}`,
    `${U.under2}년 미만 ${pc(CG_SHORT_UNDER2_RATE)}`, BASIC_RATES, `과세표준 ${BRACKETS_2026.length}구간`,
    ...wonForms(CG_HIGH_PRICE_THRESHOLD),
    dotDate(SUSP.from), dotDate(SUSP.until), `${resume.getFullYear()}.${resume.getMonth() + 1}.${resume.getDate()}`,
    `${SUSP.contractGraceMonths.general}~${SUSP.contractGraceMonths.listed}개월`,
    `${CG_ONE_HOUSE_MIN_HOLD_YEARS}년 이상 보유`, dotDate(ALR.acquiredFrom), `${ALR.minLiveYears}년 이상 거주 요건`,
    `${fy}.${fm}`,
  ])
  // 계산기 화면의 LTV 고르기 칩('40%'·'60%'·'70%')과 겹치지 않게 단기세율 글자는 페이지만 막는다
  describe('페이지의 양도세율 표', () => noHandTyped([`${RE}page.tsx`], [
    `'${pc(CG_SHORT_UNDER1_RATE)}'`, `'${pc(CG_SHORT_UNDER2_RATE)}'`, `'${U.under1}년 미만'`, `'${U.under2}년 이상'`,
  ]))
})

describe('경매 비용 계산기 — 취득세 합계율·인지세 표·대출 규제·법인 과세(lib)', () => {
  test('lib 값 — 취득세 + 지방교육세 합계 1주택 1.1~3.3%·중과 8.4%·12.4%, 비주택 4.6%(전용 85㎡ 이하)', () =>
    assert.deepEqual(ACQ_PCT, { oneLow: 1.1, oneHigh: 3.3, sur8: 8.4, sur12: 12.4, nonHouse: 4.6 }))
  test('lib 값 — 법인 주택분 종부세 2주택 이하 2.7%·3주택 이상 5.0%, 법인 주택 양도 추가 법인세 20%', () =>
    assert.deepEqual([COMP_CORP_RATES, CORP_HOUSE_TRANSFER_SURCHARGE_RATE], [{ upToTwo: 0.027, threePlus: 0.05 }, 0.2]))
  test('인지세 구간은 lib 표를 만원으로 옮긴 것', () =>
    assert.deepEqual(STAMP_TAX_BRACKETS_MAN.map(b => b.tax * 10_000), PROPERTY_TRANSFER_STAMP_TAX.map(b => b.tax)))
  test('계산 — 인지세는 lib 표 그대로(만원), 주택은 1억 이하 비과세·1천만 이하는 과세문서 아님', () => {
    for (const b of PROPERTY_TRANSFER_STAMP_TAX) {
      const atMan = (Number.isFinite(b.upTo) ? b.upTo : b.over + 10_000) / 10_000
      assert.equal(calcStampTax(atMan, 'shop'), b.tax / 10_000, String(b.upTo))
    }
    const houseCut = HOUSE_TRANSFER_STAMP_EXEMPT_MAX / 10_000
    const above = PROPERTY_TRANSFER_STAMP_TAX.find(b => b.over === HOUSE_TRANSFER_STAMP_EXEMPT_MAX)!
    assert.deepEqual([calcStampTax(houseCut, 'apt'), calcStampTax(houseCut + 1, 'apt'), calcStampTax(houseCut, 'shop')],
      [0, above.tax / 10_000, PROPERTY_TRANSFER_STAMP_TAX.find(b => b.upTo === HOUSE_TRANSFER_STAMP_EXEMPT_MAX)!.tax / 10_000])
    assert.equal(calcStampTax(PROPERTY_TRANSFER_STAMP_TAX[0].over / 10_000, 'land'), 0)
  })
  const T = STAMP_TAX_BRACKETS_MAN
  const ex = T.find(b => b.over === 10_000 && b.upTo === 100_000)!   // 1억 초과 ~ 10억 이하
  const STD = calcHouseAcquisitionTax({ price: B.low, homeCount: 1, adjusted: false, over85: true })
  const SUR8 = calcHouseAcquisitionTax({ price: B.low, homeCount: 2, adjusted: true, over85: true })
  const SUR12 = calcHouseAcquisitionTax({ price: B.low, homeCount: 3, adjusted: true, over85: true })
  const comp = (r: number) => (Math.round(r * 1000) / 10).toFixed(1)
  const AU = 'app/tools/finance/auction/'
  noHandTyped([`${AU}page.tsx`, `${AU}AuctionClient.tsx`, `${AU}auctionUtils.ts`], [
    // LTV·DSR·금액 상한·스트레스 금리 — lib/krLoanRules
    `비규제지역 ${LTV_NON_REGULATED}%`, `${LTV_NON_REGULATED}%(다주택`, `<strong>${LTV_NON_REGULATED}%</strong>`,
    `다주택·법인 ${LTV_NON_REGULATED_MULTI}%`, `매매사업자 ${LTV_NON_REGULATED_MULTI}%`,
    `무주택자 ${LTV_REGULATED_NO_HOME}%`, `<strong>${LTV_REGULATED_NO_HOME}%</strong>`, `처분조건부 1주택 ${LTV_REGULATED_NO_HOME}%`,
    `처분조건부 1주택은 ${LTV_REGULATED_NO_HOME}%`, `생애최초 ${LTV_REGULATED_FIRST_TIME}%`,
    `유주택·법인 ${LTV_REGULATED_HAS_HOME}%`, `추가 구입은 ${LTV_REGULATED_HAS_HOME}%`, `추가 구입 ${LTV_REGULATED_HAS_HOME}%`,
    `<strong>${LTV_REGULATED_HAS_HOME}%</strong>`, `DSR ${DSR_LIMIT_PCT}%`, `원리금 ${DSR_LIMIT_PCT}%`,
    MORTGAGE_CAP_TEXT, `(${MORTGAGE_CAPS_SHORT})`,
    `${STRESS_RATE_REGULATED}%p`, `${STRESS_RATE_REGULATED.toFixed(1)}%p`, `${STRESS_RATE_DEFAULT}%p`,
    // 취득세 — lib/krAcquisitionTax
    `${ACQ_PCT.oneLow}~${ACQ_PCT.oneHigh}%`, `${ACQ_PCT.oneLow}~${ACQ_PCT.sur12}%`, `${ACQ_PCT.sur8}%`, `${ACQ_PCT.sur12}%`,
    `${ACQ_PCT.nonHouse}%`, `<strong>${ACQ_PCT.oneLow}%`, `(${ACQ_PCT.oneLow}%)`, `<strong>${ACQ_PCT.oneHigh}%`,
    `${NATIONAL_HOUSING_AREA_M2}㎡`, `${eok(B.low)} 이하`, `${eok(B.high)} 초과`, `${B.low / EOK}~${B.high / EOK}억`,
    `${B.lowPct}%, ${eok(B.high)}`, `${B.highPct}%이고`, `${Math.round((STD.educationRate / STD.acquisitionRate) * 100)}%만큼`, `중과(${SP.two}%·${SP.threePlus}%)`,
    `지방교육세 ${SUR8.educationRate}%`, `표준 ${STD.ruralRate.toFixed(1)}%`, `중과 ${SUR8.ruralRate.toFixed(1)}%`, `중과 ${SUR12.ruralRate.toFixed(1)}%`,
    `${eok(LV.capital)}(비수도권 ${eok(LV.nonCapital)})`, `${eok(LV.capital)}원 이하`, `비수도권 <strong>${eok(LV.nonCapital)}`,
    `<strong>${eok(LV.capital)} 이하`, dotDate(LOW_VALUE_HOUSE_NON_CAPITAL_FROM),
    `${ACQ_FILING_DEADLINE.purchaseDays}일 이내`, `부터 ${ACQ_FILING_DEADLINE.purchaseDays}일`,
    // 인지세 — lib PROPERTY_TRANSFER_STAMP_TAX
    `${T[0].tax}~${T[T.length - 1].tax}만원`, `${eok(ex.over * 10_000)}~${eok(ex.upTo * 10_000)} ${ex.tax}만원`,
    // 법인 — lib/krPropertyTax·krCapitalGainsTax
    `${comp(COMP_CORP_RATES.upToTwo)}%`, `${comp(COMP_CORP_RATES.threePlus)}%`,
    `${comp(COMP_GENERAL_BANDS[0].rate)}~${comp(COMP_GENERAL_BANDS[COMP_GENERAL_BANDS.length - 1].rate)}%`,
    `법인세 <strong>${pc(CORP_HOUSE_TRANSFER_SURCHARGE_RATE)}`,
    // 매매 중개보수 요율 범위 — lib/krBrokerageFee
    `${ppmToPct(Math.min(...CURRENT_HOUSE_FEE_SCHEDULE.sale.map(b => b.ratePpm)))}~${ppmToPct(OTHER_PROPERTY_FEE.ratePpm)}%`,
  ])
})

describe('상속·증여세 계산기 — 공제 금액·기간·세율·신고 기한·민법 상속분(lib/krInheritanceTax)', () => {
  const G = GIFT_DEDUCTION, FIN = FINANCIAL_ASSET_DEDUCTION, MB = MARRIAGE_BIRTH_GIFT_DEDUCTION, FD = FILING_DEADLINE_MONTHS
  const ADD = PRIOR_GIFT_ADDBACK_YEARS, FS = FORCED_SHARE_DENOMINATOR, BR = INHERITANCE_GIFT_TAX_BRACKETS
  const TOP = BR[BR.length - 1]
  test('lib 값 — 증여재산공제(배우자 6억·성인 5천만·미성년 2천만·직계존속 5천만·기타친족 1천만)·10년 합산', () => {
    assert.deepEqual(G, { spouse: 600_000_000, adultDescendant: 50_000_000, minorDescendant: 20_000_000, ascendant: 50_000_000, otherRelative: 10_000_000, none: 0 })
    assert.deepEqual([GIFT_DEDUCTION_PERIOD_YEARS, GIFT_AGGREGATION_YEARS, ADD, ADULT_AGE], [10, 10, { heir: 10, nonHeir: 5 }, 19])
    assert.deepEqual(OTHER_RELATIVE_DEGREE, { blood: 4, inLaw: 3, from: '2025-03-14' })
    assert.deepEqual(MB, { max: 100_000_000, windowYears: 2, from: '2024-01-01' })
  })
  test('lib 값 — 세율 10~50%(1억·5억·10억·30억), 세대생략 30%(미성년 20억 초과 40%), 신고세액공제 3%', () => {
    assert.deepEqual(BR.map(b => [b.max, b.rate]), [[100_000_000, 0.1], [500_000_000, 0.2], [1_000_000_000, 0.3], [3_000_000_000, 0.4], [Infinity, 0.5]])
    assert.deepEqual([GENERATION_SKIP_SURCHARGE_RATE, GENERATION_SKIP_MINOR_LARGE, FILING_CREDIT_RATE], [0.3, { over: 2_000_000_000, rate: 0.4 }, 0.03])
  })
  test('lib 값 — 상속공제(기초 2억·일괄 5억·배우자 5억~30억·장례비 500만~1,500만·금융재산·동거주택 6억·10년 동거)', () => {
    assert.deepEqual([INHERITANCE_BASIC_DEDUCTION, INHERITANCE_LUMP_SUM_DEDUCTION, SPOUSE_INHERITANCE_DEDUCTION_MIN, SPOUSE_INHERITANCE_DEDUCTION_MAX],
      [200_000_000, 500_000_000, 500_000_000, 3_000_000_000])
    assert.deepEqual([FUNERAL_DEDUCTION_MIN, FUNERAL_DEDUCTION_MAX, FUNERAL_DEDUCTION_PARTS], [5_000_000, 15_000_000, { funeralMin: 5_000_000, funeralMax: 10_000_000, enshrineMax: 5_000_000 }])
    assert.deepEqual(FIN, { fullUpTo: 20_000_000, flatUpTo: 100_000_000, flat: 20_000_000, rate: 0.2, max: 200_000_000 })
    assert.deepEqual([COHABIT_HOME_DEDUCTION_MAX, COHABIT_HOME_MIN_YEARS], [600_000_000, 10])
  })
  test('lib 값 — 신고 기한 6·9·3개월, 배우자 분할 9개월, 분납 1천만·연부연납 2천만 초과', () =>
    assert.deepEqual([FD, SPOUSE_SPLIT_DEADLINE_MONTHS, SPLIT_PAYMENT_OVER],
      [{ inheritance: 6, inheritanceAbroad: 9, gift: 3 }, 9, { installment: 10_000_000, deferred: 20_000_000 }]))
  test('lib 값 — 민법 배우자 5할 가산 1.5, 유류분 1/2·1/2·1/3, 형제자매 유류분 2024.4.25 실효', () =>
    assert.deepEqual([SPOUSE_SHARE_WEIGHT, FS, SIBLING_FORCED_SHARE_VOID_FROM], [1.5, { descendant: 2, spouse: 2, ascendant: 3 }, '2024-04-25']))
  const S1 = legalShareText(1), S2 = legalShareText(2), S3 = legalShareText(3)
  test('법정상속분 글자 — 3/5·3/7·3/9(약분하지 않음), 유류분 1/7', () => {
    assert.deepEqual([S1.spouse, S1.each, S2.spouse, S2.each, S3.spouse, S3.each], ['3/5', '2/5', '3/7', '2/7', '3/9', '2/9'])
    assert.equal(reducedFracText(S2.eachNum, S2.den * FS.descendant), '1/7')
  })
  const W = SPOUSE_SHARE_WEIGHT
  test('계산 — 법정상속분 배우자 가중·유류분 비율·배우자 공제 시뮬 지점은 lib 상수', () => {
    const base = { totalEstate: 7 * EOK, totalInheritanceTax: 0, siblingsCount: 0 }
    const [sp, ch] = calcInheritanceDistribution({ ...base, hasSpouse: true, childrenCount: 2, parentsAlive: 0 }).heirs
    assert.deepEqual([sp.legalShare, ch.legalShare, getSpouseLegalShare(2, 0)], [W / (W + 2), 1 / (W + 2), W / (W + 2)])
    assert.deepEqual([sp.legalReserveRatio, ch.legalReserveRatio], [sp.legalShare * (1 / FS.spouse), ch.legalShare * (1 / FS.descendant)])
    const [pa] = calcInheritanceDistribution({ ...base, hasSpouse: false, childrenCount: 0, parentsAlive: 2 }).heirs
    assert.equal(pa.legalReserveRatio, pa.legalShare * (1 / FS.ascendant))
    const [sib] = calcInheritanceDistribution({ ...base, hasSpouse: false, childrenCount: 0, parentsAlive: 0, siblingsCount: 2 }).heirs
    assert.equal(sib.legalReserveRatio, 0)
    assert.ok(simulateSpouseDeduction(20 * EOK, 2, 0, 0, 0).some(r => r.actualShare === SPOUSE_INHERITANCE_DEDUCTION_MIN))
  })
  /** 신고 기한 예시 — 3월 10일 사망·증여 → 그달 말일부터 n개월 되는 달의 말일 */
  const deadline = (months: number) => { const d = new Date(2026, 3 + months, 0); return `${d.getMonth() + 1}월 ${d.getDate()}일까지` }
  const RATE_EX = BR.find(b => b.max >= 2 * EOK)!
  const IN = 'app/tools/finance/inheritance/'
  noHandTyped([`${IN}page.tsx`, `${IN}InheritanceClient.tsx`, `${IN}inheritanceUtils.ts`], [
    // 기간 — 공제 10년·합산 10년·사전증여 10/5년·동거 10년
    `${GIFT_DEDUCTION_PERIOD_YEARS}년간`, `${GIFT_DEDUCTION_PERIOD_YEARS}년마다`, `${GIFT_DEDUCTION_PERIOD_YEARS}년 주기`,
    `${GIFT_DEDUCTION_PERIOD_YEARS}년 간격`, `${GIFT_DEDUCTION_PERIOD_YEARS}년 합산 한도`, `${GIFT_DEDUCTION_PERIOD_YEARS}년 단위`,
    `${GIFT_DEDUCTION_PERIOD_YEARS}년이 지나지`, `거슬러 ${GIFT_DEDUCTION_PERIOD_YEARS}년`, `거슬러 <strong>${GIFT_DEDUCTION_PERIOD_YEARS}년`,
    `+${GIFT_DEDUCTION_PERIOD_YEARS}년`, `5회(${4 * GIFT_DEDUCTION_PERIOD_YEARS}년)`, `하루라도 ${GIFT_DEDUCTION_PERIOD_YEARS}년`,
    `공제·${GIFT_AGGREGATION_YEARS}년`, `${GIFT_AGGREGATION_YEARS}년 내`, `${GIFT_AGGREGATION_YEARS}년 이내`,
    `사망 전 ${ADD.heir}년`, `사망 전 ${ADD.nonHeir}년`, `사망일 전 ${ADD.heir}년`, `사망 ${ADD.heir}년`, `비상속인은 ${ADD.nonHeir}년`, `${ADD.nonHeir}년 이내에 상속인이`,
    `${ADD.heir + 1}년 전에`, `${COHABIT_HOME_MIN_YEARS}년 이상 계속 동거`, `${COHABIT_HOME_MIN_YEARS}년 동거`,
    // 나이·혼인출산 공제
    `만 ${ADULT_AGE}세`, `${ADULT_AGE}세(성년)`, `15세·${ADULT_AGE}세`,
    `전후 ${MB.windowYears}년`, `후 ${MB.windowYears}년`, `출산 ${MB.windowYears}년`, `부터 ${MB.windowYears}년 이내`, korDate(MB.from),
    `별도 증여공제 ${eok(MB.max)}원`, `최대 ${eok(MB.max)}원`, `합쳐 ${eok(MB.max)}원`, `증여액에서 ${eok(MB.max)}원`,
    // 세율·가산·세액공제
    `세액공제 ${pc(FILING_CREDIT_RATE)}`, `세액공제 (${pc(FILING_CREDIT_RATE)})`, `(${pc(FILING_CREDIT_RATE)})</span>`,
    `세대생략 가산 ${pc(GENERATION_SKIP_SURCHARGE_RATE)}`, `세대생략 가산 (${pc(GENERATION_SKIP_SURCHARGE_RATE)})`,
    `세대생략 ${pc(GENERATION_SKIP_SURCHARGE_RATE)} 가산`, `증여는 ${pc(GENERATION_SKIP_SURCHARGE_RATE)} 가산`,
    `증여는 ${pc(GENERATION_SKIP_SURCHARGE_RATE)} 가산세`, `산출세액의 ${pc(GENERATION_SKIP_SURCHARGE_RATE)}`,
    `${eok(GENERATION_SKIP_MINOR_LARGE.over)}원을 넘게`, `받으면 ${pc(GENERATION_SKIP_MINOR_LARGE.rate)}`,
    `${eok(TOP.min)} 초과`, `${pc(TOP.rate)} 최고세율`, `초과분은 ${pc(TOP.rate)}`, `'${eok(BR[0].max)} 이하'`,
    `${pc(BR[0].rate)} 세율로`, `과세표준이 ${eok(BR[0].max)}원을`, `넘어 ${pc(BR[1].rate)}`,
    `× ${pc(RATE_EX.rate)} − ${chun(RATE_EX.deduction)}원`,
    // 공제 금액
    `직계존속 합산 ${chun(G.ascendant)} 한도`, `합산 ${man(G.ascendant)}만 한도`, `공제 합계 ${man(G.adultDescendant)}만`,
    `한도(${chun(G.adultDescendant)})`, `1인당 ${chun(G.adultDescendant)}원까지`, `합쳐 ${chun(G.adultDescendant)}원`,
    `+${man(G.minorDescendant)}만`, `+${man(G.adultDescendant)}만`, `${chun(G.adultDescendant)}원(미성년자 ${chun(G.minorDescendant)}원)`,
    `공제는 ${chun(G.minorDescendant)}원인데`, `한도가 ${chun(G.adultDescendant)}원으로`, `성인 ${chun(G.adultDescendant)}원)`,
    eokMan(2 * G.minorDescendant + 3 * G.adultDescendant),
    `${chun(FIN.fullUpTo)}↓ 전액`, `${eok(FIN.flatUpTo)}↓ ${chun(FIN.flat)}`, `초과 ${pc(FIN.rate)}`, `최대 ${eok(FIN.max)})`,
    `최대 ${eok(COHABIT_HOME_DEDUCTION_MAX)})`,
    `증빙 없어도 ${man(FUNERAL_DEDUCTION_MIN)}만원`, `최소 ${man(FUNERAL_DEDUCTION_MIN)}만`, `한도 ${man(FUNERAL_DEDUCTION_MAX)}만`,
    `장례비 최대 ${man(FUNERAL_DEDUCTION_PARTS.funeralMax)}만원`, `${man(FUNERAL_DEDUCTION_PARTS.enshrineMax)}만원까지`,
    `일괄공제 ${eok(INHERITANCE_LUMP_SUM_DEDUCTION)}`, `일괄공제(${eok(INHERITANCE_LUMP_SUM_DEDUCTION)}`, `기초공제 ${eok(INHERITANCE_BASIC_DEDUCTION)}`,
    `금액이 ${eok(INHERITANCE_LUMP_SUM_DEDUCTION)}`, `최소 ${eok(SPOUSE_INHERITANCE_DEDUCTION_MIN)}원`,
    `최대 ${eok(SPOUSE_INHERITANCE_DEDUCTION_MAX)}`, `${(INHERITANCE_LUMP_SUM_DEDUCTION + SPOUSE_INHERITANCE_DEDUCTION_MIN) / EOK}억까지는`,
    // 기타친족 범위(§53 4호) — 어떤 촌수든 손으로 치지 않는다(2025.3.14 개정 전 '6촌·4촌'이 남아 있던 자리)
    ...Array.from({ length: 9 }, (_, i) => `${i + 1}촌 이내`),
    // 민법 법정상속분·유류분
    `${W}/${W + 2}`, `(${W} : 1)`, `배우자 ${W},`, `${W + 2}에서`, `${Math.round((W - 1) * 10)}할을 더해`,
    S1.spouse, S1.each, S2.spouse, S2.each, S3.spouse, S3.each, reducedFracText(S2.eachNum, S2.den * FS.descendant),
    `1/${FS.descendant}`, `1/${FS.ascendant}`, dotDate(SIBLING_FORCED_SHARE_VOID_FROM), korYM(SIBLING_FORCED_SHARE_VOID_FROM),
    // 신고 기한·분할 기한·분납
    `<strong>${FD.inheritance}개월`, `${FD.inheritanceAbroad}개월입니다`, `<strong>${FD.gift}개월`, `딱 ${FD.gift}개월`,
    `${SPOUSE_SPLIT_DEADLINE_MONTHS}개월`, deadline(FD.inheritance), deadline(FD.gift),
    `${chun(SPLIT_PAYMENT_OVER.installment)}원을 넘으면`, `${chun(SPLIT_PAYMENT_OVER.deferred)}원을 넘으면`,
    // 주택 증여 취득세 — lib/krAcquisitionTax(GIFT_ACQ_TEXT)
    `(${GIFT_ACQ_TEXT.base}면`, `기준 ${GIFT_ACQ_TEXT.base}`, GIFT_ACQ_TEXT.total, GIFT_ACQ_TEXT.total85, GIFT_ACQ_TEXT.heavyTotal,
    `${GIFT_ACQ_TEXT.heavy} 중과`, `증여하면 ${GIFT_ACQ_TEXT.heavy}`, `시가표준액 ${GIFT_ACQ_TEXT.heavyMinStd}`,
    `${GIFT_ACQ_TEXT.marketValueYear}년부터`, `전용 ${GIFT_ACQ_TEXT.area}`, `(공시가격) ${GIFT_ACQ_TEXT.heavyMinStd}원`,
    // 그 밖의 문맥
    `증여액 ${ADD.heir}년`, `'${man(G.minorDescendant)}만'`, `< ${ADULT_AGE}`, `${GIFT_DEDUCTION_PERIOD_YEARS}년 이상 간격`,
    ...[0, 1, 2, 3, 4].map(i => `age: ${i * GIFT_DEDUCTION_PERIOD_YEARS},`),
  ])
  // 계산 코드 — 법정상속분 가중·배우자 공제 시뮬 지점
  describe('계산 코드', () => noHandTyped([`${IN}inheritanceUtils.ts`], [
    `${W} /`, `${W} +`, `+ ${W}`, SPOUSE_INHERITANCE_DEDUCTION_MIN.toLocaleString('en-US').replace(/,/g, '_'),
    `? ${1 / FS.descendant} :`, `: 1 / ${FS.ascendant}`,
  ]))
})
