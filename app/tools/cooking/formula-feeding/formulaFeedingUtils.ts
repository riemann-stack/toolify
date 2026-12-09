/* 분유 수유량 계산기 — 계산·문구 (값은 모두 lib/infantFeeding, 출처·원문 인용은 그 파일)
   ─ 하루 수유량 범위 = AAP의 두 어림 사이:
       ① 몸무게 어림 — 1파운드당 하루 2½온스 = 1 kg당 약 163 mL([A])
       ② 월령 어림 — 그 월령의 1회 양(온스, [A]·[B]·[C]·[D]) × 하루 횟수
     작은 쪽부터 큰 쪽까지를 범위로 보고, 위 끝은 하루 최대 32온스(약 946 mL)를 넘기지 않는다([A]·[C]).
     생후 첫 주는 1회 양 상한([A] 1~2온스)이 먼저라 ①을 쓰지 않고, 8개월부터는 이유식과 함께 먹어 ①(분유만 먹을 때의 어림) 대신
     AAP 8~12개월 예시 식단([D])의 1회 양을 쓴다.
   ─ 1회 양 = 하루 범위 ÷ 횟수. 횟수의 기본값은 월령마다 원문 간격·횟수에서 정한다(STAGES.feedsBasis).
   ─ 단위 환산은 정의값(1 fl oz = 29.5735295625 mL, 1 lb = 0.45359237 kg). 화면의 mL는 1 mL 단위 반올림. */
import {
  ozToMl, kgToLb, lbToKg,
  FORMULA_OZ_PER_LB_PER_DAY, FORMULA_ML_PER_KG_PER_DAY, FORMULA_DAILY_MAX_OZ, FORMULA_DAILY_MAX_ML,
  FIRST_DAYS_OZ, FIRST_DAYS_COUNT, FIRST_WEEK_OZ, FIRST_WEEK_DAYS, END_OF_FIRST_MONTH_OZ, AAP_PER_FEED_TABLE,
  SIX_MONTH_OZ, SIX_MONTH_FEEDS, MENU_8_TO_12,
  NEWBORN_INTERVAL_H, NEWBORN_MIN_FEEDS, FORMULA_INTERVAL_H, CHECKER_INTERVALS, OWN_SCHEDULE_MONTHS, WAKE_AFTER_H,
  NEWBORN_NIGHT_FEEDS_MIN, NIGHT_FEED_DROP_MONTHS, NIGHT_FEED_DROP_LB, DAYTIME_GAP_MAX_H, NIGHT_FEEDS_GONE_BY_MONTHS, FEED_MAX_MINUTES,
  WET_DIAPERS_FIRST_DAYS, WET_DIAPERS_AFTER_DAYS, WET_DIAPERS_AFTER,
  SOLIDS_START_MONTHS, KDCA_BREASTMILK_ML, MAX_MONTHS,
} from '@/lib/infantFeeding'

/* ── 숫자 글자 ─────────────────────────────────────────────────────────── */

/** mL — 1 mL 단위 반올림 + 천 단위 쉼표 */
export const fmtMl = (ml: number): string => Math.round(ml).toLocaleString('ko-KR')
/** 온스 — ½은 글자로, 그 밖은 소수 한 자리까지(끝 0은 뗌) */
export function fmtOz(oz: number): string {
  if (oz === 0.5) return '½'
  return oz.toLocaleString('ko-KR', { maximumFractionDigits: 1 })
}
/** 범위 글자 — 두 값이 같으면 하나만. 같은지는 반올림한 글자로 본다 */
export function rangeText(a: number, b: number, fmt: (x: number) => string = fmtMl): string {
  const x = fmt(a), y = fmt(b)
  return x === y ? x : `${x}~${y}`
}
/** '1~2온스(약 30~59 mL)' — 원문 온스와 정의값 환산 mL를 함께 */
export function ozMlText(oz: readonly [number, number] | number): string {
  const [a, b] = typeof oz === 'number' ? [oz, oz] : oz
  return `${rangeText(a, b, fmtOz)}온스(약 ${rangeText(ozToMl(a), ozToMl(b))} mL)`
}
const hoursText = (h: readonly [number, number]) => `${h[0]}~${h[1]}시간`
const pairText = (p: readonly [number, number]) => `${p[0]}~${p[1]}`

/* ── 날짜·월령 ─────────────────────────────────────────────────────────── */

