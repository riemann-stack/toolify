/* ──────────────────────────────────────────────────────
   finance/salary/salaryUtils.ts
   실수령액·역산·인상 시뮬·시급·연봉표·비과세 — 요율은 그 해(기본 = 오늘이 속한 해, 1월 1일에 넘어감)
   요율·세율표·공제 단일 소스: lib/krInsuranceRates.ts · lib/krIncomeTax.ts · lib/krYearEndTax.ts
   ────────────────────────────────────────────────────── */

import {
  progressiveTax, earnedIncomeDeduction, earnedTaxCredit, LOCAL_INCOME_TAX_RATIO,
  NONTAX_MEAL_MONTHLY, NONTAX_CAR_MONTHLY, NONTAX_CHILDCARE_MONTHLY, NONTAX_CHILDCARE_MAX_AGE, NONTAX_RESEARCH_MONTHLY,
} from '@/lib/krIncomeTax'
import {
  insuranceRatesFor, WORK_HOURS_WEEK, MONTHLY_WORK_HOURS,
  PENSION_BASE_CURRENT, clampPensionBase, type PensionBasePeriod,
} from '@/lib/krInsuranceRates'
import { todayStr, yearOf } from '@/lib/date'
import { PERSONAL_DEDUCTION, childTaxCredit } from '@/lib/krYearEndTax'
import type { QuickAnswerSpec } from '@/lib/quickAnswer'

/* ─── 4대보험 요율 (근로자 부담분) — lib/krInsuranceRates 연도표에서 파생 ─── */
/** %값 → 소수 (부동소수 오차 제거: % 기준 소수 6자리 반올림. 예: 0.9/100 → 정확히 0.009) */
const frac = (pct: number) => Math.round(pct * 1e6) / 1e8

/** 그 해 근로자 부담 요율(소수). 요율표에 없는 해는 가장 가까운 앞 해(lib insuranceRatesFor — fallback=true).
 *  예: 2026 = 국민연금 4.75%·건강 3.595%·장기요양 건보료의 13.14%(0.9448 ÷ 7.19)·고용 0.9%
 *      2027 = 국민연금 5%·건강 3.595%·장기요양 13.9%(0.9994 ÷ 7.19)·고용 0.9% */
export function salaryRates(year: number) {
  const { year: rateYear, rates: r, fallback } = insuranceRatesFor(year)
  return {
    year: rateYear,
    fallback,
    nationalPension:   frac(r.pension.employee),
    healthInsurance:   frac(r.health.employee),
    longTermCareRatio: Math.round(r.ltc.rateOfSalary / r.health.total * 1e4) / 1e4,
    employmentIns:     frac(r.unemp.employee),
  }
}
export type SalaryRates = ReturnType<typeof salaryRates>

/** 날짜('YYYY-MM-DD') → 이 계산기가 쓰는 요율 연도. 서버(빌드)의 todayStr()은 한국 날짜라 1월 1일 0시 재빌드부터 새해 요율.
 *  모듈 상수로 두지 않는다 — 시간 단위로 다시 그리는 홈(ISR)이 해를 넘겨도 문구·계산이 같은 해를 쓰게 부를 때 계산 */
export const salaryRateYearAt = (date: string) => insuranceRatesFor(yearOf(date)).year

/* 국민연금 기준소득월액 상·하한 — lib 스케줄(매년 7월 개정)에서 '오늘' 기준 구간.
   서버(page.tsx) 표·문구는 빌드 시점 값으로 정적 생성된다. 클라이언트(SalaryClient) 초기 렌더의 기본 입력
   (연봉 5,000만 → 월 약 417만)은 어느 구간의 상·하한에도 걸리지 않아 빌드일·방문일이 달라도 SSG와 동일하다.
   특정 시점으로 고정하려면 calcSalary({ ..., pensionBase: pensionBaseAt('2026-07') })처럼 명시. */
export const SALARY_PENSION_BASE: PensionBasePeriod = PENSION_BASE_CURRENT

