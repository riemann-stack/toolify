/* ──────────────────────────────────────────────────────
   lib/krInsuranceRates.ts
   4대보험 요율 (2025 · 2026 · 2027) + 국민연금 기준소득월액 상·하한 기간 스케줄 — 단일 소스
   사용처: 4-insurance · salary · year-end-tax(추정) · national-pension(상·하한)
   요율 개정 시 이 파일만 갱신하면 모든 도구에 함께 반영됨
   ────────────────────────────────────────────────────── */

import { todayStr } from './date'

/* 요율은 '연도' 단위(1월 1일 개정)로 바뀌므로 연도 키.
   국민연금 기준소득월액 상·하한은 매년 7월에 바뀌므로 여기 두지 않는다 →
   아래 PENSION_BASE_SCHEDULE / pensionBaseAt()를 반드시 거칠 것. */
export type RateSet = {
  pension:    { total: number; employee: number; employer: number }                                    // %
  health:     { total: number; employee: number; employer: number }                                    // %
  ltc:        { rateOfSalary: number; employee: number; employer: number }                             // 보수월액 대비 %
  unemp:      { employee: number; employer: number; extra: { under150: number; under1000: number; over1000: number } } // %
}

/* 법정 최저시급 (시간급, 원) — 고용노동부 확정·고시.
   2026: 10,320원 (2.9% 인상, 월 209시간 기준 2,156,880원 — moel.go.kr 보도자료 news_seq=18144)
   2027: 10,700원 (3.7%·380원 인상, 월 209시간 기준 2,236,300원 — 고용노동부 2026-08-05 고시, 2027-01-01 시행) */
export const MIN_HOURLY_WAGE: Record<2025 | 2026 | 2027, number> = {
  2025: 10_030,
  2026: 10_320,
  2027: 10_700,
}

/** minHourlyWageFor가 고르는 고시 연도 — 표보다 뒤 연도는 최신 고시 연도, 앞 연도는 표의 첫 연도.
 *  문구의 'N년 최저시급' 라벨은 이 값으로 단다(다음 해 고시 전에 해가 바뀌어도 고시 연도를 그대로 밝힌다) */
export function minHourlyWageYearFor(year: number): keyof typeof MIN_HOURLY_WAGE {
  const years = (Object.keys(MIN_HOURLY_WAGE).map(Number) as (keyof typeof MIN_HOURLY_WAGE)[]).sort((a, b) => a - b)
  let pick = years[0]
  for (const y of years) if (y <= year) pick = y
  return pick
}

/** 해당 연도에 시행 중인 최저시급 — 표보다 뒤 연도는 최신 고시값, 앞 연도는 표의 첫 값 */
export function minHourlyWageFor(year: number): number {
  return MIN_HOURLY_WAGE[minHourlyWageYearFor(year)]
}

/* 법정 근로시간 기준 — 근로기준법 §50 주 40시간(1일 8시간), 주휴(§55) 포함 월 209시간.
   209 = (주 40시간 + 주휴 8시간) × 365일 ÷ 7일 ÷ 12개월 ≈ 208.57 → 올림. 고용노동부 최저임금 월 환산 고시 기준
   (위 최저시급 × 209 = 월 환산액). 기준일 2026-09 — 주 40시간제가 바뀌지 않는 한 연도와 무관. */
/** 법정 주 소정근로시간 (주휴 미포함) */
export const WORK_HOURS_WEEK = 40
/** 월 소정근로시간 — 주휴 포함, 최저임금 월 환산 기준 */
export const MONTHLY_WORK_HOURS = 209

/* 2027년 요율 (기준일 2026-12-06) — 1월 1일부터 화면·계산이 저절로 이 값으로 바뀐다(insuranceRatesFor·연도 키)
   · 국민연금 10%(각 5%): 국민연금법 §88·부칙(법률 제20903호) §4① 단계 인상 — PENSION_RATE_LAW와 같은 값
   · 건강보험 7.19%(동결): 제15차 건강보험정책심의위원회 의결(2026-09-08) — 정책브리핑 newsId=156780681
   · 장기요양 보수월액의 0.9994%(건강보험료의 13.90%): 2026년 제5차 장기요양위원회 의결(2026-10-30) — 정책브리핑 newsId=148974757
   · 고용보험 실업급여 각 0.9%: 보험료징수법 시행령 §12①2호 현행 1천분의 18(legalize-kr 미러 2026-12-06 대조).
     정부가 2.0%(각 1.0%)로 올리는 시행령 개정안을 입법예고했으나(2026-09) 개정·공포 전 — UNEMP_RATE_PROPOSAL.
     공포되면 이 값과 UNEMP_RATE_PROPOSAL.status를 고친다. 고용안정·직업능력개발(extra)은 개정안에 없어 그대로 */