/** 평균 한 달 = 365.25 ÷ 12 = 30.4375일 — 주(週)·일을 개월로 바꿀 때 쓴다(생일 입력은 달력으로 센 개월) */
export const DAYS_PER_MONTH = 365.25 / 12
/** 주 → 개월(소수) */
export const weeksToMonths = (weeks: number): number => (weeks * 7) / DAYS_PER_MONTH
/** 개월 → 주(소수) */
export const monthsToWeeks = (months: number): number => (months * DAYS_PER_MONTH) / 7
/** 생후 일수 → 다 채운 개월(평균 한 달 기준) */
export const completedMonthsFromDays = (days: number): number => Math.floor(days / DAYS_PER_MONTH + 1e-9)
/** 개월 → 그 개월에 들어선 첫 주(완성 주). 이 주를 다시 개월로 바꾸면 같은 개월이 나온다 */
export const weeksForMonths = (months: number): number => Math.max(0, Math.ceil(monthsToWeeks(months) - 1e-9))

/** 'YYYY-MM-DD' → 연·월·일(실제 있는 날짜만) — new Date('YYYY-MM-DD')는 UTC로 읽혀 쓰지 않는다 */
export function parseYmd(s: string): { y: number; m: number; d: number } | null {
  const mt = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!mt) return null
  const y = Number(mt[1]), m = Number(mt[2]), d = Number(mt[3])
  if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null
  return { y, m, d }
}
const daysInMonth = (y: number, m: number): number => new Date(y, m, 0).getDate()
const pad2 = (n: number) => String(n).padStart(2, '0')
const ymd = (y: number, m: number, d: number) => `${y}-${pad2(m)}-${pad2(d)}`

/** from → to 일수(달력 날짜 차, 시간대·서머타임과 무관) */
export function daysBetween(from: string, to: string): number | null {
  const a = parseYmd(from), b = parseYmd(to)
  if (!a || !b) return null
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000)
}

/** 생일 → 오늘까지 다 채운 개월(달력). 그 달에 생일 날짜가 없으면(1/31 → 2월) 그 달 마지막 날을 한 달 차는 날로 본다 */
export function completedMonths(birth: string, today: string): number | null {
  const b = parseYmd(birth), t = parseYmd(today)
  if (!b || !t) return null
  const anniv = Math.min(b.d, daysInMonth(t.y, t.m))
  const m = (t.y - b.y) * 12 + (t.m - b.m) - (t.d < anniv ? 1 : 0)
  return m
}

