/* ──────────────────────────────────────────────────────
   lib/krIncomeTax.ts
   종합소득세 누진세율표 — 단일 소스 (소득세법 §55, 2023 개정 구간 · 2026년 현재 동일)
   사용처: salary · severance · freelance-tax · dividend · rent-jeonse
   ※ 만원 단위 도구(severance)는 호출부에서 ×10,000 환산해 사용
   ────────────────────────────────────────────────────── */

export interface IncomeTaxBracket {
  upTo: number       // 과세표준 상한 (원, 이하) — 마지막 구간은 Infinity
  rate: number       // 세율 (소수)
  deduction: number  // 누진공제액 (원)
}

export const BRACKETS_2026: IncomeTaxBracket[] = [
  { upTo:    14_000_000, rate: 0.06, deduction:          0 },
  { upTo:    50_000_000, rate: 0.15, deduction:  1_260_000 },
  { upTo:    88_000_000, rate: 0.24, deduction:  5_760_000 },
  { upTo:   150_000_000, rate: 0.35, deduction: 15_440_000 },
  { upTo:   300_000_000, rate: 0.38, deduction: 19_940_000 },
  { upTo:   500_000_000, rate: 0.40, deduction: 25_940_000 },
  { upTo: 1_000_000_000, rate: 0.42, deduction: 35_940_000 },
  { upTo:      Infinity, rate: 0.45, deduction: 65_940_000 },
]

/** 개인지방소득세 = 원천징수 소득세의 100분의 10 — 지방세법 §103의13①(특별징수의무). 기준일 2026-09.
 *  lib/krYearEndTax LOCAL_TAX_RATE는 이 값의 별칭 */
export const LOCAL_INCOME_TAX_RATIO = 0.1

/** 인적용역 사업소득(프리랜서·알바 '3.3%')의 원천징수세율 — 소득세법 §129①3호, 지급일 기준.
 *  2026년 세법 개정(「인적용역 사업소득 원천징수 세율 인하」, 2026.12.2 국회 본회의 의결 — 재정경제부 2026년 세법개정안
 *  상세본 28쪽): 2027.1.1 이후 지급하는 소득분부터 기타 인적용역 3% → 2%. 지방소득세(LOCAL_INCOME_TAX_RATIO)를 더하면 3.3% → 2.2%.
 *  보험판매업자·방문판매업자·음료품배달원은 간편장부대상 여부와 관계없이 3% 그대로(8월 발표안은 '간편장부대상자로서 그 소득만
 *  있는 사람'이었으나 「2026년 세제개편안 정부안 확정」 2026.9.1에서 넓혔고 국회 수정 없음), 외국인 프로선수 20%도 그대로 —
 *  이 사이트 계산기는 기타 인적용역만 다룬다.
 *  다시 바뀌면 from·after를 고친다(바뀌기 전 지급분도 계산하므로 before를 지우지 않는다). */
export const HUMAN_SERVICE_WITHHOLDING_CHANGE = { from: '2027-01-01', before: 0.03, after: 0.02 } as const
/** 보험판매업자·방문판매업자·음료품배달원(간편장부대상 여부 무관) 원천징수세율 — 개정 뒤에도 3% */
export const HUMAN_SERVICE_WITHHOLDING_SETTLED = 0.03

/** 지급일('YYYY-MM-DD') 또는 지급 연도 → 기타 인적용역 원천징수세율(소득세분) */
export function humanServiceWithholdingRateAt(when: string | number): number {
  const day = typeof when === 'number' ? `${when}-01-01` : when.slice(0, 10)
  const c = HUMAN_SERVICE_WITHHOLDING_CHANGE
  return day >= c.from ? c.after : c.before
}

/** 소득세 + 지방소득세 합계율 (2026년까지 0.033, 2027년부터 0.022) — 부동소수 꼬리 없이 */
export function humanServiceWithholdingTotalAt(when: string | number): number {
  return Math.round(humanServiceWithholdingRateAt(when) * (1 + LOCAL_INCOME_TAX_RATIO) * 1e6) / 1e6
}

/** 근로소득 원천징수 비율 선택지 — 소득세법 시행령 §194①(근로소득 간이세액표의 적용):
 *  간이세액표 해당란 세액(1)을 기준으로, 근로자가 신청하면 100분의 80 또는 100분의 120. 기준일 2026-09 */