export const INSURANCE_RATES: Record<2025 | 2026 | 2027, RateSet> = {
  2025: {
    pension: { total: 9.0,  employee: 4.5,    employer: 4.5 },
    health:  { total: 7.09, employee: 3.545,  employer: 3.545 },
    ltc:     { rateOfSalary: 0.9182, employee: 0.4591,  employer: 0.4591 },
    unemp:   { employee: 0.9, employer: 0.9, extra: { under150: 0.25, under1000: 0.65, over1000: 0.85 } },
  },
  2026: {
    pension: { total: 9.5,  employee: 4.75,   employer: 4.75 },
    health:  { total: 7.19, employee: 3.595,  employer: 3.595 },
    ltc:     { rateOfSalary: 0.9448, employee: 0.4724,  employer: 0.4724 },
    unemp:   { employee: 0.9, employer: 0.9, extra: { under150: 0.25, under1000: 0.65, over1000: 0.85 } },
  },
  2027: {
    pension: { total: 10,   employee: 5,      employer: 5 },
    health:  { total: 7.19, employee: 3.595,  employer: 3.595 },
    ltc:     { rateOfSalary: 0.9994, employee: 0.4997,  employer: 0.4997 },
    unemp:   { employee: 0.9, employer: 0.9, extra: { under150: 0.25, under1000: 0.65, over1000: 0.85 } },
  },
}

export type InsuranceRateYear = keyof typeof INSURANCE_RATES

/** 그 해 1월부터 적용되는 4대보험 요율. 표에 없는 해는 가장 가까운 앞 해(표보다 이르면 첫 해)의 요율로 대신하고 fallback=true.
 *  해를 날짜에서 고를 때는 lib/date yearOf(todayStr()) — 서버는 한국 날짜, 브라우저는 기기 날짜 */
export function insuranceRatesFor(year: number): { year: InsuranceRateYear; rates: RateSet; fallback: boolean } {
  const years = (Object.keys(INSURANCE_RATES).map(Number) as InsuranceRateYear[]).sort((a, b) => a - b)
  let pick = years[0]
  for (const y of years) if (y <= year) pick = y
  return { year: pick, rates: INSURANCE_RATES[pick], fallback: pick !== year }
}

/** 고용보험 실업급여 보험료율 인상 정부안 — 시행령 개정·공포 전이라 계산에는 넣지 않고 안내 문구에만 쓴다.
 *  고용노동부 고용보험위원회(2026-09-01) 의결, 보험료징수법 시행령 개정안 입법예고(2026-09). 기준일 2026-12-06 */
export const UNEMP_RATE_PROPOSAL = {
  /** 적용하려는 해 */
  year: 2027,
  /** 근로자·사업주 각 (%) — 합계 2.0% */
  employee: 1.0,
  employer: 1.0,
} as const

/* 고용안정·직업능력개발사업 보험료율(사업주만 부담) — 보험료징수법 시행령 §12①1호 (기준일 2026-12-04, legalize-kr 미러로 원문 대조)
   가목 상시 150명 미만 1만분의 25 · 나목 150명 이상 우선지원대상기업 1만분의 45 · 다목 150명 이상 1천명 미만 1만분의 65 ·
   라목 1천명 이상·국가·지방자치단체 1만분의 85. 가·다·라목은 INSURANCE_RATES[연도].unemp.extra(계산기 선택지),
   나목은 계산기가 고르게 하지 않아 안내 문구용으로 따로 둔다. 상시근로자 수 경계도 같은 조문. */
/** 시행령 §12①1호나목 — 상시 150명 이상 우선지원대상기업의 고용안정·직업능력개발 요율 (%) */
export const UNEMP_EXTRA_PRIORITY: Record<InsuranceRateYear, number> = { 2025: 0.45, 2026: 0.45, 2027: 0.45 }
/** 시행령 §12①1호 — 요율 구간을 나누는 상시근로자 수 (150명 · 1천명) */
export const UNEMP_EXTRA_HEADCOUNT = { mid: 150, large: 1_000 } as const

