'use client'
/* components/ResultPeek.tsx — 휴대폰 '결과 보기' 띠(2026-12, 3번 시안 B)
   입력칸이 길어 결과가 화면 아래 밖에 있으면, 지금 결과 값을 하단에 띄우고 누르면 결과로 내려간다.
   ─ 레일 미니 결과가 없는 폭에서만(기본 폭 <840, 와이드 <1320 — components/railMedia의 반대). 결과 읽기는 레일과 같은 useResultMirror.
   ─ 언제 보이나: 도구 영역을 한 번이라도 만진 뒤(또는 입력값이 담긴 공유 링크로 연 경우)부터, 주 결과의 윗단이 화면 아래(하단 탭 위)보다
     밑에 있을 때만. 결과가 화면에 들어오거나 위로 지나가면 숨는다. 키보드가 열려 있으면 숨는다(입력칸을 가리지 않게).
     처음 열었을 때 기본값 결과로 띠가 뜨지 않게 하려는 것.
   ─ 라이브 영역이 아니다 — 주 결과의 role="status"가 유일한 라이브 영역(중복 낭독 없음). 숨어 있는 동안은 inert(포커스·탭 이동 제외).
   ─ 하단 고정 UI 규칙: bottom = 하단 탭 높이(--bottom-nav-h) + 여백. 토스트(z 50)보다 아래(z 40). 움직임은 transform·opacity만. */
import { useEffect, useRef, useState } from 'react'
import styles from './ResultPeek.module.css'
import UiIcon from './UiIcon'
import { resultScrollTarget, useResultMirror } from './useResultMirror'

/** 키보드로 보이는 높이가 이만큼 줄면 키보드가 열린 것으로 본다(px) */
const KEYBOARD_MIN = 120

export default function ResultPeek({ label, railMedia }: { label: string; railMedia: string }) {
  const { mirror, lbl, targetRef, active } = useResultMirror(label, railMedia, true)
  const [show, setShow] = useState(false)
  const engaged = useRef(false)
  const recompute = useRef<() => void>(() => {})

  useEffect(() => {
    if (!active) return
    const region = document.querySelector('[data-tool-region]')
    if (!region) return
    // 입력값이 담긴 공유 링크(?a=…)로 열었으면 처음부터 — 그 결과가 이 사람이 보려던 값이다
    if (window.location.search.length > 1) engaged.current = true
    let raf = 0
    const compute = () => {
      raf = 0
      const t = targetRef.current
      if (!engaged.current || !t || !t.isConnected) { setShow(false); return }
      const r = resultScrollTarget(t).getBoundingClientRect()
      const vv = window.visualViewport
      const visBottom = vv ? vv.offsetTop + vv.height : window.innerHeight
      const keyboard = vv ? window.innerHeight - visBottom > KEYBOARD_MIN : false
      // 하단 탭 높이 = body 하단 패딩(BottomNav가 --bottom-nav-h만큼 준다, 탭이 없는 폭은 0)
      const nav = parseFloat(getComputedStyle(document.body).paddingBottom) || 0
      setShow(!keyboard && r.top > visBottom - nav - 8)
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(compute) }
    recompute.current = schedule
    const engage = () => { engaged.current = true; schedule() }
    const vv = window.visualViewport
    region.addEventListener('pointerdown', engage, true)
    region.addEventListener('input', engage, true)
    region.addEventListener('change', engage, true)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    vv?.addEventListener('resize', schedule)
    vv?.addEventListener('scroll', schedule)
    schedule()
    return () => {
      if (raf) cancelAnimationFrame(raf)
      recompute.current = () => {}
      region.removeEventListener('pointerdown', engage, true)
      region.removeEventListener('input', engage, true)
      region.removeEventListener('change', engage, true)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      vv?.removeEventListener('resize', schedule)
      vv?.removeEventListener('scroll', schedule)
    }
  }, [active, targetRef])

  // 결과 값이 바뀌면(입력 → 결과 높이·위치가 바뀔 수 있다) 다시 잰다
  useEffect(() => { recompute.current() }, [mirror])

  if (!active || !mirror) return null

  const go = () => {
    const t = targetRef.current
    if (!t) return
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    resultScrollTarget(t).scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <button type="button" className={styles.peek} data-show={show ? '' : undefined} inert={!show} onClick={go}
      aria-label={`계산 결과로 이동 — ${lbl} ${mirror.num}${mirror.unit}`}>
      <span className={styles.txt}>
        <small>{lbl}</small>
        <b>{mirror.num}{mirror.unit && <span className={styles.unit}>{mirror.unit}</span>}</b>
      </span>
      <span className={styles.go}>결과 보기<UiIcon name="arrow-d" size={14} /></span>
    </button>
  )
}