/* ─── 비과세 항목 ─── */
export interface NonTaxableItem {
  id: string
  name: string
  monthlyMax: number
  desc: string
  recommended: boolean
}

/** 원 → 'N만원' (만 단위로 나눠떨어지는 법정 금액 문구용, 반올림 없음) */
export const manwonText = (n: number) => `${(n / 10_000).toLocaleString('ko-KR')}만원`

/* 한도는 lib/krIncomeTax 비과세 한도(소득세법 §12 3호·시행령 §12) 단일 소스 */
export const NON_TAXABLE_ITEMS: NonTaxableItem[] = [
  { id: 'meal',      name: '식대',           monthlyMax: NONTAX_MEAL_MONTHLY,
    desc: `월 ${manwonText(NONTAX_MEAL_MONTHLY)}까지 비과세`, recommended: true },
  { id: 'transport', name: '자가운전보조금', monthlyMax: NONTAX_CAR_MONTHLY,
    desc: `본인 차량 업무 사용 시 월 ${manwonText(NONTAX_CAR_MONTHLY)}`,     recommended: false },
  { id: 'childcare', name: '육아수당',       monthlyMax: NONTAX_CHILDCARE_MONTHLY,
    desc: `${NONTAX_CHILDCARE_MAX_AGE}세 이하 자녀 1명당 월 ${manwonText(NONTAX_CHILDCARE_MONTHLY)} (1명 기준)`, recommended: false },
  { id: 'research',  name: '연구활동비',     monthlyMax: NONTAX_RESEARCH_MONTHLY,
    desc: '연구원 등 특정 직군',                 recommended: false },
]

/* ─── 근로소득세 (간이세액표 근사 = 연 결정세액 ÷ 12) ───
   기존 구현은 종합소득세 한계세율을 '월 급여'에 그대로 적용해 세금이 ~3배 과대 →
   근로소득공제·과세표준·세액공제를 반영한 연 결정세액 방식으로 교체 (실제 연봉계산기와 정합) */

// 근로소득공제 (총급여 기준, 2024~2026 동일)
// 근로소득공제·근로소득세액공제·산출세액(progressiveTax)은 lib/krIncomeTax.ts 단일소스 사용

/** 월 원천징수 소득세 근사.
    annualPension = 국민연금 본인부담 연액 (연금보험료공제, 소득세법 §51의3)
    annualOtherInsurance = 건강·장기요양·고용보험 본인부담 연액 (보험료 특별소득공제, 소득세법 §52 — 전액 공제) */
function getMonthlyIncomeTax(
  taxableMonthly: number, dependents: number, childrenCount: number,
  annualPension: number, annualOtherInsurance: number,
): number {
  const annualGross = taxableMonthly * 12
  if (annualGross <= 0) return 0
  const earnedIncome = Math.max(0, annualGross - earnedIncomeDeduction(annualGross))
  const personalDeduction = PERSONAL_DEDUCTION * Math.max(1, dependents)  // 기본공제 (본인+부양 1인당, lib/krYearEndTax)
  const taxBase = Math.max(0, earnedIncome - personalDeduction - annualPension - annualOtherInsurance)
  const computedTax = progressiveTax(taxBase)
  const credit = earnedTaxCredit(computedTax, annualGross)
  // 자녀세액공제 금액(1명 25만·2명 55만·3명 이상 55만 + 40만/명, lib/krYearEndTax) — 자녀 수는 간이세액표 기준
  // 나이(lib/krIncomeTax WITHHOLDING_CHILD_AGE, 8~20세)로 센 값
  const childCredit = childTaxCredit(childrenCount)
  const decidedAnnual = Math.max(0, computedTax - credit - childCredit)
  return Math.floor(decidedAnnual / 12 / 10) * 10
}

