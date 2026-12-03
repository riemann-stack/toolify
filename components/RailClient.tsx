'use client'
/* components/RailClient.tsx — 레일 미니 결과 + 목차 (스펙 §10.7). 도구별 수정 없이 200개 페이지에 적용된다.
   레일이 보이는 폭은 ToolPage가 media로 넘긴다(components/railMedia — 기본 폭 ≥840 · 와이드 ≥1320). 그보다 좁으면 관찰하지 않는다.
   ─ RailResult: 도구 영역([data-tool-region])의 주 결과를 미러링한다.
       우선순위 ① [data-result-label](ResultHero) ② 도구 영역의 보이는 [role="status"] 중 숫자가 있는 첫 요소.
       레거시 결과 카드는 status 안에 라벨·보조 줄이 섞여 있으므로 '글자가 가장 큰 숫자 요소'를 히어로 숫자로 고른다.
       관찰(MutationObserver·스로틀)은 components/useResultMirror — 레일이 보일 때만. 휴대폰 '결과 보기' 띠(ResultPeek)도 같은 훅.
       aria-hidden + tabIndex -1 → 중복 낭독 없음(주 결과의 role="status"가 유일한 라이브 영역).
   ─ RailToc: 서버가 만든 목차(ToolPage가 본문 h2에 id를 붙여 전달)를 쓰고, DOM의 본문 h2 수와 다르면
       (컴포넌트 안에서 렌더된 h2 등) DOM 기준으로 다시 만든다. IntersectionObserver로 현재 섹션 aria-current. 레일이 보일 때만 동작.
   ⚠ lib/toolMeta(서버 전용 JSON)를 import하지 않는다 — 타입만 가져온다. */
import { useEffect, useState, type MouseEvent } from 'react'
import styles from './Rail.module.css'
import UiIcon from './UiIcon'
import type { TocItem } from './Article'
import { resultScrollTarget, useResultMirror } from './useResultMirror'
import { RAIL_MEDIA } from './railMedia'

/** media: 레일이 보이는 폭(ToolPage.module.css와 같은 값 — components/railMedia). 관찰 로직은 components/useResultMirror */
export function RailResult({ label, media = RAIL_MEDIA.standard }: { label: string; media?: string }) {
  const { mirror, lbl, targetRef } = useResultMirror(label, media)

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const t = targetRef.current
    const el = t ? resultScrollTarget(t) : document.querySelector<HTMLElement>('[data-tool-region]')
    if (!el) return
    e.preventDefault()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
  }

  // 숫자 결과를 못 찾으면(입력 전·결과가 글/표인 도구) 카드를 그리지 않는다 — 입력칸이 없는 도구에 '값을 입력하면…' 빈 자리가 보이지 않게
  if (!mirror) return null

  return (
    <a className={styles.rlResult} href="#result" aria-hidden="true" tabIndex={-1} onClick={onClick}>
      <span className={styles.rlResultL}>{lbl}<span>결과 보기<UiIcon name="arrow-d" size={14} /></span></span>
      <span className={styles.rlResultN}>{mirror.num}{mirror.unit && <small>{mirror.unit}</small>}</span>
    </a>
  )
}

/** 머리의 이모지·기호 제거 — 한글·영숫자·여는 괄호/따옴표가 나올 때까지 (ES2017 타깃이라 유니코드 속성 이스케이프 대신 범위) */
const EMOJI_LEAD = /^[^0-9A-Za-z\u3131-\u318E\uAC00-\uD7A3([\u300C"'\u201C\u2018]+/
function cleanLabel(s: string): string {
  const t = s.replace(/\s+/g, ' ').replace(EMOJI_LEAD, '').replace(/\s*\((FAQ|Q&A)\)\s*$/i, '').trim()
  return t.length > 36 ? t.slice(0, 35) + '…' : t
}

export function RailToc({ items, media = RAIL_MEDIA.standard }: { items?: TocItem[]; media?: string }) {
  const [list, setList] = useState<TocItem[]>(items ?? [])
  const [cur, setCur] = useState<string>('')
  useEffect(() => {
    // 레일이 보이는 폭에서만 동작 — 그보다 좁으면 목차는 ArticleSheet의 서버 인라인 목차뿐이라 h2 id 보정·관찰이 필요 없다
    let io: IntersectionObserver | null = null
    const detach = () => { io?.disconnect(); io = null }
    const attach = () => {
      if (io) return
      const hs = Array.from(document.querySelectorAll<HTMLElement>('[data-article] h2')).filter(h => !h.hasAttribute('data-nonum'))
      let next = items ?? []
      if (!items || items.length !== hs.length) {
        // 서버 목차와 DOM이 다르면(컴포넌트 안 h2 등) DOM 기준으로 — id 없는 h2에는 id를 붙인다(React가 관리하지 않는 속성)
        next = hs.map((h, i) => {
          if (!h.id) { let id = `sec-${i + 1}`; while (document.getElementById(id)) id += '-'; h.id = id }
          return { id: h.id, label: cleanLabel(h.textContent ?? '') }
        }).filter(t => t.label)
        setList(next)
      }
      const targets = next.map(t => document.getElementById(t.id)).filter((el): el is HTMLElement => !!el)
      if (targets.length === 0 || typeof IntersectionObserver === 'undefined') return
      io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) setCur(e.target.id) }, { rootMargin: '-20% 0px -70% 0px' })
      targets.forEach(h => io?.observe(h))
    }
    const mq = window.matchMedia(media)
    const onChange = () => (mq.matches ? attach() : detach())
    // 첫 실행은 다음 프레임에(이펙트 본문에서 setState 직접 호출 금지 — react-hooks/set-state-in-effect)
    const raf = requestAnimationFrame(onChange)
    mq.addEventListener?.('change', onChange)
    return () => { cancelAnimationFrame(raf); mq.removeEventListener?.('change', onChange); detach() }
  }, [items, media])
  if (list.length < 2) return null
  return (
    <nav className={`${styles.rlCard} ${styles.rlToc}`} aria-label="이 페이지 목차">
      <p className={styles.rlTitle}><UiIcon name="list" size={16} />이 페이지에서</p>
      <ol>{list.map(t => <li key={t.id}><a href={`#${t.id}`} aria-current={cur === t.id ? 'true' : undefined}>{t.label}</a></li>)}</ol>
    </nav>
  )
}
