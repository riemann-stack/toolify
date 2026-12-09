/* ──────────────────────────────────────────────────────
   finance/4-insurance/fourInsuranceUtils.ts
   4대보험 핵심 계산 (근로자·사업주 부담) — 요율·상하한 단일 소스 lib/krInsuranceRates.ts
   ────────────────────────────────────────────────────── */

import {
  INSURANCE_RATES, pensionBaseAt, pensionBaseUntil, toYearMonth,
  type InsuranceRateYear, type PensionBasePeriod, type RateSet,
} from '@/lib/krInsuranceRates'
import { WEEKS_PER_MONTH } from '@/lib/krHourlyPay'
import { BENEFIT_DAYS_2019 } from '@/lib/krUnemployment'

/** 요율표(lib INSURANCE_RATES)에 있는 해 — 표에 해를 더하면 저절로 늘어난다 */
export type InsuranceYear = InsuranceRateYear

/** 알바 탭의 주 → 월 환산 주 수 4.345 — lib/krHourlyPay WEEKS_PER_MONTH(365일 ÷ 7일 ÷ 12개월 = 4.3452…)를
 *  소수 셋째 자리로 (계산기·가이드 문구가 같이 쓴다) */
export const PART_TIME_WEEKS_PER_MONTH = Math.round(WEEKS_PER_MONTH * 1000) / 1000

/** 구직급여 소정급여일수 범위 '120~270일' — 고용보험법 [별표 1](2019.10.1 이후 이직자), lib/krUnemployment BENEFIT_DAYS_2019.
 *  가이드(고용보험 카드)와 계산기(알바 탭 혜택)가 같이 쓴다 */
const UI_DAYS = Object.values(BENEFIT_DAYS_2019).flatMap(o => Object.values(o))
export const UI_BENEFIT_DAYS_RANGE = `${Math.min(...UI_DAYS)}~${Math.max(...UI_DAYS)}일`
export type CompanySize = 'under150' | 'under1000' | 'over1000'

/** 선택 연도에 적용할 국민연금 기준소득월액 상·하한 구간.
 *  상·하한은 매년 7월 개정 → '그 해 중 기준일(asOf)까지 가장 최근에 시행된 구간'을 쓴다.
 *  - 올해: asOf(오늘) 시점 구간 (예: 2026-09 → 2026.7~2027.6 구간)
 *  - 지난해: 그 해 12월 시점 구간 (예: 2025 → 2025.7~2026.6 구간)
 *  asOf는 'YYYY-MM-DD' 또는 'YYYY-MM'. */
export function pensionBaseForYear(year: number, asOf: string): PensionBasePeriod {
  const asOfYm = toYearMonth(asOf)
  const yearEnd = toYearMonth({ year, month: 12 })
  return pensionBaseAt(asOfYm < yearEnd ? asOfYm : yearEnd)
}

/** 선택 연도 화면용 적용기간 표기. 요율(INSURANCE_RATES)은 연도 단위로 바뀌므로
 *  상·하한 구간(7월~익년 6월)을 그 해 안으로 잘라 보여준다.
 *  예: 2025 + 2025.7~2026.6 구간 → '2025년 7~12월' (2026년 1월부터는 요율 9.5%) */
export function yearViewLabel(year: number, p: PensionBasePeriod): string {
  const [fy, fm] = p.from.split('-').map(Number)
  const [ty, tm] = pensionBaseUntil(p).split('-').map(Number)
  const startM = fy < year ? 1 : fm
  const endM = ty > year ? 12 : tm
  return startM === endM ? `${year}년 ${startM}월` : `${year}년 ${startM}~${endM}월`
}

export type CalcInput = {
  monthlySalary: number
  taxFreeAmount: number
  workersCompRate: number
  companySize: CompanySize
  year: InsuranceYear
  /** 국민연금 기준소득월액 상·하한 구간 (pensionBaseForYear 결과) */
  pensionPeriod: PensionBasePeriod
}

