/* 퇴직금 실수령액 계산기 — 데이터·계산 유틸 (2023 개정 세법 반영) */

import {
  BRACKETS_2026,
  LOCAL_INCOME_TAX_RATIO,
  progressiveTax,
  RETIREMENT_ANNUALIZE_MONTHS,
  retirementConvertedDeduction,
  retirementServiceDeduction,
} from '@/lib/krIncomeTax'
import { MONTHLY_WORK_HOURS } from '@/lib/krInsuranceRates'
import { AVG_WAGE_MONTHS, RETIREMENT_PAY } from '@/lib/krLabor'

export type PensionMode = 'normal' | 'db' | 'dc' | 'irp'

/* ─────────────────────────────────────────────
   날짜 유틸
   ───────────────────────────────────────────── */

/** YYYY-MM-DD → Date */
export function parseDate(iso: string): Date {
  return new Date(iso + 'T00:00:00')
}

/** Date → YYYY-MM-DD */
export function isoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

/** 두 날짜 사이 일수 (포함, +1) */
export function daysBetween(start: Date, end: Date): number {
  const ms = end.getTime() - start.getTime()
  return Math.floor(ms / 86400000) + 1
}

/** 날짜에 일수 더하기 */
export function addDays(d: Date, days: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + days)
  return r
}

/** 날짜에 개월 더하기 (음수 가능, 월말 오버플로우 방지)
 *  예: 5월 30일 − 3개월 = 2월 30일(없음) → 2월 28일로 클램프
 */
export function addMonths(d: Date, months: number): Date {
  const targetDay = d.getDate()
  const r = new Date(d.getFullYear(), d.getMonth(), 1)  // 1일로 고정해 오버플로우 차단
  r.setMonth(r.getMonth() + months)
  const lastDay = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate()  // 해당 월 말일
  r.setDate(Math.min(targetDay, lastDay))
  return r
}

/** 입사일(기산일, 초일 산입)부터 N개월 기간의 만료일 — 민법 §160②③.
 *  응당일의 전날에 만료하고, 마지막 달에 응당일이 없으면 그 달 말일에 만료.
 *  예: 2023-03-01 + 12개월 → 2024-02-29 · 2024-02-29 + 12개월 → 2025-02-28 · 2021-01-01 + 60개월 → 2025-12-31 */
export function periodEndDate(start: Date, months: number): Date {
  const targetDay = start.getDate()
  const first = new Date(start.getFullYear(), start.getMonth() + months, 1)
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  if (targetDay > lastDay) return new Date(first.getFullYear(), first.getMonth(), lastDay)
  return new Date(first.getFullYear(), first.getMonth(), targetDay - 1) // day 0 → 전월 말일
}

/** 퇴사일(마지막 재직일)까지 계속근로 N년을 채웠는가 (달력 기준, 윤일 포함 구간도 정확) */
export function hasServedYears(start: Date, end: Date, years: number): boolean {
  return end.getTime() >= periodEndDate(start, 12 * years).getTime()
}

/** 세법상 근속연수 — 입사일~퇴사일의 만 연수, 1년 미만 잔여 기간은 1년으로 절상
 *  (소득세법 §48·시행령 §105). 재직일수/365 올림은 윤일이 낀 만 N년 퇴사를 N+1년으로 과대 계산하므로 쓰지 않는다. */
export function taxServiceYears(start: Date, end: Date): number {
  if (!(end.getTime() >= start.getTime())) return 0
  let y = Math.max(0, end.getFullYear() - start.getFullYear() + 1)
  while (y > 0 && !hasServedYears(start, end, y)) y--
  // 만 y년 만료일보다 하루라도 더 근무했으면(잔여 기간 > 0) 1년 절상
  return periodEndDate(start, 12 * y).getTime() < end.getTime() ? y + 1 : y
}

/** 퇴사 전 3개월 산정기간 — 퇴사일(마지막 재직일) 포함
 *  checkEligibility의 재직일수 해석(퇴사일 포함)과 동일 기준.
 *  산정 사유 발생일(퇴직일 = 마지막 근무일 다음 날) 이전 3개월 (근로기준법 §2①6).
 *  예: 퇴사일 12월 31일 → 10월 1일 ~ 12월 31일 (92일)
 *      퇴사일 4월 30일 → 2월 1일 ~ 4월 30일 (89일, 평년) — 월말 퇴사는 직전 3개 역월 전체.
 *      (이전 구현 '3개월 전 같은 날 + 1일'은 4/30·6/30·11/30·2월 말 퇴사를 1/31·3/31·8/31·11/29부터 잡아
 *       분모가 1~2일 커지고 평균임금이 1~2% 낮게 나왔다)
 */