/** 월 원천징수 소득세 + 지방소득세(소득세의 10%, 10원 미만 절사) — calcSalary와 같은 계산.
    국민연금 요율이 다른 해를 추정할 때처럼 공제액만 바꿔 세금을 다시 구할 때 쓴다(가이드 G2).
    pensionMonthly·otherInsMonthly = 국민연금·(건강+장기요양+고용보험) 본인부담 월액 */
export function monthlyWithholding(
  taxableMonthly: number, dependents: number, childrenCount: number,
  pensionMonthly: number, otherInsMonthly: number,
): { incomeTax: number; localTax: number; totalTax: number } {
  const incomeTax = getMonthlyIncomeTax(taxableMonthly, dependents, childrenCount, pensionMonthly * 12, otherInsMonthly * 12)
  const localTax = Math.floor(incomeTax * LOCAL_INCOME_TAX_RATIO / 10) * 10
  return { incomeTax, localTax, totalTax: incomeTax + localTax }
}

/* ─── 메인 입력·결과 ─── */
export interface SalaryInput {
  grossYearly: number
  dependents: number
  childrenCount: number
  nonTaxableMonthly: number
  isInsured: boolean
  /** 국민연금 기준소득월액 상·하한 (생략 시 SALARY_PENSION_BASE = 오늘 기준 구간) */
  pensionBase?: Pick<PensionBasePeriod, 'min' | 'max'>
  /** 4대보험 요율 연도 (생략 시 오늘이 속한 해 — 서버는 한국 날짜). 클라이언트는 하이드레이션이 어긋나지 않게 asOf로 넘긴다 */
  rateYear?: number
}

export interface SalaryResult {
  grossYearly: number
  grossMonthly: number
  nonTaxableMonthly: number
  taxableMonthly: number
  pension: number
  health: number
  longTermCare: number
  employment: number
  totalInsurance: number
  incomeTax: number
  localTax: number
  totalTax: number
  totalDeduction: number
  netMonthly: number
  netYearly: number
  takeHomeRate: number  // 실수령률 %
  effectiveRate: number // 공제율 %
}

export function calcSalary(input: SalaryInput): SalaryResult {
  const rates = salaryRates(input.rateYear ?? yearOf(todayStr()))
  const grossMonthly = Math.floor(input.grossYearly / 12)
  // 비과세는 월급을 넘을 수 없다 (넘으면 도넛·공제표에 월급보다 큰 비과세가 그려짐)
  const nonTaxable = Math.min(grossMonthly, Math.max(0, input.nonTaxableMonthly))
  const taxableMonthly = Math.max(0, grossMonthly - nonTaxable)

  // 4대보험 (과세 급여 기준). 국민연금은 기준소득월액 상·하한 클램프 (국민연금법 시행령 §5)
  const pensionBase = clampPensionBase(taxableMonthly, input.pensionBase ?? SALARY_PENSION_BASE)
  const pension = input.isInsured
    ? Math.floor(pensionBase * rates.nationalPension / 10) * 10
    : 0
  const health = input.isInsured
    ? Math.floor(taxableMonthly * rates.healthInsurance / 10) * 10
    : 0
  const longTermCare = input.isInsured
    ? Math.floor(health * rates.longTermCareRatio / 10) * 10
    : 0
  const employment = input.isInsured
    ? Math.floor(taxableMonthly * rates.employmentIns / 10) * 10
    : 0
  const totalInsurance = pension + health + longTermCare + employment

  const { incomeTax, localTax, totalTax } = monthlyWithholding(
    taxableMonthly, input.dependents, input.childrenCount,
    pension, health + longTermCare + employment,
  )

  const totalDeduction = totalInsurance + totalTax
  const netMonthly = grossMonthly - totalDeduction
  const netYearly = netMonthly * 12
  const takeHomeRate = grossMonthly > 0 ? (netMonthly / grossMonthly) * 100 : 0
  const effectiveRate = grossMonthly > 0 ? (totalDeduction / grossMonthly) * 100 : 0

  return {
    grossYearly: input.grossYearly,
    grossMonthly,
    nonTaxableMonthly: nonTaxable,
    taxableMonthly,
    pension, health, longTermCare, employment, totalInsurance,
    incomeTax, localTax, totalTax,
    totalDeduction,
    netMonthly,
    netYearly,
    takeHomeRate: Math.round(takeHomeRate * 10) / 10,
    effectiveRate: Math.round(effectiveRate * 10) / 10,
  }
}