/** 두루누리 사회보험료 지원 사업장 — 근로자 수가 이 값 미만. 국민연금법 시행령 §73의2①(연금보험료 지원)·
 *  보험료징수법 시행령 §28①1호가·나목(고용보험료 지원). 기준일 2026-12-04, legalize-kr 미러로 원문 대조. */
export const DURUNURI_WORKERS_BELOW = 10

/* 두루누리 보수·재산·소득 기준과 지원 수준 — 고시 사항(국민연금법 시행령 §73의2④⑥·§73의3, 보험료징수법 시행령 §28③⑤·§29).
   원문: 보건복지부고시 제2026-15호 「소규모사업장 저소득근로자에 대한 연금보험료 지원 등에 관한 고시」
   (2026-01-27 발령·01-28 시행, 국가법령정보센터 첨부 PDF로 대조 — 기준일 2026-12-06). 고용보험료 지원도 같은 보수·재산·소득 기준
   (고용노동부 「가사근로자 사회보험료 지원에 관한 고시」 별지 1 유의사항 '2026년 … 월 보수 수준 270만원 미만·재산 6억원 미만·
   종합소득 4,300만원 미만'). 고시 §6①: 지원수준·요건은 2027-12-31까지 적용(그 안에 조정할 수 있음) → 2027년에도 같은 값.
   그 뒤 해는 새 고시가 나오면 기간을 늘린다(durunuriFor가 기간 밖이면 마지막 기준 + inForce=false). */
export const DURUNURI = {
  /** 월평균보수(국민연금은 기준소득월액)가 이 금액 '미만'이면 지원 대상 — 고시 §2 */
  payBelow: 2_700_000,
  /** 근로자 재산(지방세법 §105 토지·건축물·주택·항공기·선박) 과세표준 합계가 이 금액 '미만' — 고시 §3 */
  propertyBelow: 600_000_000,
  /** 근로자 종합소득(소득세법 §4①1호)이 연 이 금액 '미만' — 고시 §4 */
  incomeBelow: 43_000_000,
  /** 사업주·근로자가 각각 내는 보험료의 이 비율을 지원 — 고시 §5① 80/100(10원 미만 버림) */
  supportRatio: 0.8,
  /** 국민연금 지원 월 최대(각각) — 고시 §5① */
  pensionMonthlyCap: 87_400,
  /** 2018-01-01 이후 지원받을 수 있는 개월 수 상한 — 고시 §5② */
  maxMonths: 36,
  /** 국민연금 '신규': 최초가입자이거나 지원신청일 직전 이 개월 수 동안 사업장 가입 이력이 없음 — 고시 §5① */
  pensionNewLookbackMonths: 12,
  /** 이 기준의 적용 기간 'YYYY-MM-DD' — 시행일(부칙 §1)~고시 §6① 기한 */
  from: '2026-01-28',
  through: '2027-12-31',
  /** 출처 표기용 */
  gosi: '보건복지부고시 제2026-15호',
} as const

/** 그 날짜('YYYY-MM-DD')에 쓰는 두루누리 기준 — 고시 적용 기간 밖이면 inForce=false(화면은 '고시 확인'을 덧붙인다) */
export function durunuriFor(date: string): { rule: typeof DURUNURI; inForce: boolean } {
  return { rule: DURUNURI, inForce: date >= DURUNURI.from && date <= DURUNURI.through }
}

/** 노인장기요양보험법 §2 1호 — 장기요양급여 대상 '노인등'의 나이 기준: 65세 이상(65세 미만은 노인성 질병이 있는 사람).
 *  기준일 2026-12-04, legalize-kr 미러(2026-11-27 시행본)로 원문 대조 */
export const LTC_ELDERLY_AGE = 65

/* ──────────────────────────────────────────────────────
   국민연금 연금보험료율 법정 단계 인상 — 국민연금법 제88조·2025년 개정 부칙 (2026-01-01 시행)
   사업장가입자 요율은 1998년부터 9%였고, 2026년 9.5%를 시작으로 매년 0.5%p씩 올라 2033년 13%에서 멈춘다.
   근로자·사용자가 절반씩 부담(§88). 확인: 대한민국 정책브리핑 「국가가 연금 지급 보장 법제화…내년부터 달라지는
   국민연금」(2025.12, newsId=148957270). 기준일 2026-09.
   INSURANCE_RATES에 있는 연도는 그 값을 그대로 쓰고, 그 뒤 연도만 아래 인상폭으로 늘린다(요율 값 중복 없음).
   ────────────────────────────────────────────────────── */
