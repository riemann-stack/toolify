/* lib/todayInfo.ts — '오늘 · 다음 공휴일' 계산 (홈 LiveWidget 서버 초기값 + 클라이언트 재계산 공용).
   'use client' 파일의 export는 서버에서 호출할 수 없으므로 순수 함수는 여기 둔다. 공휴일은 lib/krHolidays 단일 소스. */
import { holidaysInYear, isHolidayDataCovered } from './krHolidays'

export interface TodayInfo {
  today: string                               // 'YYYY-MM-DD'
  next: { date: string; name: string } | null // 오늘 포함 가장 가까운 공휴일 (데이터 범위 밖이면 null)
}

/** 한국 시각으로 시프트한 Date — 반드시 getUTC*()로 읽는다(서버는 UTC로 동작) */
export function kstShifted(now: Date = new Date()): Date {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000)
}

/** 한국 날짜 'YYYY-MM-DD' — lib/date 단일 소스(서버의 인자 없는 todayStr()도 이 값) */
export { kstTodayStr } from './date'

export function todayInfo(today: string): TodayInfo {
  const y = Number(today.slice(0, 4))
  for (const year of [y, y + 1]) {
    if (!isHolidayDataCovered(year)) continue
    const hit = holidaysInYear(year).find((h) => h.date >= today)
    if (hit) return { today, next: { date: hit.date, name: hit.name } }
  }
  return { today, next: null }
}
