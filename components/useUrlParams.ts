'use client'

/* components/useUrlParams.ts — 공유 링크의 입력값 쿼리 읽기 (2026-12 리디자인 1단계, ShareResult와 짝)
   ─ 예: /tools/life/height-rank?g=M&a=25-29&h=181 → 받은 사람의 계산기가 같은 입력으로 열린다.
   ─ useInitialTab과 같은 원칙: 서버 searchParams를 쓰지 않고(SSG 유지) 마운트 뒤 location.search만 1회 읽는다.
   ─ 값 검증은 각 도구의 apply 안에서 한다(허용 목록·숫자 범위). 쿼리가 없으면 apply를 부르지 않는다.
   ─ localStorage 복원 effect보다 '뒤에' 선언해야 링크 값이 저장값을 이긴다(effect는 선언 순서대로 실행). */
import { useEffect } from 'react'

/** 쿼리의 숫자 하나 — 없거나 숫자가 아니거나 범위 밖이면 null */
export function numParam(p: URLSearchParams, key: string, min: number, max: number): number | null {
  const raw = p.get(key)
  if (raw === null || raw.trim() === '') return null
  const n = Number(raw)
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

/** 쿼리의 문자열 하나 — 허용 목록에 있을 때만 */
export function oneOf<T extends string>(p: URLSearchParams, key: string, allowed: readonly T[]): T | null {
  const v = p.get(key)
  return v !== null && (allowed as readonly string[]).includes(v) ? (v as T) : null
}

export function useUrlParams(apply: (p: URLSearchParams) => void): void {
  useEffect(() => {
    if (typeof window === 'undefined') return
    let p: URLSearchParams
    try { p = new URLSearchParams(window.location.search) } catch { return }
    if ([...p.keys()].some(k => k !== 'tab')) apply(p)
    // 마운트 1회만 — apply가 렌더마다 새로 만들어져도 다시 적용하지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
