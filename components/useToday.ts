'use client'

/* components/useToday.ts — 오늘 날짜(YYYY-MM-DD)를 SSG·하이드레이션과 어긋나지 않게 읽기 (2026-12)
   ─ 서버(SSG)와 하이드레이션 첫 렌더는 page.tsx가 빌드 때 넘긴 buildDate(todayStr())를 쓰고(같은 HTML → React #418 없음),
     하이드레이션 직후 기기 날짜(lib/date todayStr)로 다시 그린다 — 4-insurance·unemployment-benefit의 useAsOfDate와 같은 원리.
   ─ 다른 점: 화면을 열어 둔 채 자정을 넘기거나 홈 화면 앱·다른 탭에서 돌아오면 날짜를 다시 읽는다
     (자정 직후 타이머 + focus·pageshow·visibilitychange). D-day처럼 매일 보는 결과가 하루 늦게 남지 않게.
   ─ 값은 문자열이라 같은 날이면 다시 그리지 않는다. 쓰는 법: const today = useToday(buildDate) → parseYmd(today) */
import { useSyncExternalStore } from 'react'
import { todayStr } from '@/lib/date'

function subscribe(onChange: () => void): () => void {
  let timer = 0
  const arm = () => {
    const now = new Date()
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1) // 다음 날 0시 0분 1초
    timer = window.setTimeout(() => { onChange(); arm() }, Math.max(1000, next.getTime() - now.getTime()))
  }
  arm()
  const onVisible = () => { if (document.visibilityState === 'visible') onChange() }
  window.addEventListener('focus', onChange)
  window.addEventListener('pageshow', onChange)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    window.clearTimeout(timer)
    window.removeEventListener('focus', onChange)
    window.removeEventListener('pageshow', onChange)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

/** 오늘(기기 로컬 YYYY-MM-DD). buildDate = page.tsx가 빌드 때 todayStr()로 넘긴 날짜(서버·하이드레이션용) */
export function useToday(buildDate: string): string {
  return useSyncExternalStore(subscribe, todayStr, () => buildDate)
}