export const PENSION_RATE_LAW = {
  /** 인상 전 요율(9%)이 적용되기 시작한 해 — 사업장가입자 기준 */
  flatSinceYear: 1998,
  /** 해마다 오르는 폭 (%p, 근로자+사용자 합계) */
  stepTotal: 0.5,
  /** 단계 인상이 끝나는 해와 그 해의 최종 요율 (%) */
  finalYear: 2033,
  finalTotal: 13,
} as const

/** 그 해 1월부터 적용되는 사업장가입자 국민연금 요율 (전체 %, 근로자·사용자 각 절반) */
export function pensionTotalRateFor(year: number): number {
  const years = (Object.keys(INSURANCE_RATES).map(Number) as (keyof typeof INSURANCE_RATES)[]).sort((a, b) => a - b)
  const last = years[years.length - 1]
  if (year <= last) {
    let pick = years[0]
    for (const y of years) if (y <= year) pick = y
    return INSURANCE_RATES[pick].pension.total
  }
  const raised = INSURANCE_RATES[last].pension.total + PENSION_RATE_LAW.stepTotal * (year - last)
  return Math.min(PENSION_RATE_LAW.finalTotal, Math.round(raised * 1e4) / 1e4)
}

/* ──────────────────────────────────────────────────────
   산재보험 사업종류별 보험료율 — 천분율(‰). 화면 %로 쓸 때는 ÷10.
   근거: 고용노동부 고시 「2026년도 사업종류별 산재보험료율」(moel.go.kr 훈령·예규·고시 bbs_seq=20251201757),
         「2025년도 사업종류별 산재보험료율」(bbs_seq=20241201937) — 아래 대표 업종은 두 해 요율이 같다.
   · 출퇴근재해 요율 0.6‰은 전 업종 공통 별도 가산 (WORKERS_COMP_COMMUTE_PERMILLE)
   · 임금채권부담금 0.6‰은 산재보험료와 함께 사업주가 납부 (WAGE_CLAIM_LEVY_PERMILLE)
   대표 업종만 싣는다 — 사업장의 실제 사업종류·요율은 근로복지공단 고지 기준.
   ────────────────────────────────────────────────────── */
export interface WorkersCompIndustry {
  readonly key: string
  readonly name: string
  /** 사업종류별 산재보험료율 (‰, 출퇴근재해분 제외) */
  readonly permille: number
}

const WORKERS_COMP_INDUSTRIES_BASE: readonly WorkersCompIndustry[] = [
  { key: 'finance',      name: '금융·보험업',                       permille: 5 },
  { key: 'service',      name: '전문·보건·교육·여가 서비스업',       permille: 6 },
  { key: 'electronics',  name: '전기기계·정밀기구·전자제품 제조업',   permille: 6 },
  { key: 'retail',       name: '도소매·음식·숙박업',                 permille: 8 },
  { key: 'food',         name: '식료품 제조업',                      permille: 16 },
  { key: 'transport',    name: '육상·수상운수업',                    permille: 18 },
  { key: 'construction', name: '건설업',                             permille: 35 },
]

export const WORKERS_COMP_INDUSTRIES: Record<2025 | 2026, readonly WorkersCompIndustry[]> = {
  2025: WORKERS_COMP_INDUSTRIES_BASE,
  2026: WORKERS_COMP_INDUSTRIES_BASE,
}

/** 산재보험 전 업종 평균 요율 (%) — 고용노동부 발표. 2026: '평균 산재보험료율 1.47% 유지'(2025.12).
 *  2027년 요율은 연말 고시 전(기준일 2026-12-06) — 고시되면 이 표와 WORKERS_COMP_INDUSTRIES에 2027을 더한다 */
export const WORKERS_COMP_AVG: Record<2025 | 2026, number> = { 2025: 1.47, 2026: 1.47 }

/** 그 해에 쓰는 산재보험 요율 — 고시가 아직 없는 해는 가장 가까운 앞 해의 고시 요율로 대신하고 fallback=true
 *  (화면은 'N년 고시 요율'이라고 밝힌다) */
