// ─────────────────────────────────────────────────────────────
// 날짜 컨벤션 공용 헬퍼
// toISOString()은 UTC 기준이라 KST 자정~09시에 '어제' 날짜가 나온다.
// '오늘 날짜' 문자열은 반드시 이 함수를 쓸 것.
// ─────────────────────────────────────────────────────────────

const KST_OFFSET_MS = 9 * 60 * 60 * 1000

/** 한국 날짜 'YYYY-MM-DD' — 기기 시간대와 무관. +9시간 시프트 뒤 UTC 필드로 읽는다(한국은 서머타임이 없다) */
export function kstTodayStr(now: Date = new Date()): string {
  const k = new Date(now.getTime() + KST_OFFSET_MS)
  return `${k.getUTCFullYear()}-${String(k.getUTCMonth() + 1).padStart(2, '0')}-${String(k.getUTCDate()).padStart(2, '0')}`
}

/** 날짜 'YYYY-MM-DD'.
 *  · 인자 없이 = 오늘 — 브라우저는 기기 날짜, 서버(빌드·SSR·스크립트)는 한국 날짜(kstTodayStr).
 *    Vercel 빌드 서버는 UTC라 기기 날짜로 읽으면 한국 1월 1일 0~9시 빌드가 아직 12월 31일이 되어
 *    연도로 바뀌는 값(4대보험 요율·최저시급)이 그 빌드에서 바뀌지 않는다(2026-12 — 1월 1일 0시 자동 재빌드).
 *  · Date를 넘기면 그 Date의 기기 로컬 연월일 — new Date(y, m-1, d)로 만든 날짜를 그대로 돌려준다. */
export function todayStr(d?: Date): string {
  if (d === undefined && typeof window === 'undefined') return kstTodayStr()
  const x = d ?? new Date()
  const y = x.getFullYear()
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const day = String(x.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 'YYYY-MM-DD'·'YYYY-MM' → 연도(숫자). 형식이 아니면 NaN */
export function yearOf(date: string): number {
  return /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : NaN
}