/* ─── 역산 (월 실수령 → 세전 연봉) ─── */
export interface ReverseInput {
  targetNetMonthly: number
  dependents: number
  childrenCount: number
  nonTaxableMonthly: number
  /** 국민연금 기준소득월액 상·하한 (생략 시 SALARY_PENSION_BASE) */
  pensionBase?: Pick<PensionBasePeriod, 'min' | 'max'>
  /** 4대보험 요율 연도 (생략 시 오늘이 속한 해) */
  rateYear?: number
}

export interface ReverseResult {
  grossYearly: number
  grossMonthly: number
  netMonthly: number
  totalDeduction: number
  takeHomeRate: number
  rangeLow: number   // 협상 안정 범위 하한
  rangeHigh: number
}

export function reverseCalcSalary(input: ReverseInput): ReverseResult | null {
  if (input.targetNetMonthly <= 0) return null
  // 이진 탐색 (단조 증가 함수 가정)
  let low = input.targetNetMonthly * 12
  let high = input.targetNetMonthly * 12 * 2.5
  let safety = 0
  while (high - low > 10_000 && safety++ < 100) {
    const mid = (low + high) / 2
    const r = calcSalary({
      grossYearly: mid,
      dependents: input.dependents,
      childrenCount: input.childrenCount,
      nonTaxableMonthly: input.nonTaxableMonthly,
      isInsured: true,
      pensionBase: input.pensionBase,
      rateYear: input.rateYear,
    })
    if (r.netMonthly < input.targetNetMonthly) low = mid
    else high = mid
  }
  // 10만원 단위 올림 — 반올림하면 목표 실수령에 몇백~몇천 원 못 미치는 연봉이 나올 수 있음
  const grossYearly = Math.ceil(high / 100_000) * 100_000
  const result = calcSalary({
    grossYearly, dependents: input.dependents,
    childrenCount: input.childrenCount,
    nonTaxableMonthly: input.nonTaxableMonthly, isInsured: true,
    pensionBase: input.pensionBase,
    rateYear: input.rateYear,
  })
  return {
    grossYearly,
    grossMonthly: result.grossMonthly,
    netMonthly: result.netMonthly,
    totalDeduction: result.totalDeduction,
    takeHomeRate: result.takeHomeRate,
    rangeLow:  Math.round(grossYearly * 1.012 / 100_000) * 100_000,
    rangeHigh: Math.round(grossYearly * 1.06 / 100_000) * 100_000,
  }
}

/* ─── 시급 계산 ─── */
export interface HourlyInput {
  yearly: number
  netYearly: number
  weeklyHours: number
  weeklyOvertime: number
  dailyCommuteMin: number
  vacationDays: number
}

export interface HourlyResult {
  /** 세전·세후 시급의 분모가 되는 월 기준시간 (주 40시간 이상 = 209시간, 미만이면 비례) */
  baseMonthlyHours: number
  baseHourlyGross: number
  baseHourlyNet: number
  realHourlyNet: number
  perceivedHourlyNet: number
  yearlyTotalHours: number
}