export const WITHHOLDING_RATIO_OPTIONS = [0.8, 1, 1.2] as const

/** 근로소득 간이세액표의 자녀 세액 차감 대상 — 소득세법 시행령 §194① [별표 2] 근로소득 간이세액표(개정 2026.2.27)의
 *  '공제대상가족 중 8세 이상 20세 이하 자녀'. 매달 원천징수에만 쓰는 기준으로, 연말정산 자녀세액공제(소득세법 §59의2,
 *  2026.4.21 개정 — lib/krYearEndTax CHILD_CREDIT_AGE_RULES, 2026 귀속 9세 이상)와 다르다. 기준일 2026-12
 *  (별표 2가 바뀌면 여기만 고친다) */
export const WITHHOLDING_CHILD_AGE = { min: 8, max: 20 } as const

/** 과세표준(원)이 속한 누진세율 구간 */
export function bracketOf(taxBase: number): IncomeTaxBracket {
  return BRACKETS_2026.find(b => taxBase <= b.upTo) ?? BRACKETS_2026[BRACKETS_2026.length - 1]
}

/** 과세표준(원) → 산출세액(원). 누진공제 방식 */
export function progressiveTax(taxBase: number): number {
  if (taxBase <= 0) return 0
  const b = bracketOf(taxBase)
  return Math.max(0, taxBase * b.rate - b.deduction)
}

/** 과세표준(원)이 속한 구간의 한계세율.
 *  localTax: true → 지방소득세 10% 포함 (예: 0.15 → 0.165 · 부동소수 오차 제거를 위해 소수 4자리 반올림) */
export function marginalRate(taxBase: number, opts?: { localTax?: boolean }): number {
  const b = bracketOf(Math.max(0, taxBase))
  return opts?.localTax ? Math.round(b.rate * (1 + LOCAL_INCOME_TAX_RATIO) * 10_000) / 10_000 : b.rate
}

/* ── 종합소득(사업소득) 신고 기준값 — freelance-tax 계산기·가이드 문구 ──
   소득세법(§50·§56의2·§59의3·§59의4·§77·§81의5)·같은 법 시행령(§132④·§140·§147①)·국세기본법(§45의2·§47의2·§47의4)·
   같은 법 시행령 §27의4. 기준일 2026-12-04(국가법령정보센터 현행 조문 대조). */

/** 기본공제 대상 직계존속 — 60세 이상 (소득세법 §50①3호가목) */
export const DEPENDENT_PARENT_MIN_AGE = 60

/** 연금계좌 세액공제 15%가 붙는 종합소득금액 상한 — 4,500만원 '이하'(초과면 12%). 근로소득만 있으면 총급여 5,500만원 이하
 *  (소득세법 §59의3① — 총급여 기준은 lib/krYearEndTax PENSION_CREDIT_GROSS_CUT, 율·납입 한도도 krYearEndTax) */
export const PENSION_CREDIT_INCOME_CUT = 45_000_000

/** 근로소득이 없는 종합소득자(성실사업자 제외)의 표준세액공제 — 연 7만원 (소득세법 §59의4⑨2호나목) */
export const STANDARD_TAX_CREDIT_NON_WAGE = 70_000

/** 기장세액공제 — 간편장부대상자가 복식부기로 기장해 신고하면 사업소득분 산출세액의 20%, 100만원 한도 (소득세법 §56의2①) */
export const BOOKKEEPING_TAX_CREDIT = { rate: 0.2, cap: 1_000_000 } as const

/** 분할납부 — 납부할 세액이 1,000만원을 넘으면 일부를 납부기한이 지난 뒤 2개월 안에 나눠 낼 수 있다 (소득세법 §77, 시행령 §140) */
export const INSTALLMENT_PAYMENT = { over: 10_000_000, months: 2 } as const

/** 종합소득세 신고·납부 가산세 */
export const FILING_PENALTY = {
  /** 무신고가산세 — 납부세액의 20% (국세기본법 §47의2①2호) */
  noFiling: 0.2,
  /** 부정행위로 무신고 — 40% (§47의2①1호, 역외거래 60%는 생략) */
  fraudNoFiling: 0.4,
  /** 복식부기의무자는 수입금액의 1만분의 7과 비교해 큰 금액 (§47의2②) */
  bookRequiredRevenueRate: 0.0007,
  /** 납부지연가산세 — 미납세액 × 1일 10만분의 22 (§47의4①1호, 시행령 §27의4①) */
  latePaymentDaily: 0.00022,
  /** 무기장가산세 — 산출세액(기장하지 않은 소득분)의 20% (소득세법 §81의5) */
  noBookkeeping: 0.2,
  /** 무기장가산세를 물리지 않는 소규모사업자 — 직전 과세기간 사업소득 수입금액 4,800만원 미달(신규사업자 포함, 시행령 §147①·§132④) */
  noBookkeepingExemptBelow: 48_000_000,
} as const