export function workersCompFor(year: number): {
  year: keyof typeof WORKERS_COMP_AVG; avg: number; industries: readonly WorkersCompIndustry[]; fallback: boolean
} {
  const years = (Object.keys(WORKERS_COMP_AVG).map(Number) as (keyof typeof WORKERS_COMP_AVG)[]).sort((a, b) => a - b)
  let pick = years[0]
  for (const y of years) if (y <= year) pick = y
  return { year: pick, avg: WORKERS_COMP_AVG[pick], industries: WORKERS_COMP_INDUSTRIES[pick], fallback: pick !== year }
}

/** 출퇴근재해 산재보험료율 (‰, 전 업종 공통) */
export const WORKERS_COMP_COMMUTE_PERMILLE = 0.6
/** 임금채권부담금 비율 (‰, 사업주 부담) */
export const WAGE_CLAIM_LEVY_PERMILLE = 0.6

/* ──────────────────────────────────────────────────────
   고용보험 월 중간 입사자의 월별보험료 산정 시작 — 보험료징수법 §16의4 개정 이력 (기준일 2026-09)
   · 2021.1.26~2023.12: 일수에 비례해 계산(일할)
   · 2024년 1월 보험료분부터: 월 중간 입사 → '해당 월의 다음 달부터' 산정, 매월 1일 입사는 그 달부터
       — 법률 제19209호(2022.12.31 공포) 부칙 §1 2호(§16의4 개정규정 2024.1.1 시행)·§2(2024년 1월 보험료분부터 적용)
   · 2027.1.1 시행: '그 사유가 발생한 날부터' 산정(실제 지급 월 보수 기준 부과 개편과 함께)
       — 법률 제21472호(2026.3.17 공포) 부칙 §1
   확인: 국가법령정보센터 원문·부칙(legalize-kr 법령 저장소 미러의 개정 이력으로 대조).
   국민연금·건강보험의 '다음 달부터'(국민연금법 §17①, 국민건강보험법 §69②)와 달리 고용보험은 2027년에 다시 바뀐다.
   ────────────────────────────────────────────────────── */
export const EI_MID_MONTH_HIRE = {
  /** 월 중간 입사자의 고용보험을 '다음 달부터' 매기기 시작한 보험료 귀속월 'YYYY-MM' */
  nextMonthSince: '2024-01',
  /** 월 중간 입사자도 '입사한 날부터' 매기는 개정 규정의 시행월 'YYYY-MM' */
  fromHireDateSince: '2027-01',
  /** 근거 법률 번호·공포일 (출처 표기용) */
  nextMonthAct: { no: 19209, promulgated: '2022-12-31' },
  fromHireDateAct: { no: 21472, promulgated: '2026-03-17' },
} as const

/* ──────────────────────────────────────────────────────
   국민연금 기준소득월액 상·하한 — 기간(월) 스케줄
   근거: 국민연금법 시행령 §5 — 전체 가입자 평균소득월액(A값) 3년 평균 변동률을 반영해
         보건복지부 장관 고시로 **매년 7월 1일 ~ 다음 해 6월 30일** 적용.
   · 2024.7~2025.6: 39만 ~ 617만
   · 2025.7~2026.6: 40만 ~ 637만
   · 2026.7~2027.6: 41만 ~ 659만 (국민연금공단 '2026년도 기준소득월액 상·하한액 조정' 안내로 확인)
   새 고시가 나오면 배열 끝에 { from: 'YYYY-07', ... }를 추가만 하면 된다(from 오름차순 유지).
   ────────────────────────────────────────────────────── */

/** 국민연금법 시행령 §5④ — 고시된 기준소득월액 상·하한의 적용기간은 '해당 연도 7월부터 다음 연도 6월까지' → 바뀌는 달 */
export const PENSION_BASE_START_MONTH = 7

export interface PensionBasePeriod {
  /** 적용 시작월 'YYYY-MM' (포함) */
  readonly from: string
  /** 기준소득월액 하한 (원) */
  readonly min: number
  /** 기준소득월액 상한 (원) */
  readonly max: number
}

export const PENSION_BASE_SCHEDULE: readonly PensionBasePeriod[] = [
  { from: '2024-07', min: 390_000, max: 6_170_000 },
  { from: '2025-07', min: 400_000, max: 6_370_000 },
  { from: '2026-07', min: 410_000, max: 6_590_000 },
]