export function calcHourlyWage(input: HourlyInput): HourlyResult {
  const weeksPerYear = 52
  const workingDays = Math.max(1, 5 * weeksPerYear - input.vacationDays)

  // 공식(법정) 시급 — 주 40시간 + 주휴 = 월 209시간 기준 (lib/krInsuranceRates WORK_HOURS_WEEK·MONTHLY_WORK_HOURS).
  // 주 40시간 미만(단시간)은 소정근로·주휴가 근로시간에 비례하므로 기준시간도 비례 축소
  // (주 20시간이면 월 약 104.5시간). 슬라이더 하한이 20시간이라 주휴 요건(주 15시간 이상)은 항상 충족.
  const contractWeekly = Math.min(WORK_HOURS_WEEK, Math.max(1, input.weeklyHours))
  const baseMonthlyHours = MONTHLY_WORK_HOURS * contractWeekly / WORK_HOURS_WEEK
  const baseAnnualHours = baseMonthlyHours * 12  // 주 40시간이면 2,508h
  const baseHourlyGross = input.yearly / baseAnnualHours
  const baseHourlyNet = input.netYearly / baseAnnualHours

  // 실질·체감 시급은 '법정 기준시간 위에' 초과근무·출퇴근을 더해 산정 → 더 일할수록 시급 ↓
  // (40시간 초과 근무 + 야근)을 추가 노동시간으로 환산
  const extraWeeklyHours = Math.max(0, input.weeklyHours - WORK_HOURS_WEEK) + input.weeklyOvertime
  const realAnnualHours = baseAnnualHours + extraWeeklyHours * (workingDays / 5)
  const realHourlyNet = input.netYearly / realAnnualHours

  // 체감 = 실질 + 출퇴근 시간
  const commuteHoursYear = (input.dailyCommuteMin / 60) * workingDays
  const perceivedAnnualHours = realAnnualHours + commuteHoursYear
  const perceivedHourlyNet = input.netYearly / perceivedAnnualHours

  return {
    baseMonthlyHours: Math.round(baseMonthlyHours * 10) / 10,
    baseHourlyGross: Math.round(baseHourlyGross),
    baseHourlyNet: Math.round(baseHourlyNet),
    realHourlyNet: Math.round(realHourlyNet),
    perceivedHourlyNet: Math.round(perceivedHourlyNet),
    yearlyTotalHours: Math.round(perceivedAnnualHours),
  }
}

/* ─── 연봉 분포 ─── */
export interface Percentile {
  percentile: number
  description: string
  color: string
}

/* 경계값은 국세청 2024년 귀속 근로소득 백분위(천분위) 자료 기준 — 확인된 지점만 사용한다.
   상위 1% 진입 약 1.73억 / 상위 5% 약 1.11억 / 상위 10% 약 8,800만 / 중위 약 3,400만.
   그 사이 구간(상위 20%·35% 등)은 공표 경계가 확인되지 않아 범위 표기로 둔다. */
export function getSalaryPercentile(yearly: number): Percentile {
  if (yearly >= 173_000_000) return { percentile: 97, description: '상위 1% 이내',      color: 'var(--cat-sports)' }
  if (yearly >= 111_000_000) return { percentile: 93, description: '상위 5% 이내',      color: 'var(--cat-sports)' }
  if (yearly >= 88_000_000)  return { percentile: 88, description: '상위 10% 이내',            color: 'var(--cat-sports)' }
  if (yearly >= 34_000_000)  return { percentile: 62, description: '중위 이상 · 상위 10% 미만', color: 'var(--success)' }
  if (yearly >= 25_000_000)  return { percentile: 32, description: '중위(약 3,400만) 미만',     color: 'var(--cat-health)' }
  return                     { percentile: 12, description: '중위 미만 (하위권)',            color: 'var(--cat-life)' }
}

/* ─── 연봉표 생성 ─── */
export interface SalaryTableRow {
  yearly: number
  monthlyGross: number
  monthlyNet: number
  yearlyNet: number
  takeHomeRate: number
}

