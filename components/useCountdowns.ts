'use client'
/* components/useCountdowns.ts — '내 카운트다운'(홈 맨 위·보관함) 목록 (2026-12 리디자인 3단계)
   ─ 두 원천을 합친다(마운트 뒤에만 — 서버·첫 하이드레이션은 빈 목록):
       ① 보관함에 고정한 카운트다운(lib/vault kind 'countdown') — 전역일 계산기의 [홈에 고정]
       ② D-day 계산기에서 고정(isPinned)한 D-day — 그 도구의 저장소(youtil-ddays-v1)를 그대로 읽는다(복사하지 않음)
   ─ 남은 날은 볼 때마다 오늘 날짜로 다시 센다(저장하지 않는다). 반복 D-day는 다음 발생일. */
import { useEffect, useState } from 'react'
import { loadVault, subscribeVault, daysUntil } from '@/lib/vault'
import { loadDdays, effectiveTargetStr } from '@/app/tools/date/dday/ddayUtils'

export interface CountdownView {
  key: string
  title: string
  /** 목표일 YYYY-MM-DD */
  target: string
  /** 남은 날(오늘 0, 지나면 음수) */
  days: number
  url: string
  /** 보관함 항목 id(고정 해제용) — D-day 계산기 항목이면 없음 */
  vaultId?: string
  source: 'vault' | 'dday'
}

const DDAY_KEY = 'youtil-ddays-v1'

export function readCountdowns(today: Date): CountdownView[] {
  const fromVault: CountdownView[] = loadVault().flatMap((x) => x.kind === 'countdown'
    ? [{ key: `v-${x.id}`, title: x.title, target: x.target, days: daysUntil(x.target, today), url: x.url, vaultId: x.id, source: 'vault' as const }]
    : [])
  const fromDday: CountdownView[] = loadDdays()
    .filter((d) => d.isPinned && !d.isCompleted)
    .map((d) => {
      const target = effectiveTargetStr(d, today)
      return {
        key: `d-${d.id}`, title: d.title, target, days: daysUntil(target, today),
        url: `/tools/date/dday?t=${encodeURIComponent(d.title)}&d=${target}`, source: 'dday' as const,
      }
    })
  // 다가오는 것부터(지난 것은 뒤로)
  return [...fromVault, ...fromDday].sort((a, b) => (a.days < 0) === (b.days < 0) ? Math.abs(a.days) - Math.abs(b.days) : a.days < 0 ? 1 : -1)
}

/** 마운트 뒤 카운트다운 목록 — 보관함·D-day 저장소가 바뀌면 다시 읽는다(다른 탭 포함) */
export function useCountdowns(): CountdownView[] | null {
  const [list, setList] = useState<CountdownView[] | null>(null)
  useEffect(() => {
    const read = () => setList(readCountdowns(new Date()))
    read()
    const off = subscribeVault(read)
    const onStorage = (e: StorageEvent) => { if (e.key === DDAY_KEY) read() }
    window.addEventListener('storage', onStorage)
    return () => { off(); window.removeEventListener('storage', onStorage) }
  }, [])
  return list
}
