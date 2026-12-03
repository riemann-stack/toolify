'use client'
/* components/useResultMirror.ts — 도구 영역([data-tool-region])의 주 결과 미러(2026-12, RailClient에서 분리)
   레일 미니 결과(RailResult, 넓은 화면)와 휴대폰 '결과 보기' 띠(ResultPeek, 좁은 화면)가 같이 쓴다.
   ─ 결과 고르기·읽기는 components/resultProbe(① data-result-label ② 보이는 role="status" 중 숫자가 든 첫 요소).
   ─ 결과가 나중에 마운트되거나 교체돼도 따라가도록 도구 영역 전체를 MutationObserver로 본다 — media가 맞을 때만(invert면 맞지 않을 때만).
     비용: 고른 요소를 캐시 — 글자만 바뀌면(characterData) 캐시 요소의 텍스트만 읽고(rAF 1프레임 1회),
     구조가 바뀔 때(childList)만 250ms 스로틀로 재스캔(getComputedStyle)한다. */
import { useEffect, useRef, useState } from 'react'
import { findTarget, pick, read, type Mirror, type Pick } from './resultProbe'

const RESCAN_MS = 250

export interface ResultMirror {
  /** 숫자·단위(못 찾으면 null — 입력 전·결과가 글/표인 도구) */
  mirror: Mirror | null
  /** 라벨: 결과 요소의 data-result-label·aria-label → 히어로 앞 짧은 글자 → 기본 라벨 */
  lbl: string
  /** 지금 고른 결과 요소(스크롤 대상) */
  targetRef: { current: HTMLElement | null }
  /** 관찰 중인지(media 조건이 맞는지) */
  active: boolean
}

/** media: 관찰할 폭(components/railMedia). invert = 그 폭이 아닐 때 관찰(레일이 없는 휴대폰 쪽) */
export function useResultMirror(label: string, media: string, invert = false): ResultMirror {
  const [mirror, setMirror] = useState<Mirror | null>(null)
  const [lbl, setLbl] = useState(label)
  const [active, setActive] = useState(false)
  const targetRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const region = document.querySelector('[data-tool-region]')
    if (!region) return
    let cache: Pick | null = null
    let raf = 0
    let timer = 0
    let lastFull = 0
    let mo: MutationObserver | null = null
    const apply = (next: Mirror | null) => {
      setMirror(prev => (prev?.num === next?.num && prev?.unit === next?.unit ? prev : next))
      const l = cache?.target.getAttribute('data-result-label') || cache?.target.getAttribute('aria-label') || next?.label
      setLbl(l && l.length <= 20 ? l : label)
    }
    // 전체 재스캔: 결과 요소를 다시 찾고 히어로 숫자 요소를 다시 고른다(getComputedStyle) — 구조 변경(childList) 때만, 250ms 스로틀
    const full = () => {
      timer = 0
      lastFull = performance.now()
      const t = findTarget(region)
      targetRef.current = t
      cache = t ? pick(t) : null
      apply(cache ? read(cache) : null)
    }
    // 가벼운 갱신: 글자만 바뀐 경우(타이머 틱·숫자 갱신) 캐시한 요소의 텍스트만 읽는다 — 1프레임 1회
    const light = () => {
      raf = 0
      if (!cache || !cache.best.isConnected || !region.contains(cache.target)) { scheduleFull(); return }
      apply(read(cache))
    }
    const scheduleFull = () => {
      if (timer) return
      timer = window.setTimeout(full, Math.max(0, RESCAN_MS - (performance.now() - lastFull)))
    }
    const scheduleLight = () => { if (!raf) raf = requestAnimationFrame(light) }
    const detach = () => {
      mo?.disconnect(); mo = null
      if (raf) { cancelAnimationFrame(raf); raf = 0 }
      if (timer) { clearTimeout(timer); timer = 0 }
      setActive(false)
    }
    const attach = () => {
      setActive(true)
      if (mo) return
      full()
      mo = new MutationObserver(records => {
        if (records.some(r => r.type === 'childList')) scheduleFull()
        else scheduleLight()
      })
      mo.observe(region, { childList: true, subtree: true, characterData: true })
    }
    // 관찰할 폭에서만 — 아니면 관찰 비용 0. 첫 실행은 다음 프레임에(이펙트 본문에서 setState 직접 호출 금지)
    const mq = window.matchMedia(media)
    const onChange = () => (mq.matches !== invert ? attach() : detach())
    const first = requestAnimationFrame(onChange)
    mq.addEventListener?.('change', onChange)
    return () => { cancelAnimationFrame(first); mq.removeEventListener?.('change', onChange); detach() }
  }, [label, media, invert])

  return { mirror, lbl, targetRef, active }
}

/** 결과로 스크롤할 요소 — 결과 띠(ResultBand) → 영수증 → 결과 요소 */
export function resultScrollTarget(t: HTMLElement): HTMLElement {
  return t.closest<HTMLElement>('[data-result-band]') ?? t.closest<HTMLElement>('.ui-receipt') ?? t
}