/** today에서 months개월 전 날짜(그 달에 같은 날이 없으면 그 달 마지막 날) — 개월 입력을 생일 입력으로 바꿀 때 */
export function minusMonths(today: string, months: number): string | null {
  const t = parseYmd(today)
  if (!t) return null
  const total = t.y * 12 + (t.m - 1) - months
  const y = Math.floor(total / 12), m = total - y * 12 + 1
  return ymd(y, m, Math.min(t.d, daysInMonth(y, m)))
}
/** today에서 days일 전 날짜 */
export function minusDays(today: string, days: number): string | null {
  const t = parseYmd(today)
  if (!t) return null
  const dt = new Date(Date.UTC(t.y, t.m - 1, t.d) - days * 86_400_000)
  return ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

export type AgeMode = 'birth' | 'months' | 'weeks'
export const AGE_MODES: readonly AgeMode[] = ['birth', 'months', 'weeks']
export const AGE_MODE_LABEL: Record<AgeMode, string> = { birth: '생일', months: '개월', weeks: '주' }

export interface Age {
  mode: AgeMode
  /** 생후 일수 — 개월로 넣으면 모른다(null) */
  days: number | null
  /** 다 채운 개월 */
  months: number
  /** 다 채운 주 — 개월로 넣으면 모른다(null) */
  weeks: number | null
}
export type AgeReason = 'empty' | 'invalid' | 'future' | 'over' | 'monthsZero' | 'weeksZero'
export type AgeResult = { ok: true; age: Age } | { ok: false; reason: AgeReason }

const INT_RE = /^\d{1,3}$/

/** 입력 → 월령. today는 기기 날짜(useToday) — 생일 입력에만 쓴다 */
export function resolveAge(mode: AgeMode, v: { birth: string; months: string; weeks: string }, today: string): AgeResult {
  if (mode === 'birth') {
    if (!v.birth) return { ok: false, reason: 'empty' }
    const days = daysBetween(v.birth, today)
    const months = completedMonths(v.birth, today)
    if (days === null || months === null) return { ok: false, reason: 'invalid' }
    if (days < 0) return { ok: false, reason: 'future' }
    if (months >= MAX_MONTHS) return { ok: false, reason: 'over' }
    return { ok: true, age: { mode, days, months, weeks: Math.floor(days / 7) } }
  }
  if (mode === 'months') {
    const s = v.months.trim()
    if (!s) return { ok: false, reason: 'empty' }
    if (!INT_RE.test(s)) return { ok: false, reason: 'invalid' }
    const months = Number(s)
    if (months >= MAX_MONTHS) return { ok: false, reason: 'over' }
    // 0개월은 첫 주(1회 양 상한)인지 그 뒤인지 가를 수 없다 — 주·생일로 넣게 한다
    if (months === 0) return { ok: false, reason: 'monthsZero' }
    return { ok: true, age: { mode, days: null, months, weeks: null } }
  }
  const s = v.weeks.trim()
  if (!s) return { ok: false, reason: 'empty' }
  if (!INT_RE.test(s)) return { ok: false, reason: 'invalid' }
  const weeks = Number(s)
  // 0주(생후 0~6일)는 첫 하루이틀(1회 ½온스)인지 그 뒤(1~2온스)인지 가를 수 없다 — 생일로 넣게 한다
  if (weeks === 0) return { ok: false, reason: 'weeksZero' }
  const days = weeks * 7
  const months = completedMonthsFromDays(days)
  if (months >= MAX_MONTHS) return { ok: false, reason: 'over' }
  return { ok: true, age: { mode, days, months, weeks } }
}

/** 월령 입력 방식을 바꿀 때 지금 월령을 새 방식의 값으로 옮긴다(지금 값이 없으면 그대로).
 *  새 방식 칸에 이미 같은 개월을 가리키는 값이 있으면 건드리지 않는다 — 생일을 개월로 봤다가 돌아와도 생일이 그대로 남게 */
export function convertAge(
  from: AgeMode, to: AgeMode, v: { birth: string; months: string; weeks: string }, today: string,
): Partial<{ birth: string; months: string; weeks: string }> {
  const r = resolveAge(from, v, today)
  if (!r.ok || from === to) return {}
  const a = r.age
  if (to === 'months') return { months: String(a.months) }
  const cur = resolveAge(to, v, today)
  if (to === 'weeks') {
    if (a.weeks !== null) return { weeks: String(a.weeks) }
    if (cur.ok && cur.age.months === a.months) return {}
    return { weeks: String(weeksForMonths(a.months)) }
  }
  if (a.days !== null) {
    const b = minusDays(today, a.days)
    return b ? { birth: b } : {}
  }
  if (cur.ok && cur.age.months === a.months) return {}
  const b = minusMonths(today, a.months)
  return b ? { birth: b } : {}
}

/** 소수 한 자리에서 버림 — 5.98개월을 '6개월'로 올려 적어 구간(4~5개월)과 어긋나지 않게 */
const floor1 = (x: number) => (Math.floor(x * 10 + 1e-9) / 10).toLocaleString('ko-KR', { maximumFractionDigits: 1 })

/** 월령 한 줄 — '생후 61일 · 8주 5일 · 2개월', '2개월 ≈ 8.6주', '9주(63일) ≈ 2개월' */
export function ageSummary(age: Age): string {
  if (age.mode === 'months') return `${age.months}개월 ≈ ${floor1(monthsToWeeks(age.months))}주`
  const days = age.days ?? 0
  if (age.mode === 'weeks') return `${age.weeks}주(${days}일) ≈ ${floor1(weeksToMonths(age.weeks ?? 0))}개월`
  const w = Math.floor(days / 7), r = days % 7
  return `생후 ${days}일 · ${w}주${r ? ` ${r}일` : ''} · ${age.months}개월`
}

/* ── 월령 구간 ─────────────────────────────────────────────────────────── */

export type StageId = 'd0' | 'w1' | 'm0' | 'm1' | 'm2' | 'm4' | 'm6' | 'm8'

export interface Stage {
  id: StageId
  /** 화면 이름 — '생후 1주~1개월' */
  label: string
  /** 1회 양 범위(온스) */
  perFeedOz: readonly [number, number]
  /** 1회 양 근거 */
  perFeedBasis: string
  /** 하루 횟수 기본값 */
  defaultFeeds: number
  /** 기본 횟수 근거 */
  feedsBasis: string
  /** 몸무게 어림(1 kg당 약 163 mL)을 범위에 넣는가 */
  useWeightRule: boolean
}

const row = (months: number) => {
  const r = AAP_PER_FEED_TABLE.find(x => x.months === months)
  if (!r) throw new Error(`AAP 1회 양 표에 ${months}개월이 없다`)
  return r
}
const NEWBORN = row(0), M1 = row(1), M2 = row(2), M4 = row(4), M6 = row(6)

/** 하루 횟수 기본값 — 3~4시간 간격의 가운데(3.5시간)로 하루를 나눈 수: 24 ÷ 3.5 ≈ 6.9 → 7 */
const MID_INTERVAL_H = (FORMULA_INTERVAL_H[0] + FORMULA_INTERVAL_H[1]) / 2
const FEEDS_3TO4H = Math.round(24 / MID_INTERVAL_H)
/** 한밤중 수유가 빠지는 2~4개월 — 3~4시간 간격의 긴 쪽(4시간): 24 ÷ 4 = 6 */
const FEEDS_4H = Math.round(24 / FORMULA_INTERVAL_H[1])

export const STAGES: readonly Stage[] = [
  {
    id: 'd0', label: '생후 0~1일',
    perFeedOz: [FIRST_DAYS_OZ, FIRST_WEEK_OZ[1]],
    perFeedBasis: `첫 하루이틀은 1회 ${ozMlText(FIRST_DAYS_OZ)}만 먹기도 하고, 첫 주에는 ${ozMlText(FIRST_WEEK_OZ)}를 넘지 않게`,
    defaultFeeds: NEWBORN_MIN_FEEDS,
    feedsBasis: `분유 먹는 신생아는 ${hoursText(NEWBORN_INTERVAL_H)}마다, 24시간에 적어도 ${NEWBORN_MIN_FEEDS}번`,
    useWeightRule: false,
  },
  {
    id: 'w1', label: `생후 ${FIRST_DAYS_COUNT}~${FIRST_WEEK_DAYS - 1}일`,
    perFeedOz: FIRST_WEEK_OZ,
    perFeedBasis: `첫 주에는 1회 ${ozMlText(FIRST_WEEK_OZ)}를 넘지 않게`,
    defaultFeeds: NEWBORN_MIN_FEEDS,
    feedsBasis: `분유 먹는 신생아는 ${hoursText(NEWBORN_INTERVAL_H)}마다, 24시간에 적어도 ${NEWBORN_MIN_FEEDS}번`,
    useWeightRule: false,
  },
  {
    id: 'm0', label: '생후 1주~1개월',
    perFeedOz: [NEWBORN.oz[0], END_OF_FIRST_MONTH_OZ[1]],
    perFeedBasis: `신생아 1회 ${ozMlText(NEWBORN.oz)}에서 첫 달 동안 조금씩 늘어 1개월 무렵 ${ozMlText(END_OF_FIRST_MONTH_OZ)}`,
    defaultFeeds: NEWBORN_MIN_FEEDS,
    feedsBasis: `분유 먹는 신생아는 ${hoursText(NEWBORN_INTERVAL_H)}마다, 24시간에 적어도 ${NEWBORN_MIN_FEEDS}번`,
    useWeightRule: true,
  },
  {
    id: 'm1', label: '1개월',
    perFeedOz: [M1.oz[0], M2.oz[1]],
    perFeedBasis: `1개월 1회 ${ozMlText(M1.oz)} → 2개월 ${ozMlText(M2.oz)}`,
    defaultFeeds: FEEDS_3TO4H,
    feedsBasis: `분유 먹는 아기는 ${hoursText(FORMULA_INTERVAL_H)}마다 먹는 일이 많아 그 가운데(${MID_INTERVAL_H.toLocaleString('ko-KR')}시간)로 하루를 나눈 ${FEEDS_3TO4H}번`,
    useWeightRule: true,
  },
  {
    id: 'm2', label: '2~3개월',
    perFeedOz: [M2.oz[0], M4.oz[1]],
    perFeedBasis: `2개월 1회 ${ozMlText(M2.oz)} → 4개월 ${ozMlText(M4.oz)}`,
    defaultFeeds: FEEDS_4H,
    feedsBasis: `${pairText(NIGHT_FEED_DROP_MONTHS)}개월에 한밤중 수유가 빠지기 시작해 ${hoursText(FORMULA_INTERVAL_H)} 간격의 긴 쪽(${FORMULA_INTERVAL_H[1]}시간)으로 나눈 ${FEEDS_4H}번`,
    useWeightRule: true,
  },
  {
    id: 'm4', label: '4~5개월',
    perFeedOz: [M4.oz[0], M6.oz[1]],
    perFeedBasis: `4개월 1회 ${ozMlText(M4.oz)} → 6개월 ${ozMlText(M6.oz)}`,
    defaultFeeds: SIX_MONTH_FEEDS[1],
    feedsBasis: `6개월 무렵 하루 ${pairText(SIX_MONTH_FEEDS)}번으로 가는 시기 — 4개월 1회 양 × ${SIX_MONTH_FEEDS[1]}번이 하루 최대 안에 드는 횟수`,
    useWeightRule: true,
  },
  {
    id: 'm6', label: '6~7개월',
    perFeedOz: SIX_MONTH_OZ,
    perFeedBasis: `6개월 무렵 1회 ${ozMlText(SIX_MONTH_OZ)}씩 하루 ${pairText(SIX_MONTH_FEEDS)}번`,
    defaultFeeds: SIX_MONTH_FEEDS[1],
    feedsBasis: `6개월 무렵 하루 ${pairText(SIX_MONTH_FEEDS)}번의 많은 쪽`,
    useWeightRule: true,
  },
  {
    id: 'm8', label: '8~11개월',
    perFeedOz: [MENU_8_TO_12.mealOz[0], MENU_8_TO_12.bedtimeOz[1]],
    perFeedBasis: `예시 식단의 끼니·간식 ${ozMlText(MENU_8_TO_12.mealOz)}, 자기 전 ${ozMlText(MENU_8_TO_12.bedtimeOz)}`,
    defaultFeeds: MENU_8_TO_12.mealFeeds + 1,
    feedsBasis: `예시 식단의 끼니·간식 ${MENU_8_TO_12.mealFeeds}번 + 자기 전 1번`,
    useWeightRule: false,
  },
]

export const stageById = (id: StageId): Stage => STAGES.find(s => s.id === id) as Stage

/** 월령 → 구간. 첫 달은 일수로(생후 0~1일·2~6일·1주~1개월), 그 뒤는 다 채운 개월로 */
export function stageFor(age: Age): Stage {
  const m = age.months
  if (m >= 8) return stageById('m8')
  if (m >= 6) return stageById('m6')
  if (m >= 4) return stageById('m4')
  if (m >= 2) return stageById('m2')
  if (m >= 1) return stageById('m1')
  const d = age.days ?? FIRST_WEEK_DAYS
  if (d < FIRST_DAYS_COUNT) return stageById('d0')
  if (d < FIRST_WEEK_DAYS) return stageById('w1')
  return stageById('m0')
}

/* ── 계산 ──────────────────────────────────────────────────────────────── */

export const WEIGHT_MIN_KG = 1.5
export const WEIGHT_MAX_KG = 15
export const FEEDS_MIN = 2
export const FEEDS_MAX = 12

/** 몸무게 글자 → kg (범위 밖·글자 아님은 null) */
export function parseWeight(s: string): number | null {
  const t = s.trim()
  if (!/^\d{1,2}(\.\d{0,2})?$/.test(t)) return null
  const kg = parseFloat(t)
  return Number.isFinite(kg) && kg >= WEIGHT_MIN_KG && kg <= WEIGHT_MAX_KG ? kg : null
}

/** 몸무게 어림 — 하루 mL = kg × 2.5온스/파운드(상한 전) */
export const weightRuleMl = (kg: number): number => kg * FORMULA_ML_PER_KG_PER_DAY

export interface FeedResult {
  stage: Stage
  feeds: number
  kg: number
  /** 몸무게 어림(상한 전) — 이 구간에서 쓰지 않으면 null */
  weightMl: number | null
  /** 월령 어림 = 1회 양 × 횟수(상한 전) */
  ageMl: readonly [number, number]
  /** 하루 범위(상한 적용) */
  dailyMl: readonly [number, number]
  /** 1회 범위 = 하루 범위 ÷ 횟수 */
  perFeedMl: readonly [number, number]
  /** 위 끝이 하루 최대에서 끊겼다 */
  capped: boolean
  /** 월령 1회 양의 아래 끝 × 횟수만으로도 하루 최대를 넘는다(횟수가 이 월령에 많다) */
  overCap: boolean
}

export function calcFeeding(kg: number, stage: Stage, feeds: number): FeedResult {
  const n = Math.min(FEEDS_MAX, Math.max(FEEDS_MIN, Math.round(feeds)))
  const cap = FORMULA_DAILY_MAX_ML
  const ageMl = [ozToMl(stage.perFeedOz[0]) * n, ozToMl(stage.perFeedOz[1]) * n] as const
  const weightMl = stage.useWeightRule ? weightRuleMl(kg) : null
  const lo = weightMl === null ? ageMl[0] : Math.min(ageMl[0], weightMl)
  const hi = weightMl === null ? ageMl[1] : Math.max(ageMl[1], weightMl)
  const dailyMl = [Math.min(lo, cap), Math.min(hi, cap)] as const
  return {
    stage, feeds: n, kg, weightMl, ageMl, dailyMl,
    perFeedMl: [dailyMl[0] / n, dailyMl[1] / n] as const,
    capped: hi > cap + 1e-9,
    overCap: ageMl[0] > cap + 1e-9,
  }
}

/* ── 분유 스푼 ─────────────────────────────────────────────────────────── */

export const SCOOP_MIN_ML = 5
export const SCOOP_MAX_ML = 120

/** '물 ○mL에 1스푼'의 ○ (범위 밖·빈칸은 null) */
export function parseScoopMl(s: string): number | null {
  const t = s.trim()
  if (!/^\d{1,3}(\.\d)?$/.test(t)) return null
  const v = parseFloat(t)
  return v >= SCOOP_MIN_ML && v <= SCOOP_MAX_ML ? v : null
}

export interface ScoopPlan {
  /** 1회 물 양 ÷ 1스푼당 물 — 소수 */
  exact: readonly [number, number]
  /** 온 스푼으로 맞춘 양 — 범위 안(fits) 또는 범위 양옆 가장 가까운 두 개 */
  options: { scoops: number; waterMl: number }[]
  fits: boolean
}

/** 1회 양(물 양으로 본다) ÷ 분유통의 '물 ○mL에 1스푼' — 스푼은 온 스푼만 고른다(물·가루 비율은 분유통 설명 그대로) */
export function scoopPlan(perFeedMl: readonly [number, number], mlPerScoop: number): ScoopPlan {
  const [lo, hi] = perFeedMl
  const exact = [lo / mlPerScoop, hi / mlPerScoop] as const
  const from = Math.ceil(exact[0] - 1e-9), to = Math.floor(exact[1] + 1e-9)
  const options: { scoops: number; waterMl: number }[] = []
  for (let k = Math.max(1, from); k <= to && options.length < 4; k++) options.push({ scoops: k, waterMl: k * mlPerScoop })
  if (options.length) return { exact, options, fits: true }
  const below = Math.floor(exact[0] + 1e-9), above = Math.max(1, Math.ceil(exact[1] - 1e-9))
  if (below >= 1 && below !== above) options.push({ scoops: below, waterMl: below * mlPerScoop })
  options.push({ scoops: above, waterMl: above * mlPerScoop })
  return { exact, options, fits: false }
}

/* ── 월령별 안내(결과 아래 '이 시기 수유') ──────────────────────────────── */

export interface StageGuide {
  /** 한 줄 — '2~3시간마다 · 하루 8번 이상' */
  rhythm: string
  /** 원문에서 옮긴 안내 */
  notes: string[]
}

export function stageGuide(stage: Stage, kg: number): StageGuide {
  const newbornRhythm = `${hoursText(NEWBORN_INTERVAL_H)}마다 · 하루 ${NEWBORN_MIN_FEEDS}번 이상`
  const wake = `처음 몇 주는 ${hoursText(WAKE_AFTER_H)} 넘게 자면서 수유를 거르면 깨워서 먹이라고 안내해요.`
  const diapersAfter = `생후 ${pairText(WET_DIAPERS_AFTER_DAYS)}일 뒤부터는 젖은 기저귀가 하루 ${pairText(WET_DIAPERS_AFTER)}개 이상이면 잘 먹고 있다는 신호예요.`
  const nightLb = `${NIGHT_FEED_DROP_LB}파운드(약 ${lbToKg(NIGHT_FEED_DROP_LB).toLocaleString('ko-KR', { maximumFractionDigits: 1 })} kg)`
  switch (stage.id) {
    case 'd0':
      return {
        rhythm: newbornRhythm,
        notes: [
          `첫 하루이틀은 1회 ${ozMlText(FIRST_DAYS_OZ)}만 먹기도 해요.`,
          `첫 주에는 1회 ${ozMlText(FIRST_WEEK_OZ)}를 넘지 않게 — 그래서 몸무게 어림은 쓰지 않았어요.`,
          `첫 며칠은 젖은 기저귀가 하루 ${pairText(WET_DIAPERS_FIRST_DAYS)}개예요.`,
        ],
      }
    case 'w1':
      return {
        rhythm: newbornRhythm,
        notes: [
          `첫 주에는 1회 ${ozMlText(FIRST_WEEK_OZ)}를 넘지 않게 — 그래서 몸무게 어림은 쓰지 않았어요.`,
          diapersAfter,
          wake,
        ],
      }
    case 'm0':
      return {
        rhythm: newbornRhythm,
        notes: [
          `첫 달은 1회 양이 조금씩 늘어 가는 시기라 범위가 넓어요 — 몸무게 어림(하루 약 ${fmtMl(Math.min(weightRuleMl(kg), FORMULA_DAILY_MAX_ML))} mL)을 함께 보세요.`,
          `신생아는 대부분 밤에도 적어도 ${NEWBORN_NIGHT_FEEDS_MIN}번 먹어야 해요.`,
          wake,
          diapersAfter,
        ],
      }
    case 'm1':
      return {
        rhythm: `${hoursText(FORMULA_INTERVAL_H)}마다`,
        notes: [
          `분유 먹는 아기는 ${hoursText(FORMULA_INTERVAL_H)}마다처럼 비교적 규칙적으로 먹고, ${pairText(OWN_SCHEDULE_MONTHS)}개월이면 스스로 일정을 잡는 아기가 많아요.`,
          ...(kg > lbToKg(NIGHT_FEED_DROP_LB)
            ? [`몸무게가 ${nightLb}를 넘으면 한밤중 수유가 필요 없어지는 아기가 많아요.`]
            : []),
          `한 번 먹는 데 ${FEED_MAX_MINUTES}분을 넘기지 않게 해요.`,
        ],
      }
    case 'm2':
      return {
        rhythm: `${hoursText(FORMULA_INTERVAL_H)}마다 · 한밤중 수유가 빠지는 시기`,
        notes: [
          `${pairText(NIGHT_FEED_DROP_MONTHS)}개월 사이, 또는 몸무게가 ${nightLb}를 넘으면 대부분 한밤중 수유가 필요 없어지고 낮 수유 간격이 ${hoursText(DAYTIME_GAP_MAX_H)}까지 벌어지기도 해요.`,
          `한 번 먹는 데 ${FEED_MAX_MINUTES}분을 넘기지 않게 해요.`,
        ],
      }
    case 'm4': {
      const late = CHECKER_INTERVALS.find(x => x.fromMonths <= 4 && 4 < x.toMonths)
      return {
        rhythm: `${hoursText(late?.hours ?? FORMULA_INTERVAL_H)}마다`,
        notes: [
          `분유 먹는 아기는 대부분 ${NIGHT_FEEDS_GONE_BY_MONTHS}개월 무렵 밤중 수유를 끊어요.`,
          `이유식은 생후 ${SOLIDS_START_MONTHS}개월 무렵 아기의 준비 상태를 보고 시작해요.`,
        ],
      }
    }
    case 'm6':
      return {
        rhythm: `하루 ${pairText(SIX_MONTH_FEEDS)}번`,
        notes: [
          `이유식을 시작하는 시기예요. 처음에는 영양의 대부분을 여전히 분유(모유)에서 얻어요.`,
          `질병관리청 자료는 영양소 섭취기준을 0~5개월은 모유 섭취량(평균 ${KDCA_BREASTMILK_ML.m0to5} mL)으로, 6~11개월은 모유 섭취(평균 ${KDCA_BREASTMILK_ML.m6to11} mL)와 이유 보충식을 함께 보아 정한다고 설명해요.`,
        ],
      }
    case 'm8':
      return {
        rhythm: `끼니·간식 ${MENU_8_TO_12.mealFeeds}번 + 자기 전`,
        notes: [
          `AAP 8~12개월 예시 식단은 분유를 하루 약 ${MENU_8_TO_12.dailyOz}온스(약 ${fmtMl(ozToMl(MENU_8_TO_12.dailyOz))} mL) — 하루 ${pairText(MENU_8_TO_12.kcalPerDay)} kcal 가운데 ${pairText(MENU_8_TO_12.kcalFromMilk)} kcal를 분유(모유)에서 얻는 양이에요.`,
          `자기 전 병은 분유 ${ozMlText(MENU_8_TO_12.bedtimeOz)} 대신 물이어도 돼요. 이유식을 먹으므로 몸무게 어림(분유만 먹을 때)은 쓰지 않았어요.`,
        ],
      }
  }
}

/* ── 저장 ──────────────────────────────────────────────────────────────── */

export interface FeedInputs {
  mode: AgeMode
  birth: string
  months: string
  weeks: string
  weight: string
  feeds: number
  /** 횟수를 손으로 바꿨는가 — 아니면 월령이 바뀔 때 기본값을 따른다 */
  feedsTouched: boolean
  scoopMl: string
}

export const DEFAULT_INPUTS: FeedInputs = {
  mode: 'months', birth: '', months: '2', weeks: '', weight: '5', feeds: stageById('m2').defaultFeeds, feedsTouched: false, scoopMl: '',
}

export const STORE_KEY = 'youtil:formula-feeding:inputs-v1'

const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max

/** 저장값 검증 — 모양이 다르면 null */
export function validateInputs(raw: unknown): FeedInputs | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (!AGE_MODES.includes(o.mode as AgeMode)) return null
  if (!isStr(o.birth, 10) || !(o.birth === '' || parseYmd(o.birth))) return null
  if (!isStr(o.months, 3) || !isStr(o.weeks, 3) || !isStr(o.weight, 6) || !isStr(o.scoopMl, 5)) return null
  if (typeof o.feeds !== 'number' || !Number.isInteger(o.feeds) || o.feeds < FEEDS_MIN || o.feeds > FEEDS_MAX) return null
  if (typeof o.feedsTouched !== 'boolean') return null
  return {
    mode: o.mode as AgeMode, birth: o.birth, months: o.months, weeks: o.weeks, weight: o.weight,
    feeds: o.feeds, feedsTouched: o.feedsTouched, scoopMl: o.scoopMl,
  }
}