export function calcThreeMonthPeriod(exitDate: Date): { start: Date; end: Date; days: number } {
  const end = new Date(exitDate)              // 퇴사일 포함
  const next = addDays(end, 1)                // 퇴직일(산정 사유 발생일)
  const start = next.getDate() === 1
    ? new Date(next.getFullYear(), next.getMonth() - AVG_WAGE_MONTHS, 1) // 월말 퇴사: 직전 3개 역월 (89~92일)
    : addDays(addMonths(end, -AVG_WAGE_MONTHS), 1)          // 그 외: 3개월 전 같은 날(월말 클램프) + 1일
  return {
    start,
    end,
    days: daysBetween(start, end),
  }
}

/** 산정기간을 월별 3구간으로 분할 (월별 입력 칸용) */
export function splitMonths(start: Date, end: Date): { label: string; from: Date; to: Date; days: number }[] {
  const result: { label: string; from: Date; to: Date; days: number }[] = []
  const months: { y: number; m: number }[] = []
  const cur = new Date(start.getFullYear(), start.getMonth(), 1)
  while (cur <= end) {
    months.push({ y: cur.getFullYear(), m: cur.getMonth() })
    cur.setMonth(cur.getMonth() + 1)
  }
  months.forEach(({ y, m }) => {
    const monthStart = new Date(y, m, 1)
    const monthEnd = new Date(y, m + 1, 0)
    const from = monthStart < start ? start : monthStart
    const to = monthEnd > end ? end : monthEnd
    if (from <= to) {
      const label = `${y}년 ${m + 1}월 ${from.getDate()}일~${to.getDate()}일`
      result.push({ label, from, to, days: daysBetween(from, to) })
    }
  })
  return result
}

/* ─────────────────────────────────────────────
   평균임금 / 통상임금
   ───────────────────────────────────────────── */

export interface WageInputs {
  monthlyBase: number[]       // 각 구간 기본급 (만원)
  monthlyAllowance: number[]  // 각 구간 고정수당 (만원)
  yearlyBonusMan: number      // 최근 1년 상여금 총액 (만원)
  unusedLeaveMan: number      // 미사용 연차수당 (만원)
}

/** 3개월 임금 총액 (만원) */
export function calcThreeMonthTotal(inp: WageInputs): {
  baseTotal: number
  allowanceTotal: number
  bonusPortion: number
  leavePortion: number
  total: number
} {
  const baseTotal = inp.monthlyBase.reduce((a, b) => a + b, 0)
  const allowanceTotal = inp.monthlyAllowance.reduce((a, b) => a + b, 0)
  const bonusPortion = inp.yearlyBonusMan * AVG_WAGE_MONTHS / 12
  const leavePortion = inp.unusedLeaveMan * AVG_WAGE_MONTHS / 12
  const total = baseTotal + allowanceTotal + bonusPortion + leavePortion
  return { baseTotal, allowanceTotal, bonusPortion, leavePortion, total }
}

/** 1일 평균임금 (만원) */
export function calcAverageWageDaily(threeMonthTotalMan: number, periodDays: number): number {
  return periodDays > 0 ? threeMonthTotalMan / periodDays : 0
}

/** 1일 통상임금 (만원)
 *  월 통상임금 = 기본급 + 고정수당 (변동 X)
 *  1일 통상임금 = 월 통상임금 / 209 × 1일 소정시간
 *  본 도구: 마지막 월의 기본급+고정수당을 통상으로 가정
 */
export function calcOrdinaryWageDaily(
  monthlyOrdinaryMan: number,
  workHoursPerDay: number,
  monthlyHours = MONTHLY_WORK_HOURS,
): number {
  const hourlyMan = monthlyOrdinaryMan / monthlyHours
  return hourlyMan * workHoursPerDay
}

/* ─────────────────────────────────────────────
   퇴직금 (만원)
   퇴직금 = 1일 평균임금 × 30 × (재직일수 / 365)
   ───────────────────────────────────────────── */

export function calcSeverance(dailyWageMan: number, daysWorked: number): number {
  return dailyWageMan * RETIREMENT_PAY.daysPerYear * (daysWorked / 365)
}

