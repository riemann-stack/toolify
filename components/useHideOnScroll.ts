'use client'
/* components/useHideOnScroll.ts — 헤더 숨김: 내릴 때 숨고 올릴 때 나타난다(≤900 — 모바일 헤더·아이폰 듀오 펼친 화면).
   ─ <html data-nav-hidden> 하나만 켜고 끈다. 움직임·위치는 CSS가 맡는다(Nav.module.css .nav 의 transform,
     globals.css --sticky-top: 분야 필터·전체 검색처럼 헤더 아래 붙는 줄이 화면 맨 위로 올라붙음).
   ─ 맨 위 근처(120px 안)·메뉴/검색이 열려 있을 때·화면이 넓을 때는 늘 보인다.
   ─ 코드가 옮긴 큰 스크롤(앵커 이동·뒤로 가기 복원·메뉴를 닫으며 제자리로)은 방향으로 치지 않는다.
   ─ 아이폰 고무줄 스크롤(맨 위·맨 아래에서 튕김)은 0~끝 범위로 잘라 방향이 뒤집히지 않게 한다. */
import { useEffect, useRef } from 'react'

const ATTR = 'data-nav-hidden'
const MQ = '(max-width: 900px)'
const TOP_ZONE = 120 // 이 높이 안에서는 늘 보인다
const MIN_STEP = 8   // 손가락 떨림·관성 끝자락은 무시
const JUMP = 480     // 한 번에 이보다 크게 바뀌면 코드가 옮긴 스크롤

export function useHideOnScroll(locked: boolean, resetKey: string) {
  const lockedRef = useRef(locked)
  const quietUntil = useRef(0)

  // 메뉴·검색이 열리면 보이고, 닫힌 직후 제자리 복원 스크롤은 잠깐 무시한다
  useEffect(() => {
    const was = lockedRef.current
    lockedRef.current = locked
    if (locked) document.documentElement.removeAttribute(ATTR)
    else if (was) quietUntil.current = performance.now() + 400
  }, [locked])

  // 페이지를 옮기면 다시 보인다
  useEffect(() => {
    document.documentElement.removeAttribute(ATTR)
    quietUntil.current = performance.now() + 400
  }, [resetKey])

  useEffect(() => {
    const root = document.documentElement
    const mq = window.matchMedia(MQ)
    const show = () => { if (root.hasAttribute(ATTR)) root.removeAttribute(ATTR) }
    const hide = () => { if (!root.hasAttribute(ATTR)) root.setAttribute(ATTR, '') }
    const readY = () => {
      const max = Math.max(0, root.scrollHeight - window.innerHeight)
      return Math.min(Math.max(window.scrollY, 0), max)
    }
    let lastY = readY()
    let frame = 0

    const update = () => {
      frame = 0
      const y = readY()
      const dy = y - lastY
      if (!mq.matches || lockedRef.current || y < TOP_ZONE) { show(); lastY = y; return }
      if (performance.now() < quietUntil.current || Math.abs(dy) >= JUMP) { lastY = y; return }
      if (Math.abs(dy) < MIN_STEP) return
      if (dy > 0) hide()
      else show()
      lastY = y
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    const onMq = () => { if (!mq.matches) show() }

    window.addEventListener('scroll', onScroll, { passive: true })
    mq.addEventListener('change', onMq)
    return () => {
      window.removeEventListener('scroll', onScroll)
      mq.removeEventListener('change', onMq)
      if (frame) cancelAnimationFrame(frame)
      show()
    }
  }, [])
}