export interface CalcResult {
  pensionEmp: number; pensionEmpr: number
  healthEmp: number;  healthEmpr: number
  ltcEmp: number;     ltcEmpr: number
  unempEmp: number;   unempEmpr: number
  workersEmp: number; workersEmpr: number
  employeeTotal: number
  employerTotal: number
  grandTotal: number
  netSalary: number
  companyTotalCost: number
  pensionBase: number
  isPensionMinApplied: boolean
  isPensionMaxApplied: boolean
  rates: RateSet
  pensionPeriod: PensionBasePeriod
}

/** 두루누리 지원액(월, 근로자 또는 사업주 한쪽) — 국민연금·고용보험 부담분 × 지원 비율, 10원 미만 버림(고시 §5①).
 *  국민연금은 고시의 월 최대 지원액까지(lib DURUNURI.pensionMonthlyCap). 고용보험 쪽 상한은 고용노동부 고시 원문을
 *  대조하지 못해 두지 않는다 */
export function durunuriSupport(
  pensionShare: number, unempShare: number,
  rule: { supportRatio: number; pensionMonthlyCap: number },
): { pension: number; unemp: number; total: number } {
  const floor10 = (v: number) => Math.floor(v / 10) * 10
  const pension = Math.min(rule.pensionMonthlyCap, floor10(pensionShare * rule.supportRatio))
  const unemp = floor10(unempShare * rule.supportRatio)
  return { pension, unemp, total: pension + unemp }
}

/** 월 보수 → 4대보험 근로자·사업주 부담 (원 미만 미절사 — 표시 단계에서 반올림) */
export function calc4Insurance(input: CalcInput): CalcResult {
  const r = INSURANCE_RATES[input.year]
  const pb = input.pensionPeriod
  const taxableSalary = Math.max(0, input.monthlySalary - input.taxFreeAmount)
  // 기준소득월액 = 보수월액을 상·하한으로 클램프 (국민연금법 시행령 §5). 보수 0이면 부과 없음.
  const pensionBase = taxableSalary > 0 ? Math.min(Math.max(taxableSalary, pb.min), pb.max) : 0

  const pensionEmp  = pensionBase * (r.pension.employee / 100)
  const pensionEmpr = pensionBase * (r.pension.employer / 100)
  const healthEmp   = taxableSalary * (r.health.employee / 100)
  const healthEmpr  = taxableSalary * (r.health.employer / 100)
  const ltcEmp      = taxableSalary * (r.ltc.employee / 100)
  const ltcEmpr     = taxableSalary * (r.ltc.employer / 100)
  const unempEmp    = taxableSalary * (r.unemp.employee / 100)
  const unempEmpr   = taxableSalary * (r.unemp.employer / 100)
  const unempExtra  = taxableSalary * (r.unemp.extra[input.companySize] / 100)
  const workersEmpr = taxableSalary * (input.workersCompRate / 100)

  const employeeTotal = pensionEmp + healthEmp + ltcEmp + unempEmp
  const employerTotal = pensionEmpr + healthEmpr + ltcEmpr + unempEmpr + unempExtra + workersEmpr

  return {
    pensionEmp, pensionEmpr,
    healthEmp,  healthEmpr,
    ltcEmp,     ltcEmpr,
    unempEmp,   unempEmpr: unempEmpr + unempExtra,
    workersEmp: 0, workersEmpr,
    employeeTotal,
    employerTotal,
    grandTotal: employeeTotal + employerTotal,
    netSalary: input.monthlySalary - employeeTotal,
    companyTotalCost: input.monthlySalary + employerTotal,
    pensionBase,
    isPensionMinApplied: taxableSalary > 0 && taxableSalary < pb.min,
    isPensionMaxApplied: taxableSalary > pb.max,
    rates: r,
    pensionPeriod: pb,
  }
}