/* ─────────────────────────────────────────────
   퇴직소득세 (2023 개정)
   ───────────────────────────────────────────── */

/** 근속연수공제 (만원, N = 근속연수) — 소득세법 §48①1호, 표는 lib/krIncomeTax RETIREMENT_SERVICE_DEDUCTION */
export function deductionByYears(years: number): number {
  return retirementServiceDeduction(years, 10_000)
}

/** 환산급여공제 (만원) — 소득세법 §48①2호, 표는 lib/krIncomeTax RETIREMENT_CONVERTED_DEDUCTION */
export function envDeduction(envWageMan: number): number {
  return retirementConvertedDeduction(envWageMan, 10_000)
}

/** 과세표준 → 산출세액 (만원)
 *  누진세율표 단일 소스: lib/krIncomeTax (원 단위) → 만원 단위 환산 적용 */
export function calcIncomeTax(taxableMan: number): number {
  if (taxableMan <= 0) return 0
  return progressiveTax(taxableMan * 10_000) / 10_000
}

/** 퇴직소득세 (만원) — 2023 개정 */
export interface SeveranceTaxResult {
  yearsTax: number             // 세법상 근속연수 (1년 미만 절상)
  yearsDeduction: number       // 근속연수공제 (만원)
  envWage: number              // 환산급여 (만원)
  envDeduction: number         // 환산급여공제 (만원)
  taxBase: number              // 과세표준 (만원)
  rawTax: number               // 산출세액 (만원)
  incomeTax: number            // 퇴직소득세 (rawTax × N / 12)
  localTax: number             // 지방소득세 (incomeTax × 10%)
  totalTax: number             // 합계 (만원)
  netSeverance: number         // 실수령 (만원)
  taxRatePct: number           // 세율 (%)
}

/** @param serviceYears 세법상 근속연수 (taxServiceYears — 달력 기준 만 연수, 1년 미만 절상) */
export function calcSeveranceTax(severanceMan: number, serviceYears: number): SeveranceTaxResult {
  /* 세법상 근속연수: 1년 미만은 절상하여 1년으로 (소득세법 §48·시행령 §105) — 호출측에서 taxServiceYears로 산정 */
  const yearsTax = Number.isFinite(serviceYears) ? Math.max(0, Math.ceil(serviceYears)) : 0
  if (yearsTax <= 0 || severanceMan <= 0) {
    return {
      yearsTax: 0, yearsDeduction: 0, envWage: 0, envDeduction: 0,
      taxBase: 0, rawTax: 0, incomeTax: 0, localTax: 0, totalTax: 0,
      netSeverance: severanceMan, taxRatePct: 0,
    }
  }

  const yearsDed = deductionByYears(yearsTax)
  const remained = Math.max(0, severanceMan - yearsDed)
  const envWage = remained * RETIREMENT_ANNUALIZE_MONTHS / yearsTax
  const envDed = envDeduction(envWage)
  const taxBase = Math.max(0, envWage - envDed)
  const rawTax = calcIncomeTax(taxBase)
  /* 퇴직소득세 = 산출세액 × 근속연수 / 12 */
  const incomeTax = rawTax * yearsTax / RETIREMENT_ANNUALIZE_MONTHS
  const localTax = incomeTax * LOCAL_INCOME_TAX_RATIO
  const totalTax = incomeTax + localTax
  const netSeverance = severanceMan - totalTax
  const taxRatePct = severanceMan > 0 ? (totalTax / severanceMan) * 100 : 0

  return {
    yearsTax, yearsDeduction: yearsDed, envWage, envDeduction: envDed,
    taxBase, rawTax, incomeTax, localTax, totalTax, netSeverance, taxRatePct,
  }
}

/* ─────────────────────────────────────────────
   적격성 진단
   ───────────────────────────────────────────── */

export interface Eligibility {
  eligible: boolean
  daysWorked: number
  yearsRaw: number
  reasons: string[]
  warnings: string[]
}

