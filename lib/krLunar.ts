/* lib/krLunar.ts — 한국 음력(태음태양력) 단일 소스: 양력↔음력 변환·윤달·간지·띠 (음력 1900~2049년)
   ─ 기준: 한국천문연구원(KASI) 음양력 자료. LUNAR_INFO는 korean-lunar-calendar 0.4.0(KASI 자료, MIT)에서 만들었고
     양력 1900-01-31 ~ 2049-12-31 모든 날짜(54,757일)와 음력 모든 날짜(54,779개)가 그 패키지와 같다
     — tests/golden/lunar.test.mts가 매번 전수 대조한다. 2018~2027 설날·추석·부처님오신날 공휴일 30일과도 같다.
   ─ 달이 시작되는 날(합삭일) 기준 시각: 1912년부터 동경 135° 표준시(UTC+9). 1911년 이전은 KASI 자료가 UTC+8 기준이라 그대로 둔다
     (astronomy-engine 2.1.19로 합삭·중기를 계산해 만든 달력과 대조 — 1912~2049 UTC+9, 1900~1911 UTC+8에서 불일치 0, 2026-12-03).
   ─ 중국 음력과 섞지 않는다: 흔히 쓰는 중국력 표(solarlunar 2.0.7 lunarInfo)와 62개 연도에서 값이 다르다.
     양력 날짜가 갈리는 명절은 KR_CN_HOLIDAY_DIFF, 윤달이 갈리는 해는 KR_CN_LEAP_DIFF.
   ─ 상한 2049: 바탕 자료(korean-lunar-calendar 0.4.0 KOREAN_SOLAR_MAX_VALUE 20501231 · KOREAN_LUNAR_MAX_VALUE 20501118)가
     음력 2050년 11월에서 끝나 온전한 마지막 음력 해인 2049년까지만 둔다(음력 2049년 12월 = 양력 2050년 1월).
   ─ 날짜 계산은 모두 UTC 자정 기준 일수라 기기 시간대·서머타임과 무관하다.
   ─ 쓰는 곳: app/tools/date/lunar(변환기·가이드 표·FAQ 문구), app/tools/life/zodiac(설날 표). */

export const LUNAR_FIRST_YEAR = 1900
export const LUNAR_LAST_YEAR = 2049

/** 양력 1900-01-31 = 음력 1900년 1월 1일 */
const BASE_UTC = Date.UTC(1900, 0, 31)
const DAY_MS = 86_400_000

/* 각 해 20비트 — bit 0~3: 윤달 번호(0 = 없음) · bit 4~15: 1~12월 큰달 여부(1 = 30일, 0 = 29일, 1월이 bit 15) · bit 16: 윤달 큰달 */
const LUNAR_INFO: readonly number[] = [
  0x04bd8,0x04ae0,0x0a570,0x054d5,0x0d260,0x0d950,0x16554,0x056a0,0x09ad0,0x055d2, // 1900-1909
  0x04ae0,0x0a5b6,0x0a4d0,0x0d250,0x0da95,0x0b550,0x056a0,0x0ada2,0x095d0,0x04bb7, // 1910-1919
  0x049b0,0x0a4b0,0x0b4b5,0x06a90,0x0ad40,0x0bb54,0x02b60,0x095b0,0x05372,0x04970, // 1920-1929
  0x06566,0x0e4a0,0x0ea50,0x16a95,0x05b50,0x02b60,0x18ae3,0x092e0,0x1c8d7,0x0c950, // 1930-1939
  0x0d4a0,0x1d8a6,0x0b690,0x056d0,0x125b4,0x025d0,0x092d0,0x0d2b2,0x0a950,0x0d557, // 1940-1949
  0x0b4a0,0x0b550,0x15555,0x04db0,0x025b0,0x18573,0x052b0,0x0a9b8,0x06950,0x06aa0, // 1950-1959
  0x0aea6,0x0ab50,0x04b60,0x0aae4,0x0a570,0x05270,0x07263,0x0d950,0x06b57,0x056a0, // 1960-1969
  0x09ad0,0x04dd5,0x04ae0,0x0a4e0,0x0d4d4,0x0d250,0x0d598,0x0b540,0x0d6a0,0x195a6, // 1970-1979
  0x095b0,0x049b0,0x0a9b4,0x0a4b0,0x0b27a,0x06a50,0x06d40,0x0b756,0x02b60,0x095b0, // 1980-1989
  0x04b75,0x04970,0x064b0,0x074a3,0x0ea50,0x06d98,0x05ad0,0x02b60,0x096e5,0x092e0, // 1990-1999
  0x0c960,0x0e954,0x0d4a0,0x0da50,0x07552,0x056c0,0x0abb7,0x025d0,0x092d0,0x0cab5, // 2000-2009
  0x0a950,0x0b4a0,0x1b4a3,0x0b550,0x055d9,0x04ba0,0x0a5b0,0x05575,0x052b0,0x0a950, // 2010-2019
  0x0b954,0x06aa0,0x0ad50,0x06b52,0x04b60,0x0a6e6,0x0a570,0x05270,0x06a65,0x0d930, // 2020-2029
  0x05aa0,0x0b6a3,0x096d0,0x04afb,0x04ae0,0x0a4d0,0x1d0d6,0x0d250,0x0d520,0x0dd45, // 2030-2039
  0x0b6a0,0x096d0,0x055b2,0x049b0,0x0a577,0x0a4b0,0x0b250,0x1b255,0x06d40,0x0ada0, // 2040-2049
]