export function loadInputs(): FeedInputs | null {
  if (typeof window === 'undefined') return null
  try {
    const s = window.localStorage.getItem(STORE_KEY)
    return s ? validateInputs(JSON.parse(s)) : null
  } catch { return null }
}

export function saveInputs(v: FeedInputs): void {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(STORE_KEY, JSON.stringify(v)) } catch { /* 저장 공간이 막혀도 계산은 그대로 */ }
}

/* ── 해설 표(빌드 때 계산) ──────────────────────────────────────────────── */

/** 표 1 — 몸무게 어림: 하루 양(상한 전·후)과 횟수별 1회 양 */
export function weightTable(kgs: readonly number[], feedsList: readonly number[]) {
  return kgs.map(kg => {
    const raw = weightRuleMl(kg)
    const daily = Math.min(raw, FORMULA_DAILY_MAX_ML)
    return { kg, lb: kgToLb(kg), raw, daily, capped: raw > FORMULA_DAILY_MAX_ML, perFeed: feedsList.map(n => daily / n) }
  })
}

/** 표 2 — 월령별 1회 양·간격(원문 그대로). oz는 원문 온스, ml은 정의값 환산(1 mL 단위 반올림 — 표 머리에 '환산'을 적어 '약'은 뺀다) */
export function ageTable(): { when: string; oz: string; ml: string; rhythm: string }[] {
  const ml = (o: readonly [number, number]) => `${rangeText(ozToMl(o[0]), ozToMl(o[1]))} mL`
  const oz = (o: readonly [number, number]) => `${rangeText(o[0], o[1], fmtOz)}온스`
  const late = CHECKER_INTERVALS[1]
  const newborn = `${hoursText(NEWBORN_INTERVAL_H)}마다, 하루 ${NEWBORN_MIN_FEEDS}번 이상`
  return [
    { when: '첫 하루이틀', oz: oz([FIRST_DAYS_OZ, FIRST_DAYS_OZ]), ml: ml([FIRST_DAYS_OZ, FIRST_DAYS_OZ]), rhythm: newborn },
    { when: '첫 주(신생아)', oz: `${oz(FIRST_WEEK_OZ)}까지`, ml: ml(FIRST_WEEK_OZ), rhythm: newborn },
    { when: '1개월', oz: oz(M1.oz), ml: ml(M1.oz), rhythm: `${hoursText(FORMULA_INTERVAL_H)}마다` },
    { when: '2개월', oz: oz(M2.oz), ml: ml(M2.oz), rhythm: `${pairText(NIGHT_FEED_DROP_MONTHS)}개월 사이 한밤중 수유가 빠지기 시작` },
    { when: '4개월', oz: oz(M4.oz), ml: ml(M4.oz), rhythm: `${hoursText(late.hours)}마다, 대부분 ${NIGHT_FEEDS_GONE_BY_MONTHS}개월 무렵 밤중 수유를 끊음` },
    { when: '6개월', oz: oz(SIX_MONTH_OZ), ml: ml(SIX_MONTH_OZ), rhythm: `하루 ${pairText(SIX_MONTH_FEEDS)}번` },
    {
      when: '8~12개월',
      oz: `끼니·간식 ${oz(MENU_8_TO_12.mealOz)} · 자기 전 ${oz(MENU_8_TO_12.bedtimeOz)}`,
      ml: `${ml(MENU_8_TO_12.mealOz)} · ${ml(MENU_8_TO_12.bedtimeOz)}`,
      rhythm: `끼니·간식 ${MENU_8_TO_12.mealFeeds}번 + 자기 전(분유 또는 물)`,
    },
  ]
}

/* ── 해설 문구에 쓰는 값(빌드 때 계산) ──────────────────────────────────── */

export const RULE_TEXT = {
  ozPerLb: fmtOz(FORMULA_OZ_PER_LB_PER_DAY),
  mlPerKg: Math.round(FORMULA_ML_PER_KG_PER_DAY),
  mlPerKgExact: FORMULA_ML_PER_KG_PER_DAY.toFixed(1),
  maxOz: FORMULA_DAILY_MAX_OZ,
  maxMl: fmtMl(FORMULA_DAILY_MAX_ML),
  maxMlExact: FORMULA_DAILY_MAX_ML.toFixed(2),
  capKg: lbToKg(FORMULA_DAILY_MAX_OZ / FORMULA_OZ_PER_LB_PER_DAY).toLocaleString('ko-KR', { maximumFractionDigits: 1 }),
  capLb: (FORMULA_DAILY_MAX_OZ / FORMULA_OZ_PER_LB_PER_DAY).toLocaleString('ko-KR', { maximumFractionDigits: 1 }),
}