/** 기한 후 신고·경정청구로 환급을 되찾을 수 있는 기간 — 법정신고기한이 지난 후 5년 이내 (국세기본법 §45의2①) */
export const REFUND_CLAIM_YEARS = 5

/* ── 근로소득 비과세 한도 (salary 계산기 비과세 항목·가이드 표) ──
   소득세법 §12 3호와 같은 법 시행령 §12(실비변상적 급여)·§17(생산직 야간근로수당 등). 기준일 2026-12
   (시행령 2026.2.27 개정 반영). 회사가 해당 명목으로 지급하고 요건을 갖춰야 비과세된다. */
/** 식사대 — 법 §12 3호 러목: 식사 등을 제공받지 않는 근로자가 받는 월 20만원 이하 */
export const NONTAX_MEAL_MONTHLY = 200_000
/** 자가운전보조금 — 시행령 §12 3호: 본인 차량을 업무에 쓰고 실제 여비 대신 받는 월 20만원 이내 */
export const NONTAX_CAR_MONTHLY = 200_000
/** 출산·보육수당 — 법 §12 3호 머목 2): 과세기간 개시일 기준 6세 이하 자녀 1명당 월 20만원 이내 */
export const NONTAX_CHILDCARE_MONTHLY = 200_000
export const NONTAX_CHILDCARE_MAX_AGE = 6
/** 연구보조비·연구활동비 — 시행령 §12 12호: 연구기관·기업부설연구소 연구원 등 월 20만원 이내 */
export const NONTAX_RESEARCH_MONTHLY = 200_000
/** 취재수당 — 시행령 §12 14호: 기자 등이 취재활동과 관련해 받는 월 20만원 이내 */
export const NONTAX_PRESS_MONTHLY = 200_000
/** 생산직 등 연장·야간·휴일근로수당 — 법 §12 3호 더목, 시행령 §17②1호 연 240만원 이하.
 *  대상: 시행령 §17① 월정액급여 260만원 이하 · 직전 과세기간 총급여 3,700만원 이하 (2026.2.27 개정) */
export const NONTAX_PRODUCTION_OVERTIME = {
  annualMax: 2_400_000,
  monthlyWageMax: 2_600_000,
  prevYearGrossMax: 37_000_000,
} as const

/* ── 근로소득 (salary·year-end-tax 공유 단일소스, 2024~2026 동일) ── */

/** 근로소득공제 (총급여 → 공제액, 상한 2,000만원). 소득세법 §47 */
export function earnedIncomeDeduction(annualGross: number): number {
  let d: number
  if (annualGross <= 5_000_000)        d = annualGross * 0.7
  else if (annualGross <= 15_000_000)  d = 3_500_000 + (annualGross - 5_000_000) * 0.4
  else if (annualGross <= 45_000_000)  d = 7_500_000 + (annualGross - 15_000_000) * 0.15
  else if (annualGross <= 100_000_000) d = 12_000_000 + (annualGross - 45_000_000) * 0.05
  else                                 d = 14_750_000 + (annualGross - 100_000_000) * 0.02
  return Math.min(d, 20_000_000)
}

/** 근로소득세액공제 (산출세액 기준 + 총급여별 한도). 소득세법 §59 */
export function earnedTaxCredit(computedTax: number, annualGross: number): number {
  const credit = computedTax <= 1_300_000
    ? computedTax * 0.55
    : 715_000 + (computedTax - 1_300_000) * 0.30
  let limit: number
  if (annualGross <= 33_000_000)       limit = 740_000
  else if (annualGross <= 70_000_000)  limit = Math.max(660_000, 740_000 - (annualGross - 33_000_000) * 0.008)
  else if (annualGross <= 120_000_000) limit = Math.max(500_000, 660_000 - (annualGross - 70_000_000) * 0.5)
  else                                 limit = Math.max(200_000, 500_000 - (annualGross - 120_000_000) * 0.5)
  return Math.min(credit, limit)
}

