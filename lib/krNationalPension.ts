/* 국민연금 노령연금 예상액 추정 — 법정 수치·산식 단일 소스.
   공단 '간단계산' 산식 [기본연금액 = 1.29 × (A + B) × (1 + 0.05·n/12)] 기반 추정.
   실제 연금액은 가입연도별 재평가율·소득대체율 가중과 기준소득월액 이력에 따라 달라지므로 추정값임.
   출처: 국민연금공단(nps.or.kr). A값 적용기간 2025.12~2026.11(NP_A_VALUE_PERIOD). */

import { PENSION_BASE_CURRENT, type PensionBasePeriod } from './krInsuranceRates'

export const NP_A_VALUE_2026 = 3_193_511 // A값 (전체 가입자 3년 평균소득월액, 2026 적용)
export const NP_PROPORTION_CONSTANT = 1.29 // 비례상수 — §51① '1천분의 1천290'(2025.4.2 개정, 2026 시행). 공단 간단계산도 같은 값
/** §51①1호 — A값은 연금 수급 3년 전·2년 전 연도(물가 환산)와 전년도의 평균소득월액을 '합산하여 3으로 나눈 금액'.
 *  기준일 2026-12-04, legalize-kr 미러로 원문 대조 */
export const NP_A_VALUE_AVG_YEARS = 3

/** 기준소득월액 상·하한 — 단일 소스 lib/krInsuranceRates.ts PENSION_BASE_SCHEDULE에서 파생 (매년 7월 개정).
 *  NP_INCOME_FLOOR/CAP는 '오늘'(todayStr) 기준 구간의 편의 상수. 클라이언트 SSG 렌더에서는
 *  calcPension(input.incomeBase)로 빌드일 기준 구간을 명시해 hydration 불일치를 피한다. */
export const NP_INCOME_BASE: PensionBasePeriod = PENSION_BASE_CURRENT
export const NP_INCOME_FLOOR = NP_INCOME_BASE.min
export const NP_INCOME_CAP = NP_INCOME_BASE.max

export const NP_EARLY_RATE = 0.06 // 조기노령연금 감액 (연 6% = 월 0.5%)
export const NP_DEFER_RATE = 0.072 // 연기연금 가산 (연 7.2% = 월 0.6%)
export const NP_MAX_ADJUST_YEARS = 5 // 조기·연기 최대 5년

/** 부양가족연금액 (2026, 연액). 조기·연기 보정 미적용 정액 가산. */
export const NP_DEPENDENT_SPOUSE_YEAR = 306_630 // 배우자
export const NP_DEPENDENT_OTHER_YEAR = 204_360 // 자녀·부모 1인당

export const NP_MIN_COVERAGE_MONTHS = 120 // 노령연금 최소 가입기간 (10년)

/* 가입기간과 연금액 — 국민연금법 원문(기준일 2026-12-04, legalize-kr 미러로 대조)
   · §51① 단서  가입기간이 20년을 넘으면 초과 1년(1년 미만은 매 1개월을 1/12년)마다 기본연금액에 1천분의 50을 더한다
   · §63①      노령연금액 — 1호 20년 이상: 기본연금액 전액, 2호 10년 이상 20년 미만: 기본연금액의 1천분의 500 +
                10년을 초과하는 1년(1년 미만은 매 1개월을 1/12년)마다 1천분의 50
   · §61①      가입기간 10년 이상(NP_MIN_COVERAGE_MONTHS)이면 노령연금 */
/** §51① 단서·§63①1호 — 지급률 100%가 되고, 넘는 달부터 기본연금액이 늘어나는 가입월수 (20년) */
export const NP_FULL_COVERAGE_MONTHS = 240
/** §51① 단서 — 20년 초과 가입 1년마다 기본연금액에 더하는 비율 (1천분의 50) */
export const NP_EXTRA_RATE_PER_YEAR = 0.05
/** §63①2호 — 가입 10년일 때 지급률 (1천분의 500) */
export const NP_PAY_RATE_BASE = 0.5
/** §63①2호 — 10년을 넘는 가입 1년마다 더하는 지급률 (1천분의 50) */
export const NP_PAY_RATE_PER_YEAR = 0.05

/** A값 적용기간 'YYYY-MM' — 머리 주석에 적혀 있던 기간(보건복지부 고시 · 국민연금공단 안내)을 상수로 옮긴 것.
 *  고시 원문은 2026-12 점검 때 닿지 못해 다시 대조하지 못했다. NP_A_VALUE_2026을 바꿀 때 함께 고친다 */
export const NP_A_VALUE_PERIOD = { from: '2025-12', to: '2026-11' } as const
/** A값 적용기간 표기 — 예: "2025.12~2026.11" */
export const npAValuePeriodLabel = (p: { from: string; to: string } = NP_A_VALUE_PERIOD): string =>
  `${p.from.replace('-', '.')}~${p.to.replace('-', '.')}`

/** §8① — 당연적용사업장의 18세 이상 60세 미만 근로자·사용자는 사업장가입자 */
export const NP_WORKPLACE_AGE = { min: 18, below: 60 } as const

/** 노령연금 정상 수급개시연령 — §61①(60세)에 부칙 <법률 제8541호, 2007.7.23> §8이 출생연도별로 더하는 나이
 *  (1953~1956년생 +1, 1957~1960년생 +2, 1961~1964년생 +3, 1965~1968년생 +4, 1969년 이후 +5).
 *  toBirthYear 이하 출생자가 그 행(오름차순, 마지막 행은 그 뒤 모두). 기준일 2026-12 */