export type YearMonth = { year: number; month: number }

const YM_RE = /^(\d{4})-(\d{2})/

/** 'YYYY-MM' | 'YYYY-MM-DD' | Date(기기 로컬) | {year, month} → 'YYYY-MM' (month 1~12 검증) */
export function toYearMonth(when: string | Date | YearMonth): string {
  let y: number
  let m: number
  if (typeof when === 'string') {
    const hit = YM_RE.exec(when)
    if (!hit) throw new RangeError(`toYearMonth: 'YYYY-MM' 형식이 아님 — ${when}`)
    y = Number(hit[1])
    m = Number(hit[2])
  } else if (when instanceof Date) {
    y = when.getFullYear()      // UTC 해석 금지 — 기기 로컬 기준 (lib/date.ts 컨벤션)
    m = when.getMonth() + 1
  } else {
    y = when.year
    m = when.month
  }
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
    throw new RangeError(`toYearMonth: 잘못된 연월 — ${y}-${m}`)
  }
  return `${y}-${String(m).padStart(2, '0')}`
}

/** 해당 시점에 적용되는 기준소득월액 상·하한 구간.
 *  스케줄 첫 구간보다 이른 시점은 가장 오래된 구간으로 대체한다(이 도구들의 계산 범위 밖).
 *  반환값은 스케줄 배열의 원소 그대로(참조 안정) — useSyncExternalStore 등에서 비교해도 안전. */
export function pensionBaseAt(when: string | Date | YearMonth): PensionBasePeriod {
  const ym = toYearMonth(when)
  let hit = PENSION_BASE_SCHEDULE[0]
  for (const p of PENSION_BASE_SCHEDULE) {
    if (p.from <= ym) hit = p   // 'YYYY-MM' 0패딩 → 사전식 비교 = 시간 비교
    else break
  }
  return hit
}

/** 직전 구간 (첫 구간이면 null) — "637만 → 659만" 같은 변경 안내용 */
export function previousPensionBase(p: PensionBasePeriod): PensionBasePeriod | null {
  const i = PENSION_BASE_SCHEDULE.findIndex(q => q.from === p.from)
  return i > 0 ? PENSION_BASE_SCHEDULE[i - 1] : null
}

/** 구간 종료월 'YYYY-MM' — 매년 7월 개정이므로 from + 11개월 (다음 구간 시작 전월과 같음) */
export function pensionBaseUntil(p: PensionBasePeriod): string {
  const [y, m] = p.from.split('-').map(Number)
  const idx = y * 12 + (m - 1) + 11
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`
}

/** 화면 표기용 적용기간 — 예: "2026년 7월~2027년 6월" */
export function pensionBasePeriodLabel(p: PensionBasePeriod): string {
  const [fy, fm] = p.from.split('-').map(Number)
  const [ty, tm] = pensionBaseUntil(p).split('-').map(Number)
  return `${fy}년 ${fm}월~${ty}년 ${tm}월`
}

/** 소득월액 → 기준소득월액 (상·하한 클램프). 0 이하 소득은 0 (미가입·무급으로 간주) */
export function clampPensionBase(monthlyIncome: number, p: Pick<PensionBasePeriod, 'min' | 'max'>): number {
  if (!(monthlyIncome > 0)) return 0
  return Math.min(p.max, Math.max(p.min, monthlyIncome))
}

/** 편의값: 모듈 평가 시점의 '오늘'(lib/date.ts todayStr — 브라우저는 기기 날짜, 서버·빌드는 한국 날짜)에 적용되는 구간.
 *  ⚠ 서버 컴포넌트(page.tsx)에서는 빌드 시점 값으로 정적 HTML에 박힌다.
 *    클라이언트 컴포넌트에서 이 값을 SSG 초기 렌더에 쓰면 '7월 1일 이전 빌드·이후 방문' 때 hydration 불일치가
 *    날 수 있으므로, 클라이언트는 page.tsx가 넘긴 빌드일(asOf)을 useSyncExternalStore의 서버 스냅샷으로 쓰고
 *    hydration 직후 todayStr()로 재평가하는 패턴을 쓴다 (4-insurance · national-pension 참고). */
export const PENSION_BASE_CURRENT: PensionBasePeriod = pensionBaseAt(todayStr())
