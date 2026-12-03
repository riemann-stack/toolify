/* components/ToolIcon.tsx — 도구별 선 아이콘(2026-12). 분야마다 같은 그림을 붙이던 자리(제목 앞·목록 카드)를 도구마다 다른 그림으로.
   ─ 서버 컴포넌트 전용: 경로 표(lib/toolIconPaths)를 HTML에 바로 그린다. 'use client' 파일에서 import하지 않는다
     (표 전체가 자바스크립트 번들에 들어간다) — 클라이언트 목록은 components/ToolIconUse(스프라이트 /icons/tools.svg 참조).
   ─ 선 굵기·끝 모양은 UiIcon과 같다(1.8, round). 색은 currentColor — 감싸는 .ui-toolIc(app/styles/ui.css)가 분야 잉크색을 준다.
   ─ 이름이 없으면(새 도구가 lineIcon을 안 적음 — tests/tool-icons.test.mts가 막는다) 분야 아이콘으로 대신한다. */
import { categories } from '@/lib/tools'
import { TOOL_ICON_PATHS, hasToolIcon } from '@/lib/toolIconPaths'
import CatIcon from './CatIcon'

const BY_HREF = new Map(categories.flatMap(c => c.tools.map(t => [t.href, { cat: c.id, icon: t.lineIcon }] as const)))

/** 도구 href → 분야 id (모르는 도구면 undefined) */
export function toolCatId(href: string): string | undefined {
  return BY_HREF.get(href)?.cat
}

export default function ToolIcon({ href, size = 20 }: { href: string; size?: number }) {
  const hit = BY_HREF.get(href)
  if (!hit) return null
  if (!hasToolIcon(hit.icon)) return <CatIcon id={hit.cat} size={size} />
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {TOOL_ICON_PATHS[hit.icon].map((d, i) => <path key={i} d={d} />)}
    </svg>
  )
}

/** 도구 아이콘 타일 — 분야 옅은 바탕 + 분야 잉크색 선(.ui-toolIc). sm 28 · md 40 · lg 44(제목 앞, 종이 타일) */
export function ToolIconTile({ href, size = 'md', className }: { href: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const cat = toolCatId(href)
  if (!cat) return null
  const px = size === 'sm' ? 16 : size === 'lg' ? 24 : 22
  const cls = ['ui-toolIc', size === 'sm' ? 'ui-sm' : size === 'lg' ? 'ui-lg' : '', className ?? ''].filter(Boolean).join(' ')
  return (
    <span className={cls} data-cat={cat} aria-hidden="true">
      <ToolIcon href={href} size={px} />
    </span>
  )
}