export interface SolarDate { y: number; m: number; d: number }
export interface LunarDate { y: number; m: number; d: number; isLeap: boolean }

const inRange = (y: number) => Number.isInteger(y) && y >= LUNAR_FIRST_YEAR && y <= LUNAR_LAST_YEAR
const mod = (a: number, n: number) => ((a % n) + n) % n

/** 그해 윤달 번호(0 = 윤달 없음) */
export function leapMonth(y: number): number {
  return inRange(y) ? LUNAR_INFO[y - LUNAR_FIRST_YEAR] & 0xf : 0
}

/** 음력 달 일수(29 또는 30). 그해에 없는 달(없는 윤달·범위 밖)은 0 */
export function lunarMonthDays(y: number, m: number, isLeap = false): number {
  if (!inRange(y) || !Number.isInteger(m) || m < 1 || m > 12) return 0
  const bits = LUNAR_INFO[y - LUNAR_FIRST_YEAR]
  if (isLeap) return leapMonth(y) === m ? (bits & 0x10000 ? 30 : 29) : 0
  return bits & (0x10000 >> m) ? 30 : 29
}

/** 음력 한 해 일수(윤달 포함 — 354~355일, 윤달 든 해 383~385일) */
export function lunarYearDays(y: number): number {
  if (!inRange(y)) return 0
  let sum = 0
  for (let m = 1; m <= 12; m++) sum += lunarMonthDays(y, m)
  const lm = leapMonth(y)
  return lm ? sum + lunarMonthDays(y, lm, true) : sum
}

/** 음력 각 해 1월 1일이 BASE_UTC에서 며칠째인지 (마지막 칸 = 음력 2049년이 끝난 다음 날) */
const YEAR_START: readonly number[] = (() => {
  const out: number[] = [0]
  for (let y = LUNAR_FIRST_YEAR; y <= LUNAR_LAST_YEAR; y++) out.push(out[out.length - 1] + lunarYearDays(y))
  return out
})()

