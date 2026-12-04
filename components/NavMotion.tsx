'use client'
/* components/NavMotion.tsx — 화면 전환(2026-12, 주주트립과 같은 값). 레이아웃(app/layout.tsx)에 한 번.
   ─ 링크를 누르면(같은 사이트의 다른 페이지 · 왼쪽 버튼 · 보조키 없음 · 새 창·내려받기 아님) 의도를 적는다(lib/navMotion).
     도구로 가는 링크 안에 도구 아이콘 타일(.ui-toolIc)이 있으면 그 타일에 화면 전환 이름(ti-<분야>_<도구>)을 붙이고
     종류를 'morph'로. 누르면 목록이 닫히는 곳(홈 검색 결과처럼 data-morph="off" 안)은 날릴 타일이 사라지므로 'page'로.
   ─ 새 화면이 그려진 커밋(usePathname이 바뀐 커밋):
     · morph면 렌더에서 빈 <ViewTransition>(key=경로)을 하나 넣는다. React는 전환 커밋에 <ViewTransition>이 새로 들어오면
       document.startViewTransition을 불러 지난 화면을 찍고, 바뀐 <ViewTransition>이 없으니 바탕(root) 전환은 끈다
       — 이름 붙은 아이콘 두 개만 위층에서 움직이고 나머지 화면은 그대로 바뀐다.
     · 레이아웃 효과는 startViewTransition의 update 안, 새 화면을 찍기 전에 돈다 — 여기서 새 화면 제목(h1)의 도구 아이콘
       (components/ToolIconBadge)에 카드 타일과 같은 이름을 붙이면 브라우저가 카드 타일 → 제목 아이콘으로 날린다
       (분류 tool-morph, 스프링 --motion-spring-small-*, globals.css).
     · <main>을 0.2초 옅게 → 진하게 + 8px 아래에서 떠오르게(WAAPI). 아이콘이 날아갈 때는 떠오르지 않고 옅어지기만(도착 자리가 어긋나지 않게).
       페이지 전체를 찍어 두지 않는다(도구 페이지는 휴대폰에서 1만 px가 넘는다). 헤더·하단 탭·푸터는 <main> 밖이라 그대로.
   ─ <ViewTransition>은 날아갈 때만 그린다: React는 <ViewTransition>이 들어오는 전환 커밋마다(클래스가 'none'이어도)
     startViewTransition을 불러 새 글꼴을 최대 0.5초 기다린다 — 늘 그려 두면 다른 이동도 멈칫한다(tests/nav-motion.test.mts).
     한 번 들어온 것은 다음 이동 때 빠지는데, 나갈 때 분류가 'none'이라 그 이동은 전환을 시작하지 않는다.
   ─ 뒤로·앞으로 가기(아이폰 가장자리 밀기 포함)는 의도가 없어 움직이지 않는다 — 사파리가 이미 미는 그림을 보여 준다.
   ─ '동작 줄이기'면 날아가기·떠오르기 없이 0.15초(--motion-reduced) 옅어지기만.
   ─ 제목 아이콘에 붙인 이름은 전환이 끝나면 뗀다(document.activeViewTransition, 없는 브라우저는 1.5초 뒤).
     카드 쪽 이름과 남은 이름은 다음 클릭·뒤로 가기 때 모두 뗀다 — 같은 이름이 둘이 되지 않는다(지금 페이지로 가는 링크는 의도를 적지 않는다).
   값은 globals.css 토큰(--motion-page · --motion-page-rise · --motion-ease-out · --motion-reduced)을 읽는다. */
import { ViewTransition, useEffect, useLayoutEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { TOOL_PATH_RE, clearNavIntent, morphName, readNavIntent, setNavIntent } from '@/lib/navMotion'

const REDUCE = '(prefers-reduced-motion: reduce)'
/** 이름을 붙여 둔 타일 표시 — 다음 클릭·뒤로 가기 때 떼어 낸다 */
const MARK = 'data-morph-name'
const ANIM_ID = 'nav-page'
/** 날아가는 아이콘의 화면 전환 분류(globals.css ::view-transition-group(.tool-morph)) */
const MORPH_CLASS = 'tool-morph'
/** 새 화면의 도구 제목 아이콘(ToolIconBadge → ToolIconTile) */
const TARGET = 'main h1 .ui-toolIc'

/** document.activeViewTransition이 없는 브라우저에서 제목 아이콘 이름을 떼기까지(스프링 0.35초 + 글꼴 기다림보다 넉넉히) */
const UNMARK_FALLBACK_MS = 1500

function markTile(el: HTMLElement, name: string): void {
  el.style.setProperty('view-transition-name', name)
  el.style.setProperty('view-transition-class', MORPH_CLASS)
  el.setAttribute(MARK, '')
}

function unmarkTile(el: HTMLElement): void {
  el.style.removeProperty('view-transition-name')
  el.style.removeProperty('view-transition-class')
  el.removeAttribute(MARK)
}

function clearMorphMarks(): void {
  document.querySelectorAll<HTMLElement>(`[${MARK}]`).forEach(unmarkTile)
}

/** 지금 도는 화면 전환이 끝나면 fn(전환이 없으면 곧) — activeViewTransition이 없는 브라우저는 UNMARK_FALLBACK_MS 뒤 */
function afterTransition(fn: () => void): void {
  const vt = (document as Document & { activeViewTransition?: { finished: Promise<unknown> } | null }).activeViewTransition
  if (vt) vt.finished.then(fn, fn)
  else if (vt === null) fn()
  else setTimeout(fn, UNMARK_FALLBACK_MS)
}

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}
/** '200ms' · '0.2s' → 200 */
function tokenMs(name: string, fallback: number): number {
  const v = token(name)
  const n = parseFloat(v)
  if (!Number.isFinite(n)) return fallback
  return v.endsWith('ms') ? n : v.endsWith('s') ? n * 1000 : n
}