// ── A 노무 점검(2026-12-04) ──
/* 퇴직소득세 — 단일 소스 (사용처: finance/severance). 기준일 2026-12-04, 국가법령정보센터 원문(legalize-kr 미러)으로 대조.
   · §48①  퇴직소득금액에서 1호 근속연수공제를 빼고, 근속연수로 나누고 12를 곱한 '환산급여'에서 2호 환산급여공제를 뺀다
           (근속연수는 1년 미만 기간을 1년으로 본다). §48② 퇴직소득금액이 근속연수공제보다 적으면 그 금액만 공제
   · §55②  퇴직소득 산출세액 = 퇴직소득과세표준 × §55① 세율 → 12로 나눈 금액 × 근속연수
   · §129①5의3  퇴직소득을 연금수령하면 원천징수세율 = 연금외수령 원천징수세율 × (실제 수령연차 10년 이하 100분의 70 ·
           10년 초과 20년 이하 100분의 60 · 20년 초과 100분의 50) — 다목은 법률 제16834호(2019.12.31, 2020.1.1 시행)
   표 금액은 원. 만원 단위 도구는 unit = 10_000을 넘긴다(표 금액이 모두 만원의 정수배라 나눗셈이 정확하다). */

/** §48①1호 근속연수공제 — fromYears년 초과 upToYears년 이하: base + perYear × (근속연수 − fromYears) */
export const RETIREMENT_SERVICE_DEDUCTION: readonly { upToYears: number; fromYears: number; base: number; perYear: number }[] = [
  { upToYears: 5,        fromYears: 0,  base: 0,          perYear: 1_000_000 },
  { upToYears: 10,       fromYears: 5,  base: 5_000_000,  perYear: 2_000_000 },
  { upToYears: 20,       fromYears: 10, base: 15_000_000, perYear: 2_500_000 },
  { upToYears: Infinity, fromYears: 20, base: 40_000_000, perYear: 3_000_000 },
]

/** §48①2호 환산급여공제 — from 초과 upTo 이하: base + (환산급여 − from) × rate */
export const RETIREMENT_CONVERTED_DEDUCTION: readonly { upTo: number; from: number; base: number; rate: number }[] = [
  { upTo: 8_000_000,   from: 0,           base: 0,           rate: 1 },
  { upTo: 70_000_000,  from: 8_000_000,   base: 8_000_000,   rate: 0.6 },
  { upTo: 100_000_000, from: 70_000_000,  base: 45_200_000,  rate: 0.55 },
  { upTo: 300_000_000, from: 100_000_000, base: 61_700_000,  rate: 0.45 },
  { upTo: Infinity,    from: 300_000_000, base: 151_700_000, rate: 0.35 },
]

/** §48①·§55②2호 — 환산급여를 만들 때 곱하고(÷ 근속연수 × 12), 산출세액을 되돌릴 때 나누는(÷ 12 × 근속연수) 수 */
export const RETIREMENT_ANNUALIZE_MONTHS = 12

/** 근속연수(정수, 1년 미만 절상한 값) → 근속연수공제. unit = 10_000이면 만원 */
export function retirementServiceDeduction(years: number, unit = 1): number {
  if (years <= 0) return 0
  const t = RETIREMENT_SERVICE_DEDUCTION
  const b = t.find(r => years <= r.upToYears) ?? t[t.length - 1]
  return b.base / unit + (b.perYear / unit) * (years - b.fromYears)
}

/** 환산급여 → 환산급여공제. unit = 10_000이면 만원(입력·결과 모두) */
export function retirementConvertedDeduction(converted: number, unit = 1): number {
  const t = RETIREMENT_CONVERTED_DEDUCTION
  const b = t.find(r => converted <= r.upTo / unit) ?? t[t.length - 1]
  return b.base / unit + (converted - b.from / unit) * b.rate
}

/** §129①5의3 — 퇴직소득을 연금으로 받을 때 원천징수세율(연금외수령 세율 대비 비율), 실제 수령연차 upToYear년 이하 */
export const RETIREMENT_ANNUITY_WITHHOLDING_SHARE: readonly { upToYear: number; share: number }[] = [
  { upToYear: 10,       share: 0.7 },
  { upToYear: 20,       share: 0.6 },
  { upToYear: Infinity, share: 0.5 },
]