const isRealSolarDate = (y: number, m: number, d: number) => {
  if (![y, m, d].every(Number.isInteger)) return false
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

/** 양력 → 음력. 양력 1900-01-31 ~ 2049-12-31 밖이거나 없는 날짜(2월 30일 등)면 null */
export function solarToLunar(y: number, m: number, d: number): LunarDate | null {
  if (!isRealSolarDate(y, m, d) || y > LUNAR_LAST_YEAR) return null
  let off = Math.round((Date.UTC(y, m - 1, d) - BASE_UTC) / DAY_MS)
  if (off < 0) return null
  let i = 0
  while (i + 1 < YEAR_START.length && YEAR_START[i + 1] <= off) i++
  const ly = LUNAR_FIRST_YEAR + i
  if (ly > LUNAR_LAST_YEAR) return null
  off -= YEAR_START[i]
  const lm = leapMonth(ly)
  for (let mm = 1; mm <= 12; mm++) {
    const n = lunarMonthDays(ly, mm)
    if (off < n) return { y: ly, m: mm, d: off + 1, isLeap: false }
    off -= n
    if (mm === lm) {
      const nl = lunarMonthDays(ly, mm, true)
      if (off < nl) return { y: ly, m: mm, d: off + 1, isLeap: true }
      off -= nl
    }
  }
  return null // 도달하지 않음 — 해 일수 = 달 일수의 합
}

/** 음력 → 양력. 그해에 없는 윤달, 그달에 없는 날(29일까지인 달의 30일), 범위 밖은 null — 30일 보정은 부르는 쪽이 정하고 알린다 */
export function lunarToSolar(y: number, m: number, d: number, isLeap = false): SolarDate | null {
  const n = lunarMonthDays(y, m, isLeap)
  if (!n || !Number.isInteger(d) || d < 1 || d > n) return null
  let off = YEAR_START[y - LUNAR_FIRST_YEAR]
  const lm = leapMonth(y)
  for (let mm = 1; mm < m; mm++) {
    off += lunarMonthDays(y, mm)
    if (mm === lm) off += lunarMonthDays(y, mm, true)
  }
  if (isLeap) off += lunarMonthDays(y, m) // 윤달은 같은 이름의 평달 바로 뒤
  const t = new Date(BASE_UTC + (off + d - 1) * DAY_MS)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}

/* ── 요일 ── */
export const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'] as const
/** 양력 날짜의 요일 번호(0 = 일요일) */
export function weekdayOf(y: number, m: number, d: number): number {
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/* ── 간지(干支)·띠 ── */
export const STEMS_HANJA = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const
export const STEMS_HANGUL = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'] as const
export const BRANCHES_HANJA = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const
export const BRANCHES_HANGUL = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'] as const
export const ZODIAC_ANIMALS = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'] as const

export interface Ganji { stem: number; branch: number; hanja: string; hangul: string }
const ganji = (stem: number, branch: number): Ganji => ({
  stem, branch,
  hanja: STEMS_HANJA[stem] + BRANCHES_HANJA[branch],
  hangul: STEMS_HANGUL[stem] + BRANCHES_HANGUL[branch],
})

/** 해의 간지(세차) — 음력 연도를 넣는다(띠·세차는 설날에 바뀐다). 서기 4년 = 갑자 */
export function yearGanji(lunarYear: number): Ganji {
  return ganji(mod(lunarYear - 4, 10), mod(lunarYear - 4, 12))
}

/** 띠(동물 이름) — 음력 연도 기준 */
export function yearZodiac(lunarYear: number): string {
  return ZODIAC_ANIMALS[mod(lunarYear - 4, 12)]
}

/** 달의 간지(월건) — 음력 연·월 기준(갑·기년 1월 = 병인월, 1월 = 인월). 윤달은 같은 이름의 평달과 같은 월건으로 적는다
 *  (KASI 자료 표기 — korean-lunar-calendar README 예: 양력 2017-06-24 = 음력 윤5월 1일 → '병오월', 윤월).
 *  절기(입절일)로 달이 바뀌는 사주의 월주와는 다를 수 있다. 양력 1900~2049 전 날짜에서 그 패키지와 일치(tests/golden/lunar.test.mts). */
export function monthGanji(lunarYear: number, lunarMonth: number): Ganji {
  const ys = mod(lunarYear - 4, 10)
  return ganji(((ys % 5) * 2 + 2 + lunarMonth - 1) % 10, (lunarMonth + 1) % 12)
}

/** 날의 간지(일진) — 양력 날짜로. 1970-01-01 = 신사(辛巳, 0부터 센 60갑자 17번째) */
export function dayGanji(y: number, m: number, d: number): Ganji {
  const i = mod(Math.floor(Date.UTC(y, m - 1, d) / DAY_MS) + 17, 60)
  return ganji(i % 10, i % 12)
}

/* ── 음력 기념일(생일·기일)의 해마다 양력 날짜 ── */
export interface LunarAnniversary {
  /** 음력 연도 */
  year: number
  /** 실제로 계산에 쓴 음력 날짜(윤달·30일 보정 뒤) */
  lunar: LunarDate
  solar: SolarDate
  /** 윤달 날짜를 물었는데 그해에 같은 윤달이 없어 평달 같은 날로 계산 */
  leapToRegular: boolean
  /** 그달이 29일까지라 30일 대신 29일로 계산 */
  clamped: boolean
}

/** fromYear부터 음력 해 count개의 양력 날짜. 윤달 날짜는 같은 윤달이 있는 해엔 윤달로, 없는 해엔 평달 같은 날로 계산한다
 *  (어느 쪽으로 챙길지는 집안 관례 — 화면에서 안내). 30일은 그달이 29일까지면 29일. 음력 11·12월 날짜는 양력 이듬해에 올 수 있다. */
export function lunarAnniversaries(m: number, d: number, isLeap: boolean, fromYear: number, count: number): LunarAnniversary[] {
  const out: LunarAnniversary[] = []
  for (let y = Math.max(fromYear, LUNAR_FIRST_YEAR); y < fromYear + count && y <= LUNAR_LAST_YEAR; y++) {
    const useLeap = isLeap && leapMonth(y) === m
    const len = lunarMonthDays(y, m, useLeap)
    const day = Math.min(d, len)
    const solar = lunarToSolar(y, m, day, useLeap)
    if (!solar) continue
    out.push({ year: y, lunar: { y, m, d: day, isLeap: useLeap }, solar, leapToRegular: isLeap && !useLeap, clamped: day < d })
  }
  return out
}

/* ── 윤달 기간 ── */
export interface LeapMonthSpan { year: number; month: number; days: number; start: SolarDate; end: SolarDate }

/** 음력 fromYear~toYear의 윤달과 양력 기간(윤달 1일 ~ 말일) */
export function leapMonthSpans(fromYear: number, toYear: number): LeapMonthSpan[] {
  const out: LeapMonthSpan[] = []
  for (let y = Math.max(fromYear, LUNAR_FIRST_YEAR); y <= Math.min(toYear, LUNAR_LAST_YEAR); y++) {
    const month = leapMonth(y)
    if (!month) continue
    const days = lunarMonthDays(y, month, true)
    const start = lunarToSolar(y, month, 1, true)
    const end = lunarToSolar(y, month, days, true)
    if (start && end) out.push({ year: y, month, days, start, end })
  }
  return out
}

/* ── 한국 vs 중국 음력 ──
   양력 날짜가 갈리는 명절과 윤달이 갈리는 해, 1929~2049. 한국 날짜는 위 lunarToSolar로 계산하고 여기엔 중국 날짜만 적는다.
   중국 쪽 근거: lunar-javascript 1.7.3(6tail, MIT)으로 계산하고, astronomy-engine 2.1.19로 합삭·중기를 UTC+8(중국 표준시)에서
   계산해 만든 달력과 1929~2049 전 구간 대조(불일치 0, 2026-12-03). 1929년 이전 중국은 베이징 지방시 기준이라 넣지 않았다.
   공개 자료로 함께 확인: 2027 춘절 2/6(officeholidays.com·chinatravel.com), 2028 춘절 1/26(chinatravel.com),
   2023 홍콩 불탄일 공휴일 5/26(gov.hk General holidays for 2023), 2040 중추절 9/20(travelchinaguide.com),
   2017 중국 윤6월 = 양력 7/23~8/21(epochtimes 2017-07-27, wannianli.tianqi.com — 한국은 2017-06-24부터 윤5월).
   갈리는 까닭: 합삭이 한국 시각 0~1시(중국 시각 전날 23~24시)에 들면 한국은 그달이 하루 늦게 시작한다.
   2012년은 윤달 자리가 달라(한국 윤3월·중국 윤4월) 음력 4월 8일이 한 달 갈렸다. */
export type LunarFestival = '설날' | '추석' | '부처님오신날'
export const LUNAR_FESTIVAL_DATE: Record<LunarFestival, { m: number; d: number }> = {
  설날: { m: 1, d: 1 },
  부처님오신날: { m: 4, d: 8 },
  추석: { m: 8, d: 15 },
}
export const KR_CN_HOLIDAY_DIFF: readonly { year: number; name: LunarFestival; cn: SolarDate }[] = [
  { year: 1931, name: '부처님오신날', cn: { y: 1931, m: 5, d: 24 } },
  { year: 1942, name: '추석', cn: { y: 1942, m: 9, d: 24 } },
  { year: 1944, name: '설날', cn: { y: 1944, m: 1, d: 25 } },
  { year: 1954, name: '설날', cn: { y: 1954, m: 2, d: 3 } },
  { year: 1958, name: '설날', cn: { y: 1958, m: 2, d: 18 } },
  { year: 1966, name: '설날', cn: { y: 1966, m: 1, d: 21 } },
  { year: 1968, name: '부처님오신날', cn: { y: 1968, m: 5, d: 4 } },
  { year: 1988, name: '설날', cn: { y: 1988, m: 2, d: 17 } },
  { year: 1997, name: '설날', cn: { y: 1997, m: 2, d: 7 } },
  { year: 2001, name: '부처님오신날', cn: { y: 2001, m: 4, d: 30 } },
  { year: 2012, name: '부처님오신날', cn: { y: 2012, m: 4, d: 28 } },
  { year: 2023, name: '부처님오신날', cn: { y: 2023, m: 5, d: 26 } },
  { year: 2027, name: '설날', cn: { y: 2027, m: 2, d: 6 } },
  { year: 2028, name: '설날', cn: { y: 2028, m: 1, d: 26 } },
  { year: 2040, name: '추석', cn: { y: 2040, m: 9, d: 20 } },
]
export const KR_CN_LEAP_DIFF: readonly { year: number; kr: number; cn: number }[] = [
  { year: 2012, kr: 3, cn: 4 },
  { year: 2017, kr: 5, cn: 6 },
]