/** 누른 링크가 화면을 바꾸는 사이트 안 이동이면 그 경로, 아니면 null */
function targetPath(e: MouseEvent): { a: HTMLAnchorElement; path: string } | null {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null
  const a = e.target instanceof Element ? e.target.closest('a[href]') : null
  if (!(a instanceof HTMLAnchorElement)) return null
  if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return null
  let url: URL
  try { url = new URL(a.href, location.href) } catch { return null }
  if (url.origin !== location.origin || url.pathname === location.pathname) return null // 같은 페이지의 #·?tab= 는 그대로
  if (url.pathname.startsWith('/api/') || /\.[a-z0-9]{2,5}$/i.test(url.pathname)) return null // 파일·API
  return { a, path: url.pathname }
}

export default function NavMotion() {
  const pathname = usePathname()
  const prev = useRef(pathname)

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const hit = targetPath(e)
      if (!hit) return
      clearMorphMarks()
      const reduce = matchMedia(REDUCE).matches
      const tile = !reduce && TOOL_PATH_RE.test(hit.path) && !hit.a.closest('[data-morph="off"]')
        ? hit.a.querySelector<HTMLElement>('.ui-toolIc')
        : null
      if (tile) markTile(tile, morphName(hit.path))
      setNavIntent({ kind: tile ? 'morph' : 'page', to: hit.path })
    }
    const onPop = () => { clearNavIntent(); clearMorphMarks() }
    // 캡처 단계 — Next <Link>의 onClick(이동 시작)보다 먼저 적는다
    document.addEventListener('click', onClick, true)
    window.addEventListener('popstate', onPop)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('popstate', onPop)
    }
  }, [])

  // 새 화면이 DOM에 들어간 커밋 — 첫 칠하기 전(아이콘이 날아갈 때는 새 화면을 찍기 전)에 돈다
  useLayoutEffect(() => {
    if (prev.current === pathname) return
    prev.current = pathname
    const it = readNavIntent()
    clearNavIntent()
    if (!it) return
    if (it.kind === 'morph') {
      const tile = document.querySelector<HTMLElement>(TARGET)
      if (tile) {
        const name = morphName(it.to)
        markTile(tile, name)
        // 그 사이 다른 이동이 이 타일에 이름을 다시 붙였으면 두고 간다
        afterTransition(() => { if (tile.style.getPropertyValue('view-transition-name') === name) unmarkTile(tile) })
      }
    }
    const main = document.querySelector('body > main')
    if (!(main instanceof HTMLElement) || typeof main.animate !== 'function') return
    const reduce = matchMedia(REDUCE).matches
    const rise = it.kind === 'page' && !reduce
    const dy = token('--motion-page-rise') || '8px'
    main.getAnimations().forEach(an => { if (an.id === ANIM_ID) an.cancel() })
    const anim = main.animate(
      rise
        ? [{ opacity: 0, translate: `0 ${dy}` }, { opacity: 1, translate: '0 0' }]
        : [{ opacity: 0 }, { opacity: 1 }],
      {
        duration: reduce ? tokenMs('--motion-reduced', 150) : tokenMs('--motion-page', 200),
        easing: token('--motion-ease-out') || 'ease-out',
      },
    )
    anim.id = ANIM_ID
  }, [pathname])

  // 아이콘을 날리는 커밋에만 — React가 이 커밋을 View Transition으로 감싸게 하는 빈 표지(이름은 위 효과가 붙인다)
  const it = readNavIntent()
  if (it === null || it.kind !== 'morph' || it.to !== pathname) return null
  return (
    <ViewTransition key={pathname} enter="nav-fly" default="none">
      <span hidden />
    </ViewTransition>
  )
}