export function buildSalaryTable(
  dependents: number, childrenCount: number, nonTaxableMonthly: number, rateYear?: number,
): SalaryTableRow[] {
  const ranges: number[] = [
    18_000_000, 20_000_000, 22_000_000, 24_000_000, 25_000_000,
    26_000_000, 28_000_000, 30_000_000, 32_000_000, 35_000_000,
    38_000_000, 40_000_000, 42_000_000, 45_000_000, 48_000_000,
    50_000_000, 55_000_000, 60_000_000, 65_000_000, 70_000_000,
    75_000_000, 80_000_000, 90_000_000, 100_000_000, 120_000_000,
    150_000_000, 200_000_000,
  ]
  return ranges.map(yearly => {
    const r = calcSalary({
      grossYearly: yearly, dependents, childrenCount,
      nonTaxableMonthly, isInsured: true, rateYear,
    })
    return {
      yearly,
      monthlyGross: r.grossMonthly,
      monthlyNet: r.netMonthly,
      yearlyNet: r.netYearly,
      takeHomeRate: r.takeHomeRate,
    }
  })
}

/* ─── 월 실수령 목표 표 ─── */
export interface NetTargetRow {
  targetNetMonthly: number
  grossYearly: number
  monthlyGross: number
  takeHomeRate: number
}

export function buildNetTargetTable(
  dependents: number, childrenCount: number, nonTaxableMonthly: number,
  pensionBase?: Pick<PensionBasePeriod, 'min' | 'max'>,
  rateYear?: number,
): NetTargetRow[] {
  const targets = [2_000_000, 2_500_000, 3_000_000, 3_500_000, 4_000_000, 5_000_000, 7_000_000]
  return targets.map(t => {
    const r = reverseCalcSalary({
      targetNetMonthly: t, dependents, childrenCount, nonTaxableMonthly, pensionBase, rateYear,
    })
    return {
      targetNetMonthly: t,
      grossYearly: r?.grossYearly ?? 0,
      monthlyGross: r?.grossMonthly ?? 0,
      takeHomeRate: r?.takeHomeRate ?? 0,
    }
  })
}

/* ─── 포맷 헬퍼 ─── */
export const won = (n: number) => Math.round(n).toLocaleString('ko-KR') + '원'

// loanUtils.formatEok과 동작 통일 (음수 부호 처리·1만 미만은 원 단위 폴백)
export function formatEok(n: number): string {
  if (Math.abs(n) >= 100_000_000) {
    const eok = Math.floor(Math.abs(n) / 100_000_000)
    const man = Math.floor((Math.abs(n) % 100_000_000) / 10_000)
    const sign = n < 0 ? '-' : ''
    return man > 0 ? `${sign}${eok}억 ${man.toLocaleString()}만원` : `${sign}${eok}억원`
  }
  if (Math.abs(n) >= 10_000) {
    const man = Math.round(n / 10_000)
    // 99,995,000처럼 반올림하면 1억이 되는 값은 '10,000만원' 대신 '1억원'
    if (Math.abs(man) >= 10_000) return `${n < 0 ? '-' : ''}1억원`
    return `${man.toLocaleString('ko-KR')}만원`
  }
  return won(n)
}

export function parseAmount(s: string): number {
  if (!s) return 0
  const n = parseFloat(s.replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

/* ─── 한 줄 답(2026-12, lib/quickAnswer) — 해설 맨 위 상자와 홈 '요즘 많이 찾는 계산기' 한 줄이 같이 쓴다. 숫자는 계산기와 같은 함수로 ─── */
export function salaryQuickAnswer(today: string = todayStr()): QuickAnswerSpec {
  const gross = 50_000_000
  const rateYear = salaryRateYearAt(today)
  const r = calcSalary({ grossYearly: gross, dependents: 1, childrenCount: 0, nonTaxableMonthly: 0, isInsured: true, rateYear })
  const net = `약 ${won(r.netMonthly)}`
  return {
    q: `연봉 ${manwonText(gross)}이면 월 실수령액은?`,
    a: `매달 ${net}이에요 — 월급 ${won(r.grossMonthly)}에서 4대보험 ${won(r.totalInsurance)}, 소득세·지방소득세 ${won(r.totalTax)}을 뺀 값입니다.`,
    em: net,
    short: `연봉 ${manwonText(gross)} → 월 ${net}`,
    note: `부양가족 1명(본인)·비과세 0원 · ${rateYear}년 4대보험 요율·근로소득 간이세액표 기준`,
  }
}