export function checkEligibility(start: Date, end: Date, weekHours: number): Eligibility {
  const daysWorked = daysBetween(start, end) // 입사일~퇴사일 포함
  const yearsRaw = daysWorked / 365.25
  const reasons: string[] = []
  const warnings: string[] = []

  /* 1년 요건은 달력 기준(응당일 전날) — 윤일이 낀 구간은 366일째에 1년이 됨 */
  const oneYearEnd = periodEndDate(start, 12 * RETIREMENT_PAY.minServiceYears)
  const servedOneYear = hasServedYears(start, end, RETIREMENT_PAY.minServiceYears)
  if (!servedOneYear) {
    const short = daysBetween(end, oneYearEnd) - 1
    reasons.push(`계속근로기간 ${daysWorked}일 (${RETIREMENT_PAY.minServiceYears}년까지 ${short}일 부족 — ${oneYearEnd.getFullYear()}.${oneYearEnd.getMonth() + 1}.${oneYearEnd.getDate()}까지 근무해야 충족) — 법정 퇴직금 발생 X`)
  }
  if (weekHours < RETIREMENT_PAY.minWeeklyHours) {
    reasons.push(`주 ${weekHours}시간 (${RETIREMENT_PAY.minWeeklyHours}시간 미만) — 법정 퇴직금 발생 X`)
  }
  if (servedOneYear && !hasServedYears(start, end, 2)) {
    const yr = (daysWorked / 365).toFixed(2)
    warnings.push(`재직 1~2년 구간 — 퇴직금은 재직일수에 정확히 비례 계산됩니다 (현재 약 ${yr}년치, 1년치 고정이 아님)`)
  }
  return {
    eligible: reasons.length === 0,
    daysWorked, yearsRaw,
    reasons, warnings,
  }
}

/* ─────────────────────────────────────────────
   퇴직연금 모드
   ───────────────────────────────────────────── */

export interface PensionMeta {
  id: PensionMode
  label: string
  desc: string
  calculatedSame: boolean   // 일반 퇴직금과 동일 계산?
}

export const PENSIONS: PensionMeta[] = [
  { id: 'normal', label: '일반 퇴직금',  desc: '근로기준법 기준 법정 퇴직금. 회사가 직접 지급.', calculatedSame: true },
  { id: 'db',     label: 'DB형 퇴직연금', desc: `확정급여형 — 평균임금 × ${RETIREMENT_PAY.daysPerYear} × 근속/365 (일반과 동일).`,  calculatedSame: true },
  { id: 'dc',     label: 'DC형 퇴직연금', desc: '확정기여형 — 회사 적립 + 근로자 운용. 결과 변동.',     calculatedSame: false },
  { id: 'irp',    label: 'IRP 수령',     desc: `300만원 초과 퇴직급여는 IRP 의무 이전(${RETIREMENT_PAY.irpExemptAge}세 미만). 연금 수령 시 절세.`, calculatedSame: true },
]

/* ─────────────────────────────────────────────
   페이지·계산기가 같이 쓰는 법정 숫자 문구 조각 — lib 값으로 만든다
   ───────────────────────────────────────────── */

/** 상여금·연차수당 가산 비율 '3/12' — 평균임금 3개월분(근로기준법 §2①6) ÷ 12개월 */
export const BONUS_SHARE_TEXT = `${AVG_WAGE_MONTHS}/12`
/** 지방소득세 비율(%) — 퇴직소득세의 10%(지방세법 §103의13①) */
export const LOCAL_TAX_PCT = Math.round(LOCAL_INCOME_TAX_RATIO * 100)
/** DC형 연간 부담금 하한 '1/12' — 퇴직급여법 §20①(연간 임금총액의 12분의 1 이상) */
export const DC_SHARE_TEXT = `1/${RETIREMENT_PAY.dcAnnualWageDivisor}`
/** 종합소득세 기본세율 범위 '6~45%' — 소득세법 §55①(퇴직소득도 같은 세율, §55②) */
export const BASIC_RATE_RANGE = `${Math.round(BRACKETS_2026[0].rate * 100)}~${Math.round(BRACKETS_2026[BRACKETS_2026.length - 1].rate * 100)}%`

/* ─────────────────────────────────────────────
   포맷
   ───────────────────────────────────────────── */

export const fmt = (n: number, digits = 0) =>
  n.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits })

export function fmtMan(man: number): string {
  if (Math.abs(man) >= 10000) {
    const eok = man / 10000
    return `${fmt(eok, eok < 10 ? 2 : 1)}억`
  }
  if (Math.abs(man) >= 1) return `${fmt(man, 0)}만원`
  return `${fmt(man * 10000, 0)}원`
}

export function fmtDate(d: Date): string {
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`
}