export const NP_START_AGE_SCHEDULE: readonly { toBirthYear: number; age: number }[] = [
  { toBirthYear: 1952, age: 60 },
  { toBirthYear: 1956, age: 61 },
  { toBirthYear: 1960, age: 62 },
  { toBirthYear: 1964, age: 63 },
  { toBirthYear: 1968, age: 64 },
  { toBirthYear: Infinity, age: 65 },
]

/** 출생연도 → 노령연금 정상 수급개시연령 (만 나이) */
export function pensionStartAge(birthYear: number): number {
  const last = NP_START_AGE_SCHEDULE.length - 1
  for (let i = 0; i < last; i++) if (birthYear <= NP_START_AGE_SCHEDULE[i].toBirthYear) return NP_START_AGE_SCHEDULE[i].age
  return NP_START_AGE_SCHEDULE[last].age
}

/** 그해(year)나 그 뒤에 정상 노령연금을 받기 시작하는 출생연도들의 수급개시연령 범위 — 예: 2026 → { min: 63, max: 65 }
 *  (행의 마지막 출생연도 + 개시연령이 year 이상인 행들. 마지막 행은 늘 포함) */
export function npStartAgesFrom(year: number): { min: number; max: number } {
  const ages = NP_START_AGE_SCHEDULE.filter(r => r.toBirthYear + r.age >= year).map(r => r.age)
  return { min: Math.min(...ages), max: Math.max(...ages) }
}

/** 수급개시연령 표의 출생연도 구간 표기 — '1952년 이전' · '1953~1956년생' · '1969년생 이후' */
export function npStartAgeRowLabel(i: number): string {
  const row = NP_START_AGE_SCHEDULE[i]
  if (i === 0) return `${row.toBirthYear}년 이전`
  const from = NP_START_AGE_SCHEDULE[i - 1].toBirthYear + 1
  return i === NP_START_AGE_SCHEDULE.length - 1 ? `${from}년생 이후` : `${from}~${row.toBirthYear}년생`
}

export type PensionMode = 'normal' | 'early' | 'defer'

export interface PensionInput {
  totalMonths: number // 총 가입월수
  avgIncome: number   // 평균 기준소득월액 (B값, 클램프 전)
  mode: PensionMode
  adjustYears: number // 조기/연기 연수 (0~5)
  spouse: boolean
  dependents: number  // 자녀·부모 수
  /** 기준소득월액 상·하한 구간 (생략 시 NP_INCOME_BASE = 오늘 기준 구간) */
  incomeBase?: Pick<PensionBasePeriod, 'min' | 'max'>
}

export interface PensionResult {
  eligible: boolean      // 가입 10년(120월) 이상 여부
  totalMonths: number
  B: number              // 기준소득월액 (클램프 후)
  n: number              // 20년(240월) 초과 월수
  payRate: number        // 가입기간 지급률 P (0.5~1.0, 미달 시 0)
  basicAnnual: number    // 기본연금액 연액
  oldAgeAnnual: number   // 노령연금 연액 (기본 × P)
  adjustFactor: number   // 조기/연기 보정계수
  adjustedAnnual: number // 보정 후 노령연금 연액
  dependentAnnual: number // 부양가족연금 연액
  annual: number         // 연 예상액
  monthly: number        // 월 예상액
}

/** 노령연금 월 예상액 추정 */
export function calcPension(input: PensionInput): PensionResult {
  const totalMonths = Math.max(0, Math.round(input.totalMonths))
  const base = input.incomeBase ?? NP_INCOME_BASE
  const B = Math.min(base.max, Math.max(base.min, input.avgIncome))
  const eligible = totalMonths >= NP_MIN_COVERAGE_MONTHS

  const n = Math.max(0, totalMonths - NP_FULL_COVERAGE_MONTHS) // 20년 초과분만 증액
  // 기본연금액(연액) = 비례상수 × (A + B) × (1 + 0.05 × n/12)
  const basicAnnual = NP_PROPORTION_CONSTANT * (NP_A_VALUE_2026 + B) * (1 + (NP_EXTRA_RATE_PER_YEAR * n) / 12)

  // 가입기간 지급률 P: 10년 50% → 1개월당 +5/12 %p → 20년 이상 100%.
  // (n은 240 초과분이므로 P=1 구간과 (1+0.05n/12)가 이중계산되지 않음)
  const payRate = eligible ? Math.min(1, NP_PAY_RATE_BASE + (NP_PAY_RATE_PER_YEAR * (totalMonths - NP_MIN_COVERAGE_MONTHS)) / 12) : 0
  const oldAgeAnnual = basicAnnual * payRate

  // 조기/연기 보정
  const yrs = Math.min(NP_MAX_ADJUST_YEARS, Math.max(0, input.adjustYears))
  let adjustFactor = 1
  if (input.mode === 'early') adjustFactor = 1 - NP_EARLY_RATE * yrs
  else if (input.mode === 'defer') adjustFactor = 1 + NP_DEFER_RATE * yrs
  const adjustedAnnual = oldAgeAnnual * adjustFactor

  // 부양가족연금 (수급 자격이 있을 때만, 정액 가산)
  const dependentAnnual = eligible
    ? (input.spouse ? NP_DEPENDENT_SPOUSE_YEAR : 0) +
      Math.max(0, Math.floor(input.dependents)) * NP_DEPENDENT_OTHER_YEAR
    : 0

  const annual = adjustedAnnual + dependentAnnual
  const monthly = Math.round(annual / 12)

  return {
    eligible,
    totalMonths,
    B,
    n,
    payRate,
    basicAnnual,
    oldAgeAnnual,
    adjustFactor,
    adjustedAnnual,
    dependentAnnual,
    annual,
    monthly,
  }
}
