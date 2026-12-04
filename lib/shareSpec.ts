/* lib/shareSpec.ts — 결과 공유(2026-12) 한 건의 값: 공유 카드 + 링크에 담을 입력값 + 공유 문장. 브라우저·서버 공용(순수 값).
   ─ 결과 미리보기를 주는 도구는 *Utils.ts에 함수 두 개를 둔다:
       <도구>ShareInput(p: URLSearchParams) → 입력값 | null   링크 쿼리 검증(허용 목록·범위) — 도구의 useUrlParams와 서버가 같이 쓴다
       <도구>Share(입력값) → ShareSpec | null                   카드·쿼리·문장 — 도구의 ShareResult와 서버(/s/·/og/r/)가 같이 쓴다
     → 받은 사람이 여는 계산기, 결과 이미지, 카카오톡 미리보기(lib/shareRegistry)가 같은 값을 보인다.
   ─ 카드에는 미리보기 그림 글꼴(assets/og-fonts)에 없는 글자(한자 대부분 — 화폐 단위 圓만 보충 글꼴에 있다)를 넣지 않는다 —
     빈칸으로 그려진다(tests/share-preview.test.mts가 확인).
   ─ 카드·문장에는 오늘 날짜·D-day처럼 여는 날에 따라 바뀌는 값을 넣지 않는다(미리보기는 주소마다 한 번 그려 캐시된다).
     그런 값은 도구가 화면 공유 카드에만 덧붙인다(전역일 계산기). */
import type { ShareCardData } from './shareCard'

/** 링크 쿼리 — 값이 빈 문자열이거나 undefined면 뺀다(components/ShareResult) */
export type ShareParams = Record<string, string | number | undefined>

export interface ShareSpec {
  /** 결과 이미지·미리보기에 그릴 내용(주소는 그리는 쪽이 채운다) */
  card: Omit<ShareCardData, 'url'>
  /** 링크에 담을 입력값 — 검증을 통과한 값만, 기본값은 빼서 짧게 */
  params: ShareParams
  /** 공유 시트 본문·미리보기 제목 한 줄 */
  text: string
}

/** 쿼리 문자열('?a=1&b=2', 값이 없으면 '') — ShareResult·서버 미리보기가 같은 순서로 만든다 */
export function shareQuery(params: ShareParams): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v))
  const s = q.toString()
  return s ? `?${s}` : ''
}

/** 쿼리의 정수 하나(15자리까지) — 없거나 정수가 아니거나 범위 밖이면 null */
export function intParam(p: URLSearchParams, key: string, min: number, max: number): number | null {
  const raw = p.get(key)
  if (raw === null || !/^-?\d{1,15}$/.test(raw.trim())) return null
  const n = Number(raw)
  return n >= min && n <= max ? n : null
}

/** 쿼리의 소수 하나(정수 15자리·소수 6자리까지, 지수 표기·16진 없이) — 없거나 범위 밖이면 null */
export function decParam(p: URLSearchParams, key: string, min: number, max: number): number | null {
  const raw = p.get(key)
  if (raw === null || !/^-?\d{1,15}(\.\d{1,6})?$/.test(raw.trim())) return null
  const n = Number(raw)
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

/** 쿼리의 문자열 하나 — 허용 목록에 있을 때만 */
export function pickParam<T extends string>(p: URLSearchParams, key: string, allowed: readonly T[]): T | null {
  const v = p.get(key)
  return v !== null && (allowed as readonly string[]).includes(v) ? (v as T) : null
}

/** 소수를 자릿수만큼 반올림한 숫자(링크용 — '12.300'이 아니라 12.3) */
export function roundTo(n: number, digits: number): number {
  const f = 10 ** digits
  return Math.round(n * f) / f
}
